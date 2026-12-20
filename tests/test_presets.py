import json
from pathlib import Path

import numpy as np
import pytest
from science import catalog
from test_api import request

presets = json.loads(
    (Path(__file__).resolve().parents[1] / "apps/frontend/src/presets.json").read_text(
        encoding="utf8"
    )
)


def inputs(i):
    p = presets[i]
    e = catalog()["species"]["e−"]
    coils = [
        {
            "kind": o["kind"],
            "current": o["current"],
            "p": [o["x"], 0, 0],
            "a": [0, 0, 0],
        }
        for o in p["parts"]
        if o.get("current")
    ]
    return p["config"] | {"mass": e["mass"], "charge": e["charge"], "coils": coils}


@pytest.mark.parametrize("i", range(5))
def test_presets(i):
    data = inputs(i)
    response = request("POST", "run", json=data)
    assert response.status_code == 200, response.text[:120]
    result = response.json()
    a = np.array(result["samples"])
    assert a.shape == (data["steps"] + 1, 8)
    assert result["max_residual_J"] / max(a[:, 7]) < 1e-10
    if i == 0:
        assert (
            a[-1, 7] > a[0, 7] and result["reference"]["max_position_error_m"] < 1e-10
        )
    if i == 1:
        r = data["mass"] * 650000 / abs(data["charge"] * 8e-6)
        np.testing.assert_allclose(np.hypot(a[:, 1], a[:, 2] + 0.46 - r), r, rtol=1e-10)
    if i == 2:
        np.testing.assert_allclose(a[:, 4], 5e5, rtol=1e-10)
    if i == 3:
        assert len(data["coils"]) == 3 and result["reference"] is None
    if i == 4:
        assert a[0, 4] > 0 and min(a[:, 4]) < 0
