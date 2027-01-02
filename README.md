# PulseCheck

[![Tests](https://github.com/AnishChinnam/pulsecheck/actions/workflows/tests.yml/badge.svg)](https://github.com/AnishChinnam/pulsecheck/actions/workflows/tests.yml)

**PulseCheck is a FastAPI monitor that turns failed HTTP checks into a persistent incident timeline.**

**Demo only.** The replay illustrates synthetic incidents. It does not measure production uptime.

A [local Uvicorn run](ops/README.md) measured 82.1 ms p95 over 1,000 HTTP reads on loopback, including SQLite and local TCP overhead.

- [Locked SQLite writer](tests/test_store.py) waits during a brief write lock and commits once after release. A sustained lock can exceed the ten-second database timeout.
- [Probe timeout](tests/test_monitor.py) records a failed sample and supports retry.
- [Paused monitor](tests/test_api.py) is skipped on the next check and retains its history.

The browser replay starts fresh on reload. The live backend can take a minute to wake and may show little history after a restart.

[Watch the short walkthrough](docs/walkthrough.mp4)

```mermaid
flowchart LR
    Scheduler --> PostgreSQL --> Workers --> SQLite --> Atlas
```

[Live 30-day availability study](docs/availability.md)

[Load test and monitoring setup](ops/README.md) · [Watch the demo](docs/demo.gif)

<details>
<summary>Architecture and recorded walkthrough</summary>

```mermaid
flowchart LR
Probes --> SQLite --> FastAPI --> Dashboard
FastAPI --> Metrics --> Prometheus --> Grafana
Prometheus --> Alerts
```

![Sample workflow](docs/demo.gif)

</details>

A Python API reliability monitor that turns failed HTTP checks into a persistent incident timeline. A backend portfolio project with a restricted public demo: FastAPI, asyncio, HTTPX, SQLite and pytest.

![PulseCheck dashboard showing checks against local demo services](docs/dashboard.jpg)

## Interactive replay

[Simulate an outage and recovery](https://anishchinnam.github.io/pulsecheck/). This browser demo uses synthetic checks from a temporary FastAPI test database. Inspect an incident, change the time window and export a snapshot. No login or running server is needed. To rebuild it with the development dependencies installed, run `python -m scripts.build_demo` and serve `site/`.

## Public demo

**[Open PulseCheck](https://pulsecheck-anish.onrender.com/)** · [Interactive API docs](https://pulsecheck-anish.onrender.com/docs)

Hosted on Render’s Free instance. The first visit after inactivity may take
about a minute to wake. This is a shared sample environment: visitors can
simulate an outage and recovery, while monitor configuration is read-only.
History can reset when the instance sleeps, restarts or redeploys.

## Try the working demo

Python 3.11 or newer:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.lock
python -m pip install -e . --no-deps
python -m pulsecheck --demo
```

Open **http://127.0.0.1:8081**. The interactive API specification is at **/docs**.

1. Run checks to collect real HTTP responses from three local demo services.
2. Select **Simulate checkout outage**. Run two checks to open an incident (or let the scheduler do it).
3. Restore checkout. Two successful checks resolve the same incident.
4. Restart with the same database and verify that the incident and check history remain.
5. Export a CSV summary or pause a monitor without deleting its history.

The demo uses real loopback HTTP requests. It is not evidence of real customer traffic or production uptime. The simulated checkout outage flag resets on restart; recorded data persists.

## Backend design

```text
FastAPI endpoints + fixed-delay scheduler
                  |
          one cycle lock
                  |
       bounded asyncio semaphore
                  |
      shared HTTPX connection pool
                  |
  per-attempt deadline + bounded retries
                  |
     SQLite transaction per observation
      check + monitor state + incident
                  |
        dashboard / JSON API / CSV
```

- **Concurrency:** a semaphore limits in-flight probes. A cycle lock prevents the manual endpoint and scheduler from running duplicate cycles simultaneously; manual overlap returns HTTP 409.
- **HTTP behavior:** GET requests stream response headers and close the body without buffering it. Probe latency covers the final attempt through closing the stream. Redirects are not followed. Target credentials are rejected, and environment proxies are ignored.
- **Timeouts:** HTTPX bounds network inactivity. `asyncio.timeout` separately bounds the full attempt, including a transport that never completes.
- **Retries:** network errors, timeouts, HTTP 429 and 5xx responses retry up to the configured attempt limit using bounded exponential backoff. Other unexpected statuses do not retry. An expected 5xx status is a successful check if explicitly configured that way.
- **Incidents:** two consecutive failed final observations open an incident. Two consecutive successful observations resolve it. A unique partial index prevents duplicate open incidents per monitor. A failed retry followed by success is one successful observation, not an outage.
- **Persistence:** one short SQLite transaction writes the check, updates streaks and creates/resolves the incident. SQLite WAL mode supports concurrent readers; blocking DB operations run with `asyncio.to_thread`.
- **Metrics:** check success rate is successful observations divided by observed checks in a rolling 24-hour window. P95 uses the nearest-rank method on successful probe latencies only. Missing samples render as unavailable, not as 100% success or zero latency. These are sampled metrics, not time-based uptime or an SLA.
- **Cancellation:** shutdown cancels the scheduler and closes its HTTP client. Cancelling an in-flight probe does not persist a fabricated failure. Completed observations from a partially cancelled cycle may remain.

## API examples

```sh
curl http://127.0.0.1:8081/api/summary
curl -X POST http://127.0.0.1:8081/api/checks/run
curl http://127.0.0.1:8081/api/incidents
curl 'http://127.0.0.1:8081/api/monitors/1/checks?limit=10'
curl -X POST http://127.0.0.1:8081/api/monitors \
  -H 'Content-Type: application/json' \
  -d '{"name":"Local health","url":"http://127.0.0.1:8081/health","attempts":2,"timeout_seconds":2}'
```

Run without `--demo` for an initially empty monitor list. Set `--db` to use a separate SQLite database. `PULSECHECK_ALLOWED_HOSTS` is a comma-separated exact hostname allowlist, defaulting to `127.0.0.1,localhost`. Persisted targets are checked again against the current allowlist before probing.

## Verify it

```sh
python -m pytest -q
python scripts/verify_demo.py
```

The tests cover incident thresholds and recovery, failure-streak resets, transaction rollback, restart persistence, percentile population and window boundaries, retries, total deadlines, concurrency limits, overlapping runs, cancellation, allowlist changes, redirects, CSV formula injection and API validation. The demo verification script needs the demo server running and leaves one resolved simulated incident in its database.

GitHub Actions (`.github/workflows/tests.yml`) runs the backend tests on Python 3.11, 3.12 and 3.13 on every push to `main`.

## Scope and tradeoffs

- The normal CLI remains local and trusted-user only. It has no authentication or tenant isolation. The separate public demo entry point disables monitor creation/configuration, fixes probes to three loopback sample endpoints, rejects cross-origin mutations and limits manual actions globally. It is a shared educational demo, not an authenticated multi-user monitoring product.
- Use one Uvicorn worker. Each process would otherwise own a scheduler. A larger deployment would need an external scheduler or distributed lease and a shared database.
- SQLite and a rolling-window query are a deliberate small-project choice. Public demo housekeeping prunes checks and resolved incidents older than seven days hourly; open incidents are preserved. The local CLI does not delete history automatically. SQLite file compaction is not automatic.
- The scheduler waits a fixed interval after a cycle finishes. It does not guarantee wall-clock execution times or catch up checks missed while the process was stopped.
- No alert delivery or response-body assertions yet. It currently checks HTTP status and headers, not application correctness or end-to-end user flows.

## References

- [FastAPI lifespan resources](https://fastapi.tiangolo.com/advanced/events/)
- [HTTPX timeout semantics](https://www.python-httpx.org/advanced/timeouts/)
- [SQLite partial indexes](https://www.sqlite.org/partialindex.html)

Developed with AI assistance. See [INTERVIEW-GUIDE.md](INTERVIEW-GUIDE.md) for an explanation and exercises to complete before presenting the project in interviews.

## Deploy the public demo

`render.yaml` configures one **Free** Render Python web service with `/health`
as its health check. Create a Blueprint from this repository or a Web Service
using these settings:

- Build: `pip install -r requirements.lock && pip install -e . --no-deps`
- Start: `python -m pulsecheck.deploy`
- Python: `3.13.5`; instance: **Free**; health check: `/health`

The deploy entry point binds `0.0.0.0:$PORT`, runs one worker, seeds fixed
loopback services, checks every 30 seconds and disables monitor changes.
The outage toggle and manual checks remain interactive, with a global
two-second cooldown per action. All visitors share the same demo state.
This endpoint cannot be used to register arbitrary outbound requests.

Free Render services sleep after 15 minutes without inbound traffic and may
take about a minute to wake. SQLite data is ephemeral: history can reset on
sleep, restart or redeploy. This is disclosed in the UI. The local version
continues to persist data in the database you choose. This demo is not an
always-on uptime service or a promise of production availability.

A Dockerfile is also supplied for hosts with container support. Docker is
not required for the Render Python deployment. Run `python -m pytest -q`
before deploying; inspect `/health`, the dashboard and `/docs`, then test
a simulated outage and recovery.

References: [Render FastAPI deployment](https://render.com/docs/deploy-fastapi),
[Free instance limits](https://render.com/docs/free).

## Investigation dashboard

- Select 1-hour, 6-hour, 24-hour or 7-day report windows. Metrics show real
  observations only; empty time buckets remain empty.
- Search services, filter their current state, and inspect a service for the
  latest 120 check results, HTTP statuses, retry counts, latency chart and incidents.
- Filter open/resolved incidents and inspect their measured open/recovery times.
- The fleet chart groups recorded observations into 24 equal time buckets.
  Recent-result bars represent observations, not elapsed uptime.
- Toggle auto-refresh or light appearance; background tabs skip periodic refreshes.

`GET /api/analytics?hours=24` supplies per-monitor window metrics and buckets.
`GET /api/monitors/{id}` supplies configuration, recent checks and incident history.
The existing `/api/summary` and CSV endpoints retain their 24-hour semantics.
Latency averages/P95 exclude failed observations; missing samples are null.
39 automated tests cover the backend, including window boundaries, failed latency
population, empty buckets, retention, public restrictions and deployment settings.

## Interactive interface

Drag the globe horizontally or double-click to reset. Each pin opens a service with a zoomable ECharts latency plot. Three.js loads near the dashboard, with the original Canvas illustration as a fallback. Positions are illustrative.

The opening scene uses finite Web Animations and native scrolling with no continuous JavaScript render loop. Reduced motion skips the entrance effects. Rebuild the checked-in browser bundles from the repository root with `npm ci && npm run build:effects`. Source files live in `effects/`. [Library notices](pulsecheck/static/frontend-notices.txt)

### Latency anomalies

Open Checkout in the [replay](https://anishchinnam.github.io/pulsecheck/) to see two injected spikes (amber diamonds). The outage control separately simulates HTTP failures. Monitor details and check history expose baseline_ms, threshold_ms and anomaly per reading. After ten successful readings the detector flags latency above the median of up to 30 prior successes plus the greater of 25 ms or four scaled median absolute deviations (1.4826 × MAD). Each response fetches 30 extra checks for warmup. Failed probes are excluded, so long outages can shorten that history. A null threshold means unscored. Sustained shifts eventually become the new baseline. Flags are diagnostic only and never trigger incident notifications.

### Optional distributed probes

Install requirements-extra.txt. Set PULSE_QUEUE_DSN for the PostgreSQL queue and optionally PULSE_REDIS for worker wakeups. Run one scheduler and one or more `python -m pulsecheck.distributed` workers with the same configuration and explicit PULSECHECK_ALLOWED_HOSTS. Loopback resolves on each worker. Use only trusted internal probes. The validating worker enforces the destination allowlist. Expired lease owners cannot publish a result. SQLite remains the single scheduler’s incident store. Redis carries wakeups only.

PULSE_ALERT_WEBHOOK opts into HTTPS POST notifications on outage and recovery transitions. They contain the monitor ID, state and timestamp. Delivery is best-effort. Atlas can scan open incidents with ATLAS_PULSE_DB pointing at the scheduler database.

[Comparison](docs/ml-comparison.json) uses a seeded synthetic stream with 18 spikes. MAD caught 15 and Isolation Forest caught 11 with zero false alarms each. Run `python -m pulsecheck.compare` to reproduce or pass a path to a JSON array of chronological latencies to compare decisions. The statistical default stays active.

### Private service activity

Set PULSE_INGEST_KEY and PULSE_READ_KEY to separate random secrets before startup. Leave both unset to disable collection. Public demo mode never enables the receiver. Open /static/activity.html, enter the read key and choose Watch live. Search by service, event name, trace ID, error or slow. Select a trace to follow its events. The rolling p95 uses the displayed spans only. The replay on GitHub Pages remains synthetic.

The receiver accepts a bounded subset of OpenTelemetry HTTP JSON with bearer authentication. POST /v1/traces accepts resourceSpans with service.name, scopeSpans, operation names, lower-case hex trace and span IDs, nanosecond times and numeric status codes. POST /v1/logs accepts resourceLogs with scopeLogs and trace-linked logRecords, eventName and timeUnixNano. Severity 17 or above signals error. Only short structured identifiers are accepted for names. Log bodies and unrelated attributes are discarded. Keep names free of user data. Limits are 128 records and 256 KiB per request. This is not a general protobuf collector.

GET /api/activity?q=atlas returns the latest 100 matches in ascending order. Add live=true for server-sent events, or after for a sequence cursor. The database retains at most 10,000 events and deduplicates trace/span pairs. Latency detection compares successful spans with up to 30 recent observations for the same operation. For incident correlation, name the monitor atlas or rowforge. Matching uses the event start time and recorded incident windows at ingestion, without inferring causality. Use the local launcher in the Atlas repo to run all three apps together.
