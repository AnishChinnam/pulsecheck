"""Finite 30-day, single-vantage-point monitor for the four public projects."""

import base64
import concurrent.futures
import datetime as dt
import json
import math
import os
import sqlite3
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

TARGETS = {
    key: "https://anishchinnam.github.io/" + key + "/"
    for key in ("atlas", "rowforge", "pulsecheck", "chess-weakness-finder")
}
TARGETS["atlas"] += "workspace/"
STEP = 900
TOTAL = 30 * 86400 // STEP
REPO = "AnishChinnam/pulsecheck"
FILE = "field-report.md"


def probe(item):
    key, url = item
    start = time.monotonic()
    try:
        req = urllib.request.Request(
            url, headers={"User-Agent": "PulseCheck/1.0 (portfolio availability study)"}
        )
        with urllib.request.urlopen(req, timeout=12) as res:
            ok = res.status == 200 and b"<project-cover" in res.read(512000)
    except (OSError, ValueError):
        ok = False
    return key, int(ok), round((time.monotonic() - start) * 1000)


def report(db, start, slot):
    day = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m-%d")
    expected = min(TOTAL, slot + 1)
    lines = [
        "# Portfolio availability study",
        "",
        f"Started {day(start)} UTC · {'Complete' if slot >= TOTAL else 'In progress'} · {expected:,} of {TOTAL:,} scheduled intervals elapsed.",
        "",
        "| Public page | Passed / observed | Observed success | Missing intervals | p95 successful load |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for key, url in TARGETS.items():
        rows = list(
            db.execute(
                "SELECT ok,ms FROM checks WHERE name=? AND slot<?", (key, expected)
            )
        )
        times = sorted(ms for ok, ms in rows if ok)
        pct = f"{len(times) / len(rows):.2%}" if rows else "—"
        latency = f"{times[math.ceil(len(times) * 0.95) - 1]} ms" if times else "—"
        lines.append(
            f"| [{key}]({url}) | {len(times)} / {len(rows)} | {pct} | {expected - len(rows)} | {latency} |"
        )
    return "\n".join(
        lines
        + [
            "",
            "One client requests each GitHub Pages homepage every 15 minutes for 30 days. Success requires HTTP 200 and the expected page component in the response. Timing includes the network and reading HTML. JavaScript, assets and backend health are outside this test.",
            "",
            "Sleep and offline gaps can reduce coverage. Missed intervals are excluded from observed success. A failed request may reflect the local connection. These measurements do not establish a service-level guarantee.",
            "",
        ]
    )


def publish(body):
    # Only publish aggregate counts to this dedicated file on the Pages branch.
    gh = os.environ.get("PULSE_GH", "gh")

    def api(*args, data=None):
        return subprocess.run(
            [gh, "api", *args],
            input=data,
            check=True,
            text=True,
            capture_output=True,
            timeout=35,
        ).stdout

    path = f"repos/{REPO}/contents/{FILE}"
    before = json.loads(api(f"repos/{REPO}/contents/?ref=gh-pages"))
    sha = next((e["sha"] for e in before if e["name"] == FILE), None)
    payload = dict(
        branch="gh-pages",
        message="Refresh aggregate portfolio availability",
        content=base64.b64encode(body.encode()).decode(),
    )
    if sha:
        payload["sha"] = sha
    api(path, "-X", "PUT", "--input", "-", data=json.dumps(payload))


def tick(db, now, check=probe, send=None):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS study(start INTEGER, published INTEGER);
    CREATE TABLE IF NOT EXISTS checks(slot INTEGER,name TEXT,ok INTEGER,ms INTEGER,PRIMARY KEY(slot,name));
    """)
    if not db.execute("SELECT 1 FROM study").fetchone():
        db.execute("INSERT INTO study VALUES(?,-1)", (now,))
        db.commit()
    start, previous = db.execute("SELECT start,published FROM study").fetchone()
    slot = max(0, (now - start) // STEP)
    if (
        slot < TOTAL
        and not db.execute("SELECT 1 FROM checks WHERE slot=?", (slot,)).fetchone()
    ):
        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            values = list(pool.map(check, TARGETS.items()))
        db.executemany(
            "INSERT OR IGNORE INTO checks VALUES(?,?,?,?)", [(slot, *r) for r in values]
        )
        db.commit()
    body = report(db, start, slot)
    day = min(30, slot * STEP // 86400)
    if send and day > previous:
        send(body)
        db.execute("UPDATE study SET published=?", (day,))
        db.commit()
    return body, slot >= TOTAL


if __name__ == "__main__":
    with sqlite3.connect("availability.db") as db:
        body, done = tick(
            db, int(time.time()), send=publish if "--publish" in sys.argv else None
        )
    Path(FILE).write_text(body)
    if done and "--scheduled" in sys.argv:
        # Retire only this study's own launch agent.
        name = "dev.pulsecheck.portfolio30"
        path = Path.home() / "Library/LaunchAgents" / (name + ".plist")
        if path.exists() and str(Path(__file__).resolve()) in path.read_text():
            path.unlink()
            subprocess.run(["/bin/launchctl", "bootout", f"gui/{os.getuid()}/{name}"])
