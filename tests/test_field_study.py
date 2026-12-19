import sqlite3
from scripts.field_study import tick, STEP, TOTAL


def test_missing_slots_and_publication():
    db = sqlite3.connect(":memory:")
    checks = []
    public = []

    def probe(item):
        checks.append(item)
        return item[0], int(item[0] != "atlas"), 18

    tick(db, 10, probe, public.append)
    tick(db, 11, probe, public.append)
    report, _ = tick(db, 10 + 2 * STEP, probe, public.append)
    assert len(checks) == 8 and len(public) == 1
    assert "2 / 2 | 100.00% | 1 | 18 ms" in report
    assert "0 / 2 | 0.00% | 1 |" in report
    final, done = tick(db, 10 + TOTAL * STEP, probe, public.append)
    assert done and len(checks) == 8 and len(public) == 2
    assert "Complete" in final
