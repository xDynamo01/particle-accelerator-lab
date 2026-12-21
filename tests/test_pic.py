import numpy as np
import pytest
from pic import PIC, poisson, simulate


def test_poisson():
    a = np.indices((12,) * 3).sum(axis=0) * np.pi / 6
    p, f = poisson(3 * np.cos(a))
    np.testing.assert_allclose(p, np.cos(a), atol=1e-12)
    for i in range(3):
        np.testing.assert_allclose(f[..., i], np.sin(a), atol=1e-12)


@pytest.mark.parametrize("wave", ["X", "XYZ"])
def test_pic_convergence(wave):
    errors = []
    for n in (8, 12, 16):
        r = simulate(PIC(cells=n, wave=wave))
        assert r["defect"] < 1e-12
        errors.append(abs(1 - r["omega"]))
    assert errors[2] < errors[1] < errors[0]
    assert errors[2] < (0.02 if wave == "X" else 0.055)
    assert r["drift"] < 0.02
