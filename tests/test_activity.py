from fastapi.testclient import TestClient
from pulsecheck.api import create_app
import time


def test_activity(tmp_path, monkeypatch):
    monkeypatch.setenv("PULSE_INGEST_KEY", "sender")
    monkeypatch.setenv("PULSE_READ_KEY", "reader")
    app = create_app(tmp_path / "pulse.db", scheduler=False)
    start = time.time_ns() - 1000000000
    spans = [
        dict(
            name="check",
            traceId="c" * 32,
            spanId=f"{i + 1:016x}",
            startTimeUnixNano=str(start),
            endTimeUnixNano=str(start + (100 if i == 11 else 1) * 1000000),
        )
        for i in range(12)
    ]
    event = {
        "resourceSpans": [
            {
                "resource": {
                    "attributes": [
                        {"key": "service.name", "value": {"stringValue": "atlas"}}
                    ]
                },
                "scopeSpans": [{"spans": spans}],
            }
        ]
    }
    with TestClient(app) as c:
        assert c.post("/v1/traces", json=event).status_code == 401
        for _ in range(2):
            assert (
                c.post(
                    "/v1/traces", json=event, headers={"Authorization": "Bearer sender"}
                ).status_code
                == 200
            )
        assert (
            c.get(
                "/api/activity", headers={"Authorization": "Bearer sender"}
            ).status_code
            == 401
        )
        c.headers["Authorization"] = "Bearer reader"
        assert len(c.get("/api/activity").json()) == 12
        assert len(c.get("/api/activity?q=slow").json()) == 1
        assert not c.get("/api/activity?q=rowforge").json()
        assert len(c.get("/api/activity?after=10").json()) == 2

        with app.state.store.connect() as db:
            db.execute(
                "INSERT INTO monitors(name,url,expected_status,timeout_seconds,attempts,created_at) VALUES('Atlas','https://example.org',200,2,1,'2020')"
            )
            db.execute("INSERT INTO incidents(monitor_id,opened_at) VALUES(1,'2020')")
        record = dict(
            timeUnixNano=str(start),
            traceId="c" * 32,
            spanId="1" * 16,
            eventName="timeout",
            severityNumber=17,
            body={"stringValue": "PRIVATE"},
        )
        logs = {
            "resourceLogs": [
                {
                    "resource": event["resourceSpans"][0]["resource"],
                    "scopeLogs": [{"logRecords": [record]}],
                }
            ]
        }
        assert c.post(
            "/v1/logs", json=logs, headers={"Authorization": "Bearer sender"}
        ).is_success
        errors = c.get("/api/activity?q=error")
        assert errors.json()[0]["incident"] == 1
        assert "PRIVATE" not in errors.text
