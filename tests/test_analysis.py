import csv
import io
import json

import archive
import h5py
import numpy as np
import pytest
from test_api import request
from test_presets import inputs


@pytest.fixture(autouse=True)
def isolate(tmp_path, monkeypatch):
    archive.database.cache_clear()
    monkeypatch.setenv("ARK_DB", str(tmp_path / "test.sqlite3"))
    yield
    archive.database.cache_clear()


def record(i):
    params = inputs(i)
    snapshot = {
        "config": {k: v for k, v in params.items() if k != "coils"},
        "parts": params["coils"],
        "solver": "boris-filaments/1" if params["coils"] else "boris-classical/1",
    }
    res = request("POST", "run", json=params | {"experiment": json.dumps(snapshot)})
    assert res.status_code == 200
    return res.json()


def test_replay_and_export():
    a, b = record(1), record(3)
    path = "runs/" + a["id"]
    archive.database.cache_clear()
    saved = request("GET", path).json()
    assert saved["samples"] == a["samples"]
    assert (
        request("POST", "run", json=saved["inputs"]).json()["samples"] == a["samples"]
    )
    assert len(request("GET", "runs").json()) == 2
    assert request("GET", "runs/nope").status_code == 404
    cv = request("POST", path + "/convergence").json()
    assert cv["order"] == pytest.approx(2, abs=0.01)
    assert cv["fine_error_m"] > 0

    def export(ext):
        return request("GET", path + "/export/" + ext + "?other=" + b["id"])

    with h5py.File(io.BytesIO(export("h5").content), "r") as file:
        assert set(file) == {a["id"], b["id"]}
        for r in [a, b]:
            np.testing.assert_array_equal(file[r["id"]]["samples"][:], r["samples"])
        assert json.loads(file[a["id"]]["metadata"][()])["convergence"] == cv
    rows = list(csv.reader(io.StringIO(export("csv").text)))
    assert len(rows) == 1 + len(a["samples"]) + len(b["samples"])
    np.testing.assert_array_equal(np.array(rows[-1][1:], float), b["samples"][-1])
    assert b["id"] in export("md").text


def test_roundoff_and_malformed():
    key = record(0)["id"]
    assert request("POST", "runs/" + key + "/convergence").json()["order"] is None
    assert (
        request("POST", "run", json=inputs(1) | {"experiment": "{}"}).status_code == 422
    )


def test_helical_replay():
    from test_geometry import coil

    params = inputs(2) | {"coils": [coil], "steps": 30}
    snapshot = {
        "config": {k: v for k, v in params.items() if k != "coils"},
        "parts": [coil],
        "solver": "boris-filaments/1",
    }
    data = params | {"experiment": json.dumps(snapshot)}
    response = request("POST", "run", json=data)
    assert response.status_code == 200
    path = "runs/" + response.json()["id"]
    result = request("GET", path).json()
    assert result["reference"] is None
    assert (
        request("POST", "run", json=result["inputs"]).json()["samples"]
        == result["samples"]
    )
    assert request("POST", path + "/convergence").status_code == 200
    assert (
        request(
            "POST", "run", json=data | {"coils": [coil | {"current": 3.0}]}
        ).status_code
        == 422
    )


def test_rk4_order_and_compatibility():
    params = inputs(1) | {"method": "rk4"}
    doc = {
        "config": {k: v for k, v in params.items() if k != "coils"},
        "parts": [],
        "solver": "rk4-uniform/1",
    }
    result = request(
        "POST", "run", json=params | {"experiment": json.dumps(doc)}
    ).json()
    assert result["reference"]["max_position_error_m"] < 1e-6
    assert result["runtime_s"] > 0
    check = request("POST", "runs/" + result["id"] + "/convergence").json()
    assert check["order"] == pytest.approx(4, abs=0.1)
    assert check["fine_error_m"] > 0
    assert request("POST", "run", json=inputs(3) | {"method": "rk4"}).status_code == 422
