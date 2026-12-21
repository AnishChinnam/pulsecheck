from pulsecheck.anomalies import score


def samples(*values):
    return [dict(ok=x is not None, latency_ms=x) for x in values]


def test_causal_spikes():
    rows = samples(126, None, 125, *([100]*10))
    original = score(rows)
    assert [i for i,x in enumerate(original) if x["anomaly"]] == [0]
    assert original[0]["threshold_ms"] == 125
    assert original[1]["baseline_ms"] is None
    assert original[3]["threshold_ms"] is None
    assert score(samples(600,800)+rows)[2:] == original


def test_adapts_and_handles_variance():
    assert not score(samples(150,*([90,110]*15)))[0]["anomaly"]
    assert score(samples(*([500]*31),*([10]*30)))[0]["baseline_ms"] == 500
