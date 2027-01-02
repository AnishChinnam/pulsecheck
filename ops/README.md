# Monitoring two probe instances

Set GRAFANA_PASSWORD in the environment and run `docker compose -f ops/compose.yaml up --build`. Open Grafana at http://localhost:3000 as admin and select **PulseCheck by probe**. Each process checks its own demo endpoints and owns an independent SQLite database. East and west simulate locations on a single host. For separate machines, change the scrape targets to reachable private addresses.

Prometheus reads aggregate gauges every 15 seconds. No URLs or monitor names appear in labels. Stop west with `docker compose -f ops/compose.yaml stop west` and inspect http://localhost:9090/alerts after a minute. Restart west to clear ProbeOffline. An open incident lasting two minutes triggers IncidentOpen. Alerts stay in Prometheus until an external receiver is configured. Demo storage is ephemeral.

## API load test

Run `python -m scripts.traffic`. One local run on an Intel Core i9-9880H (2.30 GHz, 16 GiB RAM) measured 308.2 reads/s, p50 47.9 ms and p95 82.1 ms. Sixteen client threads issued 1,000 reads split evenly between summary and metrics. One Uvicorn server thread served HTTP on 127.0.0.1 with ten SQLite monitors and mocked upstream probes. This includes loopback TCP and HTTP overhead, without external network transit. It does not measure deployed latency.
