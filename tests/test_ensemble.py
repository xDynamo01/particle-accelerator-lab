import io

import h5py
import numpy as np
import pytest
from ensemble import simulate
from ensembles import example
from science import catalog, solve
from test_api import request


def test_reproducible():
    a = simulate(example())
    assert a == simulate(example(workers=2))
    assert a["samples"] != simulate(example(seed=43))["samples"]
    assert sum(sum(g["faces"]) for g in a["species"]) == a["samples"][-1][2] > 0
    for frame, row in zip(a["density"], a["samples"], strict=True):
        assert np.sum(frame) * (0.05**2) == pytest.approx(row[1])
        assert row[1] + row[2] == 2048


def test_against_scalar():
    settings = example(count=1, fraction=0.0, spread=0.0, width=0.0, electric=0.12)
    result = simulate(settings)
    sp = catalog()["species"]["e−"]
    ref = solve(
        sp["mass"],
        sp["charge"],
        [0, 0, 0],
        [settings.speed, 0, 0],
        [settings.electric, 0, 0],
        [0, 0, settings.magnetic],
        settings.dt,
        settings.steps,
    )
    np.testing.assert_allclose(
        np.array(result["samples"])[:, 4:7],
        np.array(ref["samples"])[::10, 1:4],
        atol=1e-12,
    )
    assert result["species"][0]["max_work_error_J"] < 1e-30


def test_exit_and_limits():
    r = simulate(example(speed=-1e6, spread=0.0, width=0.0, magnetic=0.0, fraction=0.0))
    assert r["species"][0]["faces"] == [2048, 0, 0, 0, 0, 0]
    assert r["samples"][-1][1] == 0 and len(r["samples"]) == 41
    for patch in [
        {"first": "x"},
        {"width": 8},
        {"magnetic": 10.0},
        {"steps": 1001},
        {"count": 32768},
    ]:
        assert (
            request(
                "POST", "studies/ensemble", json=example().model_dump() | patch
            ).status_code
            == 422
        )


def test_archive(study_db):
    data = example(count=100).model_dump()
    record = request("POST", "studies/ensemble", json=data).json()
    path = "studies/" + record["id"]
    assert request("GET", path).json() == record
    with h5py.File(
        io.BytesIO(request("GET", path + "/export/h5").content), "r"
    ) as file:
        assert file["density"].shape == (41, 40, 40)
        np.testing.assert_array_equal(file["samples"][:], record["samples"])
    assert len(request("GET", path + "/export/csv").text.splitlines()) == 42


def test_box():
    base = {
        "count": 2,
        "speed": 1e6,
        "spread": 0.0,
        "width": 0.0,
        "magnetic": 0.0,
        "fraction": 0.5,
        "steps": 250,
    }
    det = simulate(example(**base, boundary="Detector"))
    for sp, cloud in zip(det["species"], det["cloud"], strict=True):
        assert sp["detections"][0] == pytest.approx([1e-6, 1, 1, 0, 0])
        assert len(cloud) == len(det["samples"]) == len(det["divergence_rad"])
    ref = simulate(example(**base, boundary="Reflexão"))
    assert ref["samples"][-1][4] == pytest.approx(-0.5)
    assert ref["samples"][0][3] == ref["samples"][-1][3]
    assert ref["samples"][-1][1] == 2


def test_pairs_and_resume(study_db):
    from ensemble import collide
    from journal import Snapshot

    rng = np.random.default_rng(4)
    v = rng.normal(size=(100, 3))
    v0 = v.copy()
    collide(v, np.arange(100), rng)
    np.testing.assert_allclose(v.sum(axis=0), v0.sum(axis=0), atol=1e-12)
    assert np.sum(v**2) == pytest.approx(np.sum(v0**2))
    d = example(count=100, pairs=5e6, workers=2, scattering=3e6)
    s = Snapshot("d" * 32)
    r = simulate(d, s)
    assert s.child("b").load()
    assert r == simulate(d, s)
    assert r["species"][0]["collisions"] > 0


def test_reflection_fields():
    for field in [0.0, 1e-6]:
        d = example(
            count=4,
            fraction=0.0,
            speed=1e6,
            spread=0.0,
            width=0.0,
            magnetic=field,
            electric=0.05,
            boundary="Reflexão",
        )
        r = simulate(d)
        assert sum(r["species"][0]["faces"]) > 0
        assert r["samples"][-1][1] == 4
        assert r["species"][0]["max_work_error_J"] < 1e-29


def test_detector_turnaround_and_arc():
    from detector import advance

    for a, b, vx, radius, expected in [
        (-2.0, 0.0, 1.0, 0.2, (1 - np.sqrt(0.2)) / 2),
        (0.0, 0.05, 1.0, 0.5, np.arcsin(0.025) / 0.05),
    ]:
        pos = np.zeros((1, 3))
        v = np.array([[vx, 0.0, 0.0]])
        mask = np.ones(1, dtype=bool)
        events = []
        advance(pos, v, mask, a, b, 1.0, radius, np.zeros(6, dtype=int), events, 0.0)
        assert not mask[0] and events[0][1] == 1
        assert events[0][0] == pytest.approx(expected, abs=1e-12)
        assert events[0][2] == pytest.approx(radius, abs=1e-12)
