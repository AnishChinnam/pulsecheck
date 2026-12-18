"""Measure in-process, concurrent reads against a disposable demo database."""

from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory
from time import perf_counter
from pathlib import Path
import httpx
from fastapi.testclient import TestClient
from pulsecheck.api import create_app


def main():
    with TemporaryDirectory() as d:
        app = create_app(
            Path(d) / "load.db", scheduler=False, transport=httpx.MockTransport(lambda r: httpx.Response(200))
        )
        with TestClient(app) as client:
            for i in range(10):
                client.post(
                    "/api/monitors", json=dict(name=f"Probe {i}", url=f"http://localhost/{i}")
                ).raise_for_status()
            client.post("/api/checks/run").raise_for_status()
            assert "pulsecheck_checks_24h 10\n" in client.get("/metrics").text

            def read(i):
                start = perf_counter()
                client.get("/metrics" if i % 2 else "/api/summary").raise_for_status()
                return 1000 * (perf_counter() - start)

            with ThreadPoolExecutor(16) as pool:
                start = perf_counter()
                ms = sorted(pool.map(read, range(1000)))
                print(
                    f"{1000 / (perf_counter() - start):.1f} reads/s, p50 {ms[499]:.1f} ms, p95 {ms[949]:.1f} ms"
                )


if __name__ == "__main__":
    main()
