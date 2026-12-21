import io

import h5py
import numpy as np
import pytest
from landau import TARGETS, settings
from plasma import simulate
from test_api import request


@pytest.mark.parametrize("k", list(TARGETS))
def test_published(k):
    params = settings(k=k)
    r = simulate(params)
    w, g = TARGETS[k]
    assert abs(r["omega"] - w) < 0.002
    assert abs(r["gamma"] - g) < 0.0007
    assert r["mass_error"] < 1e-11 and r["wave_error"] < 0.001
    assert r["fit_error"] < 0.01
    assert r["recurrence"] > 24
    # Gauss law at start and after self-consistent evolution.
    for frame in [0, 8, 24]:
        perturbation = np.array(r["phase"][frame]).sum(axis=0) * 12 / params.nv
        mode = 2 * np.mean(
            perturbation * np.cos(2 * np.pi * np.arange(params.nx) / params.nx)
        )
        if frame == 0:
            assert mode == pytest.approx(0.001, abs=1e-12)
        from scipy import constants as sc

        scale = sc.m_e * r["thermal_m_s"] * r["omega_p"] / sc.e
        assert r["samples"][r["indices"][frame]][2] / scale == pytest.approx(
            -mode / k, abs=1e-13
        )


def test_refinement_and_scaling():
    coarse, fine = simulate(settings(dt=0.1)), simulate(settings(dt=0.05, density=4e12))
    assert coarse["wave_error"] / fine["wave_error"] == pytest.approx(4, rel=0.02)
    assert coarse["samples"][-1][0] == pytest.approx(2 * fine["samples"][-1][0])
    assert coarse["debye_m"] == pytest.approx(2 * fine["debye_m"])


def test_limits_and_hdf(study_db):
    config = settings().model_dump()
    for invalid in [
        {"alpha": 0.5},
        {"dt": 1},
        {"k": 0.01},
        {"nx": 2048},
        {"temperature": 0},
    ]:
        assert (
            request("POST", "studies/plasma", json=config | invalid).status_code == 422
        )
    response = request("POST", "studies/plasma", json=config).json()
    file = request("GET", "studies/" + response["id"] + "/export/h5")
    with h5py.File(io.BytesIO(file.content), "r") as data:
        np.testing.assert_array_equal(data["field"][:], response["field"])
        assert data["phase"].shape == (25, 128, 32)
