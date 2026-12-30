"""PostgreSQL holds probe leases. Redis wakeups only reduce idle time."""

import os, uuid, time, asyncio, json
from dataclasses import asdict
from .models import MonitorInput, ProbeResult
from .monitor import MonitorService, Settings
import httpx


def db():
    import psycopg

    return psycopg.connect(os.environ["PULSE_QUEUE_DSN"], connect_timeout=3)


def init():
    with db() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS pulse_tasks (
 id uuid primary key, monitor jsonb not null, expires timestamptz not null, lease uuid, until_at timestamptz, result jsonb)""")


def signal(wait=False):
    if not os.getenv("PULSE_REDIS"):
        return time.sleep(0.25) if wait else None
    import redis

    try:
        with redis.from_url(
            os.environ["PULSE_REDIS"], socket_connect_timeout=1, socket_timeout=2
        ) as bus:
            if wait:
                bus.blpop("pulse:wake", timeout=1)
            else:
                bus.setex("pulse:active", 60, 1)
                bus.rpush("pulse:wake", "1")
                bus.expire("pulse:wake", 60)
    except redis.RedisError:
        if wait:
            time.sleep(0.25)


def dispatch(monitor):
    init()
    key = uuid.uuid4()
    with db() as conn:
        conn.execute("delete from pulse_tasks where expires<now()")
        conn.execute(
            "insert into pulse_tasks(id,monitor,expires) values(%s,%s,now()+interval '90 seconds')",
            (key, json.dumps(monitor)),
        )
    signal()
    end = time.monotonic() + 80
    while time.monotonic() < end:
        with db() as conn:
            row = conn.execute(
                "delete from pulse_tasks where id=%s and result is not null returning result",
                (key,),
            ).fetchone()
        if row:
            return ProbeResult(**row[0])
        time.sleep(0.25)
    raise TimeoutError("No worker response")


def claim():
    with db() as conn:
        return conn.execute(
            """update pulse_tasks set lease=%s,until_at=now()+interval '55 seconds'
    where id=(select id from pulse_tasks where result is null and expires>now() and (lease is null or until_at<now())
    order by expires for update skip locked limit 1) returning id,lease,monitor""",
            (uuid.uuid4(),),
        ).fetchone()


def finish(key, lease, result):
    with db() as conn:
        return conn.execute(
            "update pulse_tasks set result=%s where id=%s and lease=%s and until_at>now() and result is null",
            (json.dumps(asdict(result)), key, lease),
        ).rowcount


async def worker():
    init()
    settings = Settings(
        allowed_hosts=tuple(
            os.getenv("PULSECHECK_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
        )
    )
    async with httpx.AsyncClient(trust_env=False, follow_redirects=False) as client:
        service = MonitorService(None, client, settings)
        while True:
            task = claim()
            if not task:
                signal(True)
                continue
            key, lease, m = task
            target = MonitorInput.model_validate(
                {k: m[k] for k in MonitorInput.model_fields}
            )
            finish(
                key, lease, await service.probe(dict(target.model_dump(), id=m["id"]))
            )


if __name__ == "__main__":
    asyncio.run(worker())
