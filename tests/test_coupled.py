import pytest
from coupled import Network, Node, capacity, simulate
from ensemble import simulate as particles
from ensembles import example


def test_heat():
    for key, cp in [
        ("Cobre", 385),
        ("Alumínio", 899),
        ("Ferro", 450),
        ("Tungstênio", 132),
        ("Níquel", 444),
    ]:
        assert capacity(key, 300)["cp_J_kgK"] == pytest.approx(cp, rel=0.02)
        with pytest.raises(ValueError):
            capacity(key, 2000)


def test_network():
    a = Node(
        id="a",
        label="A",
        conductance=0,
        cooling=0,
        resistance=2,
        heat=0,
        capacity=100,
        temperature=300,
        mass=0,
    )
    b = a.model_copy(
        update={"id": "b", "link": "a", "conductance": 10, "resistance": 0}
    )
    r = simulate(Network(nodes=[a, b], ambient=300, voltage=10, duration=10))
    assert r["total_W"] == 50 and r["residual_J"] < 1e-7
    assert r["samples"][-1][1] + r["samples"][-1][2] == pytest.approx(605)
    assert r["samples"][-1][1] > r["samples"][-1][2] > 300


def test_scatter():
    p = example(count=100, steps=50, speed=1000, spread=0.0, electric=0.0, magnetic=0.0)
    assert particles(p)["divergence_rad"][-1] == 0
    r = particles(p.model_copy(update={"scattering": 0.05 / p.dt}))
    assert r["divergence_rad"][-1] > 0
    assert r["samples"][0][3] == pytest.approx(r["samples"][-1][3], rel=1e-12, abs=0)
