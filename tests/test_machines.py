import numpy as np
import pytest
from machines import Mesh, Motor, circuit, motor


def test_bridge():
    r = circuit(
        Mesh(netlist="V1 1 0 12\nR1 1 2 4\nR2 2 0 8\nR3 1 3 2\nR4 3 0 4\nR5 2 3 6")
    )
    assert r["samples"][40][1] == pytest.approx(8)
    assert r["branches"][-1][2] < 1e-12
    assert r["loss"] == pytest.approx(36)
    with pytest.raises(ValueError):
        circuit(Mesh(netlist="V1 1 0 2\nV2 1 0 3\nR1 2 0 2"))
    r = circuit(Mesh(netlist="I1 0 2 2 90\nL1 2 0 .01"))
    assert r["samples"][40][1] == pytest.approx(2 * np.pi)
    assert r["balance"] < 1e-10


def test_motor():
    d = Motor(duration=10)
    r = motor(d)
    ref = (
        d.constant * d.voltage / (d.constant**2 + d.resistance * (d.friction + d.load))
    )
    assert r["samples"][-1][2] == pytest.approx(ref)
    assert r["error"] < 1e-5 and 0 < r["efficiency"] < 1
    assert motor(Motor(voltage=0))["output"] == 0
