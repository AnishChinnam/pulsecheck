"""Measure loopback HTTP, concurrent reads against a disposable demo database."""

from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory
from time import perf_counter
from pathlib import Path
import httpx
from pulsecheck.api import create_app
import socket
import threading
import time
import uvicorn
from contextlib import contextmanager


@contextmanager
def loopback(app):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        worker = threading.Thread(
            target=server.run, kwargs={"sockets": [sock]}, daemon=True
        )
        worker.start()
        try:
            deadline = perf_counter() + 10
            while not server.started:
                if not worker.is_alive() or perf_counter() > deadline:
                    raise RuntimeError("Uvicorn did not start")
                time.sleep(0.01)
            with httpx.Client(
                base_url=f"http://127.0.0.1:{sock.getsockname()[1]}", trust_env=False
            ) as client:
                yield client
        finally:
            server.should_exit = True
            worker.join(10)


def main():
    with TemporaryDirectory() as d:
        app = create_app(
            Path(d) / "load.db",
            scheduler=False,
            transport=httpx.MockTransport(lambda r: httpx.Response(200)),
        )
        with loopback(app) as client:
            for i in range(10):
                client.post(
                    "/api/monitors",
                    json=dict(name=f"Probe {i}", url=f"http://localhost/{i}"),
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
