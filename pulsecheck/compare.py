"""Walk-forward comparison with Isolation Forest. Inputs ordered oldest first."""

from .anomalies import score


def compare(values):
    from sklearn.ensemble import IsolationForest

    model = None
    pred = []
    baseline = score([dict(ok=True, latency_ms=v) for v in values[::-1]])[::-1]
    for i, x in enumerate(values):
        if i >= 60 and i % 30 == 0:
            model = IsolationForest(
                n_estimators=60, random_state=41, contamination=0.03
            ).fit([[v] for v in values[i - 60 : i]])
        pred.append(
            (
                baseline[i]["anomaly"],
                bool(
                    model is not None
                    and x > baseline[i]["baseline_ms"]
                    and model.predict([[x]])[0] < 0
                ),
            )
        )
    return pred


if __name__ == "__main__":
    import random, json, sys

    if len(sys.argv) > 1:
        print(json.dumps(compare(json.load(open(sys.argv[1])))))
        quit()
    rng = random.Random(41)
    labels = [i >= 60 and i % 17 == 0 for i in range(360)]
    values = [
        rng.gauss(120, 9) + (rng.choice([28, 80, 130]) if label else 0)
        for label in labels
    ]
    print(
        json.dumps(
            {
                name: dict(
                    tp=sum(a and b for a, b in zip(labels[60:], flags[60:])),
                    fp=sum(not a and b for a, b in zip(labels[60:], flags[60:])),
                    positives=sum(labels),
                )
                for name, flags in zip(
                    ["mad", "isolation_forest"], zip(*compare(values))
                )
            },
            indent=2,
        )
    )
