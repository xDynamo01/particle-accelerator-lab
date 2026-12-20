import numpy as np
import pytest
from science import solve, uniform_reference
from scipy.linalg import expm
from test_api import request


@pytest.mark.parametrize("q", [-1, 0, 1])
def test_independent_exponential(q):
    e = np.array([0.4, -2.0, 0.1])
    b = np.array([1.0, 2.0, -3.0])
    generator = np.zeros((7, 7))
    generator[:3, 3:6] = np.eye(3)
    generator[3:6, 3:6] = q * np.cross(np.eye(3), b).T
    generator[3:6, 6] = q * e
    initial = np.arange(1.0, 8.0)
    initial[-1] = 1
    values = np.array(
        [[t, *(expm(generator * t) @ initial)] for t in [0, 1e-7, 0.25, 2]]
    )
    ref = uniform_reference(values, 1, q, e, b)
    assert ref["max_position_error_m"] < 1e-12
    assert ref["max_velocity_error_m_s"] < 1e-12


def test_uniform_refinement():
    def error(n):
        return solve(1, 1, [2, 0, 0], [0, 1, 0], [0.1, 0, 1], [0, 0, 2], 1 / n, n)[
            "reference"
        ]["max_position_error_m"]

    assert error(50) / error(100) == pytest.approx(4, rel=0.001)


def test_real_electron():
    particle = request("GET", "catalog").json()["species"]["e−"]
    r = request(
        "POST",
        "run",
        json={
            "mass": particle["mass"],
            "charge": particle["charge"],
            "position": [0, 0, 0],
            "velocity": [5e5, 0, 3e5],
            "electric": [0, 0, 0],
            "magnetic": [1e-5, 0, 0],
            "steps": 640,
            "dt": 1e-8,
        },
    ).json()
    assert 0 < r["reference"]["max_position_error_m"] < 6e-5
    assert r["max_residual_J"] < 1e-30
