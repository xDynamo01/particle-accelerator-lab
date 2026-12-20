import numpy as np
import pytest
from pint import DimensionalityError
from science import catalog, density, solve
from test_api import request


def test_catalog():
    assert catalog()["materials"]["Cobre"] == pytest.approx(8960)
    assert catalog()["materials"]["REBCO"] is None
    assert len(request("GET", "catalog").json()["species"]) == 9
    ions = catalog()["species"]
    assert ions["¹²C⁺"]["mass"] == pytest.approx(1.99256e-26, rel=1e-5, abs=0)
    assert ions["⁴He⁺"]["mass"] > ions["α / He²+"]["mass"]
    assert ions["¹⁶O⁺"]["Z"] == 8
    assert request("GET", "copper?temperature_K=298.15").json()[
        "cp_J_kgK"
    ] == pytest.approx(385.1, abs=0.3)
    assert request("GET", "copper?temperature_K=1500").status_code == 422
    assert request("POST", "density", json={"value": 2, "unit": "m"}).status_code == 422
    with pytest.raises(DimensionalityError):
        density(1, "m")


def integrate(e=0, b=0, n=500):
    return np.array(
        solve(1.0, -1.0, [0, 0, 0], [2, 0, 1], [e, 0, 0], [0, 0, b], 6 / n, n)[
            "samples"
        ]
    )


@pytest.mark.parametrize("e", [0, 3])
def test_linear(e):
    a = integrate(e)
    t = a[:, 0]
    np.testing.assert_allclose(a[:, 1], 2 * t - e * t * t / 2, atol=1e-10, rtol=1e-10)
    np.testing.assert_allclose(a[:, 4], 2 - e * t, atol=1e-10, rtol=1e-10)
    np.testing.assert_allclose(a[:, 3], t, atol=1e-10, rtol=1e-10)


def test_helix():
    a = integrate(b=2)
    np.testing.assert_allclose(
        np.hypot(a[:, 1], a[:, 2] - 1), 1, atol=1e-10, rtol=1e-10
    )
    np.testing.assert_allclose(a[:, 6], 1, rtol=1e-10)
    np.testing.assert_allclose(a[:, 7], 2.5, rtol=1e-10)
    assert np.unwrap(np.arctan2(a[:, 5], a[:, 4]))[-1] / 6 == pytest.approx(
        2, rel=0.001
    )


def test_convergence():
    def error(n):
        return abs(integrate(b=2, n=n)[-1, 1] - np.sin(12))

    assert 3.95 < error(300) / error(600) < 4.05


def test_guards():
    config = {
        "mass": 1e-30,
        "charge": 1e-19,
        "position": [0] * 3,
        "velocity": [0] * 3,
        "electric": [0] * 3,
        "magnetic": [0, 0, 1],
        "dt": 1e-8,
        "steps": 2,
    }
    for patch in [
        {},
        {"dt": 1e-15, "velocity": [3e7, 0, 0]},
        {"mass": 0},
        {"steps": 3001},
        {"electric": [0]},
    ]:
        assert request("POST", "run", json=config | patch).status_code == 422
    assert request("POST", "run", json=config | {"dt": 1e-14}).status_code == 200
