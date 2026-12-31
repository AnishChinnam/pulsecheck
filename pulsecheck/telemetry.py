"""Private, bounded OTLP/HTTP JSON trace receiver and searchable event log."""

import asyncio
import hmac
import json
import re
import time
from datetime import datetime, timezone
from fastapi import Header, HTTPException, Request, Query
from fastapi.responses import StreamingResponse
from .anomalies import score


def install(app, store, key, reader):
    def authorize(value, expected):
        if not hmac.compare_digest(value.encode(), ("Bearer " + expected).encode()):
            raise HTTPException(401, "Invalid telemetry credential")

    def write(rows):
        with store.connect() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS activity(
                seq INTEGER PRIMARY KEY AUTOINCREMENT,service TEXT,operation TEXT,
                trace TEXT,span TEXT,parent TEXT,started TEXT,latency_ms REAL,ok INTEGER,
                anomaly INTEGER,incident INTEGER, UNIQUE(trace,span))""")
            db.execute(
                "CREATE INDEX IF NOT EXISTS activity_kind ON activity(service,operation,seq)"
            )
            for service, operation, trace, span, parent, started, elapsed, ok in rows:
                prior = db.execute(
                    "SELECT latency_ms,ok FROM activity WHERE service=? AND operation=? ORDER BY seq DESC LIMIT 30",
                    (service, operation),
                ).fetchall()
                anomaly = score(
                    [dict(latency_ms=elapsed, ok=ok)] + [dict(r) for r in prior]
                )[0]["anomaly"]
                incident = db.execute(
                    """SELECT i.id FROM incidents i JOIN monitors m ON i.monitor_id=m.id
                WHERE lower(m.name)=lower(?) AND i.opened_at<=? AND (i.resolved_at IS NULL OR i.resolved_at>=?)
                ORDER BY i.opened_at DESC LIMIT 1""",
                    (service, started, started),
                ).fetchone()
                db.execute(
                    """INSERT OR IGNORE INTO activity(service,operation,trace,span,parent,started,latency_ms,ok,anomaly,incident)
                    VALUES(?,?,?,?,?,?,?,?,?,?)""",
                    (
                        service,
                        operation,
                        trace,
                        span,
                        parent,
                        started,
                        elapsed,
                        ok,
                        anomaly,
                        incident[0] if incident else None,
                    ),
                )
            db.execute(
                "DELETE FROM activity WHERE seq <= (SELECT max(seq)-10000 FROM activity)"
            )

    def read(q, after):
        with store.connect() as db:
            sql = """SELECT * FROM activity WHERE seq>? AND instr(lower(service||' '||operation||' '||trace||' '||
             CASE WHEN ok=0 THEN 'error' WHEN anomaly THEN 'slow' ELSE 'ok' END),lower(?))>0"""
            if after:
                return [
                    dict(r)
                    for r in db.execute(sql + " ORDER BY seq LIMIT 100", (after, q))
                ]
            return [
                dict(r)
                for r in db.execute(sql + " ORDER BY seq DESC LIMIT 100", (after, q))
            ][::-1]

    @app.post("/v1/logs")
    @app.post("/v1/traces")
    async def ingest(request: Request, authorization: str = Header("")):
        authorize(authorization, key)
        raw = bytearray()
        async for part in request.stream():
            if len(raw) + len(part) > 262144:
                raise HTTPException(413, "Batch too large")
            raw.extend(part)
        try:
            rows = []
            logs = request.url.path == "/v1/logs"
            for group in json.loads(raw)["resourceLogs" if logs else "resourceSpans"]:
                service = next(
                    a["value"]["stringValue"]
                    for a in group["resource"]["attributes"]
                    if a["key"] == "service.name"
                )
                for scope in group["scopeLogs" if logs else "scopeSpans"]:
                    for s in scope["logRecords" if logs else "spans"]:
                        if logs:
                            # Only event names, never free-form messages or attributes.
                            import hashlib

                            ts = s["timeUnixNano"]
                            name = "log." + s["eventName"]
                            trace = s["traceId"]
                            event = hashlib.sha256(
                                json.dumps(
                                    [service, trace, ts, name, s.get("spanId")]
                                ).encode()
                            ).hexdigest()[:16]
                            s = dict(
                                name=name,
                                traceId=trace,
                                spanId=event,
                                parentSpanId=s.get("spanId", ""),
                                startTimeUnixNano=ts,
                                endTimeUnixNano=ts,
                                status={
                                    "code": 2
                                    if int(s.get("severityNumber", 0)) >= 17
                                    else 1
                                },
                            )
                        name, trace, span, parent = (
                            s["name"],
                            s["traceId"],
                            s["spanId"],
                            s.get("parentSpanId", ""),
                        )
                        if len(rows) >= 128 or not all(
                            re.fullmatch(r"[\w.-]{1,64}", x) for x in (name, service)
                        ):
                            raise ValueError()
                        if (
                            not re.fullmatch("[a-f0-9]{32}", trace)
                            or not re.fullmatch("[a-f0-9]{16}", span)
                            or (
                                parent != ""
                                and not re.fullmatch("[a-f0-9]{16}", parent)
                            )
                        ):
                            raise ValueError()
                        start, end = (
                            int(s["startTimeUnixNano"]),
                            int(s["endTimeUnixNano"]),
                        )
                        if not 0 < start <= end <= time.time_ns() + 60000000000:
                            raise ValueError()
                        stamp = datetime.fromtimestamp(
                            start / 1e9, timezone.utc
                        ).isoformat(timespec="milliseconds")
                        rows.append(
                            (
                                service,
                                name,
                                trace,
                                span,
                                parent,
                                stamp,
                                (end - start) / 1e6,
                                int(s.get("status", {}).get("code") != 2),
                            )
                        )
        except (
            ValueError,
            KeyError,
            TypeError,
            AttributeError,
            StopIteration,
            OverflowError,
            RecursionError,
        ):
            raise HTTPException(422, "Invalid OTLP JSON batch") from None
        await asyncio.to_thread(write, rows)
        return {}

    @app.get("/api/activity")
    async def activity(
        q: str = Query("", max_length=80),
        after: int = Query(0, ge=0, le=2**63 - 1),
        live: bool = False,
        authorization: str = Header(""),
    ):
        authorize(authorization, reader)
        if not live:
            return await asyncio.to_thread(read, q, after)

        async def stream():
            cursor = after
            while True:
                batch = await asyncio.to_thread(read, q, cursor)
                for item in batch:
                    cursor = item["seq"]
                    yield "data: " + json.dumps(item) + "\n\n"
                if not batch:
                    yield ": waiting\n\n"
                await asyncio.sleep(1)

        return StreamingResponse(
            stream(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-store"},
        )

    return lambda: write([])
