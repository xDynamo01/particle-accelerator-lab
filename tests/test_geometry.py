import numpy as np
import pytest
from geometry import coil, reference
from paths import Segments, trace, vertices
from test_api import request
from test_magnetics import loop


def test_closed():
    points = vertices(coil)
    assert points.shape == (385, 3)
    np.testing.assert_array_equal(points[0], points[-1])
    np.testing.assert_allclose(points[0], [1.56, 0, 0])
    _, mask = Segments([coil]).evaluate(points[:3])
    assert mask.all()


@pytest.mark.parametrize("point", [[0, 0, 0], [1.2, 0, 0], [0.4, 0.3, 0.2]])
def test_spatial_refinement(point):
    exact = reference(np.array(point))
    errors = []
    for n in (16, 32, 64):
        actual = Segments([coil], n).evaluate(np.array([point]))[0][0]
        errors.append(np.linalg.norm(actual - exact) / np.linalg.norm(exact))
    assert errors[1] < 0.01, errors
    assert 3.5 < errors[1] / errors[2] < 4.5, errors


def test_trace():
    result = request(
        "POST",
        "trace",
        json={"probe": [0, 0, 0], "coils": [loop()], "steps": 20, "step": 0.01},
    ).json()
    np.testing.assert_allclose(
        result["points"],
        np.column_stack([np.linspace(-0.2, 0.2, 41), np.zeros((41, 2))]),
        atol=1e-12,
    )

    def circle(p):
        return np.array([-p[1], p[0], 0])

    end = trace(circle, [1.0, 0, 0], 0.01, 100)["points"][-1]
    np.testing.assert_allclose(end, [np.cos(1), np.sin(1), 0], rtol=1e-9)


def test_geometry_api():
    query = {"probe": [1.2, 0, 0], "coils": [coil]}
    r = request("POST", "field", json=query)
    assert r.status_code == 200
    assert r.json()["magnitude_T"] > 0
    for invalid in [
        coil | {"shape": None},
        coil | {"shape": coil["shape"] | {"major": 0.5, "minor": 1}},
    ]:
        assert (
            request("POST", "field", json=query | {"coils": [invalid]}).status_code
            == 422
        )
    assert (
        request(
            "POST", "trace", json=query | {"coils": [], "step": 0.01, "steps": 10}
        ).status_code
        == 422
    )
    assert (
        request("POST", "field", json=query | {"coils": [coil] * 6}).status_code == 422
    )
