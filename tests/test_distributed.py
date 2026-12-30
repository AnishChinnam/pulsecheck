"""Only run against a dedicated test instance."""

import os, uuid, time, pytest
from concurrent.futures import ThreadPoolExecutor
from pulsecheck.models import ProbeResult
from pulsecheck.distributed import claim, dispatch, finish, init
from pulsecheck.store import utcnow


@pytest.mark.skipif(
    not os.getenv("PULSE_TEST_DSN"), reason="requires isolated PostgreSQL"
)
def test_fenced_probes(monkeypatch):
    monkeypatch.setenv("PULSE_QUEUE_DSN", os.environ["PULSE_TEST_DSN"])
    monkeypatch.setenv("PULSE_REDIS", os.environ["PULSE_TEST_REDIS"])
    import redis

    bus = redis.from_url(os.environ["PULSE_REDIS"])
    init()
    with ThreadPoolExecutor(1) as pool:
        result = pool.submit(dispatch, dict(id=3, name="local"))
        assert bus.blpop("pulse:wake", timeout=10)
        key, lease, m = claim()
        assert claim() is None
        probe = ProbeResult(m["id"], utcnow(), True, 4, 200, 1)
        assert not finish(key, uuid.uuid4(), probe)
        assert finish(key, lease, probe) == 1
        assert not finish(key, lease, probe)
        assert result.result(timeout=10) == probe
