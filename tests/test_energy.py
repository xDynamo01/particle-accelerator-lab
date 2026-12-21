import numpy as np
import pytest
from energy import Energy, simulate
from scipy.integrate import solve_ivp
from test_api import request


def params(**overrides):
    return Energy.model_validate(
        {
            "duration": 900.0,
            "power": 2400.0,
            "efficiency": 0.75,
            "pump": 80.0,
            "mass": 10.0,
            "cp": 800.0,
            "initial": 293.15,
            "ambient": 293.15,
            "conductance": 12.0,
            "capacity": 180000.0,
            "stored": 20000.0,
            "charger": 1200.0,
            "switch": 200.0,
            "eta_in": 0.9,
            "eta_out": 0.92,
            "limit_K": 325.0,
            "limit_W": 3500.0,
        }
        | overrides
    )


def test_budget_and_limits():
    d = params()
    r = simulate(d)
    a = np.array(r["samples"])
    assert r["over_power"] and r["peak_draw"] == 3680
    assert r["charged_J"] == pytest.approx(160000 / 0.9)
    assert r["delivered_J"] == pytest.approx(180000 * 0.92)
    assert r["max_residual"] < 1e-8
    assert max(a[:, 2]) == pytest.approx(d.capacity) and min(a[:, 2]) >= 0
    np.testing.assert_allclose(
        np.diff(a[:, 5]), a[:-1, 3] * np.diff(a[:, 0]), atol=1e-8
    )

    def rhs(_t, y):
        return [(600 - 12 * (y[0] - 293.15)) / 8000]

    def limit(_t, y):
        return y[0] - 325

    ref = solve_ivp(
        rhs, [0, 900], [293.15], events=limit, rtol=1e-11, atol=1e-11, t_eval=a[:, 0]
    )
    np.testing.assert_allclose(a[:, 1], ref.y[0], atol=1e-7, rtol=0)
    assert r["crossing"] == pytest.approx(ref.t_events[0][0], abs=1e-6)


def test_adiabatic():
    r = simulate(params(conductance=0, capacity=0, stored=0))
    final = r["samples"][-1]
    assert final[1] == pytest.approx(293.15 + 600 * 900 / 8000)
    assert final[2] == 0 and final[10] == 0
    assert final[5] == 2480 * 900
    assert r["tau"] is None


def test_cooling_and_no_load():
    r = simulate(params(initial=350, power=0, pump=0, charger=0))
    assert r["crossing"] == 0
    assert r["samples"][-1][10] > 0
    assert r["max_residual"] < 1e-8
    assert r["samples"][-1][5] == 0
    assert simulate(params(initial=260, power=0))["samples"][-1][10] < 0


def test_storage_only():
    r = simulate(params(switch=0, stored=1e7, capacity=1e7, eta_out=1, efficiency=1))
    assert r["peak_draw"] == 0 and r["samples"][-1][5] == 0
    assert r["samples"][-1][1] == 293.15


def test_guards(study_db):
    d = params().model_dump()
    for patch in [
        {"stored": 1e7},
        {"eta_in": 1.1},
        {"eta_out": 0},
        {"efficiency": -1},
        {"conductance": -1},
        {"mass": 0},
        {"switch": 901},
    ]:
        assert request("POST", "studies/energy", json=d | patch).status_code == 422
    r = request("POST", "studies/energy", json=d).json()
    assert request("GET", "studies/" + r["id"]).json() == r
    assert "Trabalho útil" in request("GET", "studies/" + r["id"] + "/export/md").text


def test_asymptote_and_large_conductance():
    r = simulate(params(limit_K=343.15, duration=1e6))
    assert r["crossing"] is None
    r = simulate(params(duration=1e6, conductance=1e6, initial=5000, mass=0.01, cp=1))
    assert r["max_residual"] < 1e-4
