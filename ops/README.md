# Monitoring two probe instances

Set GRAFANA_PASSWORD in the environment and run `docker compose -f ops/compose.yaml up --build`. Open Grafana at http://localhost:3000 as admin and select **PulseCheck by probe**. Each process checks its own demo endpoints and owns an independent SQLite database. East and west simulate locations on a single host. For separate machines, change the scrape targets to reachable private addresses.

Prometheus reads aggregate gauges every 15 seconds. No URLs or monitor names appear in labels. Stop west with `docker compose -f ops/compose.yaml stop west` and inspect http://localhost:9090/alerts after a minute. Restart west to clear ProbeOffline. An open incident lasting two minutes triggers IncidentOpen. Alerts stay in Prometheus until an external receiver is configured. Demo storage is ephemeral.

## API load test

Run `python -m scripts.traffic`. A local run with 16 threads completed 1,000 reads split evenly between summary and metrics at 250.5 reads/s. Median latency was 63.3 ms and p95 was 73.2 ms. The test uses FastAPI TestClient with ten seeded monitors and mocked upstream successes. It includes SQLite queries and excludes network transit. The Compose stack requires separate runtime validation.
