import numpy as np
import pytest
from journal import Snapshot
from volumes import Box, Pulse, em_pic, heat


def test_box_mode():
    errors = []
    for n in (8, 16, 24):
        d = Box(cells=n)
        exact = d.initial * np.exp(
            -(np.pi**2)
            * d.conductivity
            * d.duration
            / d.volumetric
            * sum(x**-2 for x in [d.length, d.width, d.height])
        )
        r = heat(d)
        errors.append(abs(r["samples"][-1][1] - d.ambient - exact))
        assert r["error"] < 1e-7
        assert np.all(np.asarray(r["thermal"])[:, 0] == d.ambient)
    assert errors[0] > 3.8 * errors[1] > errors[2]
    assert errors[2] < 0.02
    assert heat(Box(initial=0, power=40))["error"] < 1e-7


@pytest.mark.parametrize("axis", ["X", "XYZ"])
def test_em_wave(axis):
    errors = []
    for n in (8, 12, 16):
        r = em_pic(Pulse(cells=n, wave=axis))
        errors.append(abs(1 - r["omega"] / np.sqrt(2)))
        assert r["error"] < 1e-10
        assert r["drift"] < 0.002
    assert errors[0] > errors[1] > errors[2]
    assert errors[2] < 0.03


def test_restart(study_db):
    s = Snapshot("e" * 32)
    d = Pulse(cells=8)
    r = em_pic(d, s)
    assert s.load() and em_pic(d, s) == r
    with pytest.raises(ValueError):
        em_pic(Pulse(cells=16, ratio=2, step=0.075))
