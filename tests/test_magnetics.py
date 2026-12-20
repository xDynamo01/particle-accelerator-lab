import numpy as np
import pytest
from magnetics import Windings
from scipy.constants import mu_0
from scipy.integrate import quad_vec
from test_api import request

R = 0.591
ZERO = [0.0, 0.0, 0.0]


def loop(x=0.0, current=1.0, angle=0.0, kind="loop"):
    return {
        "kind": kind,
        "p": [x, 0.0, 0.0],
        "a": [0.0, 0.0, angle],
        "current": current,
    }


def axial(x, r=R):
    return mu_0 * r**2 / (2 * (r * r + x * x) ** 1.5)


def test_axis_and_helmholtz():
    for x in [0.0, 0.05, 1.0, -1.0]:
        np.testing.assert_allclose(
            Windings([loop()]).at(np.array([x, 0, 0])), [axial(x), 0, 0], rtol=1e-12
        )
    w = Windings([loop(-R / 2), loop(R / 2)])
    b = w.at(np.zeros(3))[0]
    assert b == pytest.approx(mu_0 / R * (4 / 5) ** 1.5, rel=1e-12, abs=0)
    assert abs(w.at(np.array([0.01, 0.0, 0.0]))[0] / b - 1) < 1e-6


def test_solenoid():
    x = 0.2
    expected = sum(axial(x - (j - 6.5) * 0.088, 0.501) for j in range(14))
    measured = Windings([loop(kind="coil")]).at(np.array([x, 0, 0]))
    assert measured[0] == pytest.approx(expected, rel=1e-12, abs=0)


@pytest.mark.parametrize(
    "point", [[0.25, 0.32, -0.23], [0.15, 0.73, 0.15], [0.4, 1e-7, 0]]
)
def test_biot_savart(point):
    def differential(t):
        c, s = R * np.cos(t), R * np.sin(t)
        delta = np.array(point) - [0, c, s]
        return np.cross([0.0, -s, c], delta) / np.linalg.norm(delta) ** 3

    ref = quad_vec(differential, 0, 2 * np.pi, epsrel=1e-12)[0] * mu_0 / (4 * np.pi)
    np.testing.assert_allclose(
        Windings([loop()]).at(np.array(point)), ref, rtol=1e-9, atol=1e-17
    )


def test_superposition_and_rotation():
    a, b = loop(), loop(current=-2, angle=np.pi / 2)
    pair = Windings([a, b])
    np.testing.assert_allclose(
        pair.at(np.zeros(3)), [axial(0), -2 * axial(0), 0], atol=1e-18
    )
    p = np.array([0.1, 0.2, 0.3])
    np.testing.assert_allclose(
        pair.at(p), Windings([a]).at(p) + Windings([b]).at(p), rtol=1e-12
    )
    np.testing.assert_allclose(Windings([a, loop(current=-1)]).at(p), 0, atol=1e-18)


def test_probe_and_mask():
    for point in [[0, R, 0], [0, R + 0.02, 0]]:
        assert (
            request(
                "POST", "field", json={"coils": [loop()], "probe": point}
            ).status_code
            == 422
        )
    result = request("POST", "field", json={"coils": [loop()], "probe": ZERO}).json()
    assert result["masked"] > 0
    assert len(result["samples"]) + result["masked"] == 209
    assert result["magnitude_T"] == pytest.approx(axial(0), rel=1e-12, abs=0)
    assert (
        request(
            "POST", "field", json={"coils": [loop()] * 25, "probe": ZERO}
        ).status_code
        == 422
    )


def test_motion():
    config = {
        "mass": 1e-27,
        "charge": 1e-19,
        "position": ZERO,
        "velocity": [1e4, 2e4, 0],
        "electric": ZERO,
        "magnetic": ZERO,
        "dt": 1e-7,
        "steps": 100,
        "coils": [loop()],
    }

    def final(n):
        r = request("POST", "run", json=config | {"steps": n, "dt": 1e-5 / n}).json()
        assert r["reference"] is None
        assert r["max_residual_J"] < 1e-31
        return np.array(r["samples"][-1][1:4])

    coarse, mid, fine = final(50), final(100), final(200)
    assert fine[2] < 0
    assert np.linalg.norm(coarse - mid) / np.linalg.norm(mid - fine) == pytest.approx(
        4, rel=0.01
    )
    for patch in [{"position": [0, R, 0]}, {"dt": 1e-4}]:
        assert request("POST", "run", json=config | patch).status_code == 422
