"""Causal latency scoring for one monitor, newest first."""
from collections import deque
from statistics import median

WINDOW = 30


def score(checks):
    history = deque(maxlen=WINDOW)
    result = []
    for check in reversed(checks):
        value = check["latency_ms"]
        valid = check["ok"] and value is not None
        baseline = threshold = None
        if valid and len(history) >= 10:
            baseline = median(history)
            mad = median(abs(x - baseline) for x in history)
            threshold = baseline + max(25, 4 * 1.4826 * mad)
        result.append(dict(check, baseline_ms=baseline, threshold_ms=threshold,
                           anomaly=threshold is not None and value > threshold))
        if valid:
            history.append(value)
    return result[::-1]
