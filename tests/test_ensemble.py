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
