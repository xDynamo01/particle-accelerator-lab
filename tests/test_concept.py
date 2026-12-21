import pytest
from test_api import request
import concept


def test_ledger(study_db):
    r = request("POST", "studies/concept", json={"heat": 40000}).json()
    assert r["net"] == 2600 and r["low"] == 1640 and r["high"] == 3560
    assert r["recirculation"] == pytest.approx(7000 / 9600)
    assert r["gross"] + r["rejected"] == 40000
    assert r["minimum"] > r["discrepancy"] > 0
    assert len(r["coils"]) == 2
    assert r["samples"][0][1:] == pytest.approx(r["samples"][-1][1:])
    assert "hipotético" in request("GET", f"studies/{r['id']}/export/md").text


def test_no_source():
    r = concept.simulate(concept.Concept(heat=0, current=0, max_load=0))
    assert r["recirculation"] is None and r["net"] == -3000 and r["weak"] and r["over"]


@pytest.mark.parametrize(
    "bad", [{}, {"heat": -1}, {"heat": 1, "efficiency": 0.8}, {"heat": 1, "major": 0.5}]
)
def test_limits(bad):
    assert request("POST", "studies/concept", json=bad).status_code == 422
