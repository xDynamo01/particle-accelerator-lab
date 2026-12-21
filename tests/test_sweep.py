import pytest
from concept import Concept, simulate
from sweep import Batch, optimize
from test_api import request


def test_rank(study_db):
    data = {"heat": 40000, "steps": 5, "budget": 10}
    r = request("POST", "studies/sweep", json=data).json()
    assert r["samples"] == optimize(Batch(**data))["samples"]
    valid = [x for x in r["samples"] if x[-1]]
    assert 0 < len(valid) < 10
    best = next(x for x in valid if x[-1] == 1)
    assert best[5] == max(x[5] for x in valid)
    single = simulate(Concept(heat=40000, current=best[0], count=best[1]))
    assert best[2] == pytest.approx(single["minimum"])
    assert best[5] == single["low"]
    for fmt in ("md", "csv", "h5"):
        assert request("GET", f"studies/{r['id']}/export/{fmt}").is_success


def test_budget(study_db):
    assert (
        request("POST", "studies/sweep", json={"heat": 1, "budget": 3}).status_code
        == 422
    )
    assert request("GET", "studies?mode=sweep").json() == []
    assert optimize(Batch(heat=1, max_load=0))["feasible"] == 0


def test_heat_axis():
    batch = Batch(parameter="Calor · W", heat=0, current=500, steps=3, stop=40000)
    r = optimize(batch)
    assert r["columns"][0] == "heat_W"
    for row in r["samples"]:
        assert row[4] == pytest.approx(row[0] * 0.24 - 3000 - row[1] * 500)
    with pytest.raises(ValueError):
        Batch(parameter="Calor · W", heat=1, start=-1)
