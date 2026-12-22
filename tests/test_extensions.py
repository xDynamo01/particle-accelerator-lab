import extensions as ex
import numpy as np
import pytest
import studies
from grid import Plan, simulate
from shared import participate


def test_branch_from_hdf5(study_db):
    d = ex.Composite(mask="AB.A....", film=1)
    record = studies.save("composite", d, ex.composite(d))
    saved = studies.decode(studies.image_for(record["id"]))
    initial = np.array(saved["thermal"][10])
    branch = ex.composite(
        ex.Composite(
            **(saved["inputs"] | {"initial": " ".join(map(str, initial.ravel()))})
        )
    )
    np.testing.assert_allclose(branch["thermal"][10], saved["thermal"][20], rtol=1e-12)
    assert branch["samples"][0][2:] == [0.0, 0.0, 0.0]


def test_contact():
    d = ex.Composite(
        mask="AB......",
        film=0,
        initial="310 300 300 300 300 300 300 300",
        power=0,
        duration=5,
    )
    a, b = np.array(ex.composite(d)["thermal"][-1])[:, 0, 0]
    g = 2 * d.pitch / (1 / d.ka + 1 / d.kb)
    ratio = 1 + g * d.duration / 80 * (1 / d.ca + 1 / d.cb) / d.pitch**3
    assert a - b == pytest.approx(10 * ratio**-80)
    assert d.ca * (a - 310) == pytest.approx(d.cb * (300 - b))


@pytest.mark.parametrize("mask", ["........", "ABABABABABAB", "AC......", "BBBBBBBB"])
def test_invalid_mesh(mask):
    with pytest.raises(ValueError):
        ex.composite(ex.Composite(mask=mask))


def test_bad_frame():
    with pytest.raises(ValueError):
        ex.composite(ex.Composite(initial="nan " * 216))


def test_minor():
    zero = ex.relay(ex.Relay(amplitude=10))
    partial = ex.relay(ex.Relay(amplitude=60))
    full = ex.relay(ex.Relay())
    assert zero["loss"] == 0 < partial["loss"] < full["loss"]
    assert np.all(np.diff(np.array(partial["samples"])[:, 4]) >= 0)


@pytest.mark.parametrize(
    "net", ["V1 1 0 1\nL1 1 2 1", "V1 2 0 1 45", "I1 0 2 1", "V1 2 0 10\nD1 2 0 1e-9"]
)
def test_bad_dc(net):
    with pytest.raises(ValueError):
        ex.transient(ex.Transient(netlist=net))


def test_rc_convergence():
    def err(steps):
        r = ex.transient(
            ex.Transient(
                netlist="V1 1 0 1\nR1 1 2 1000\nC1 2 0 1e-6",
                steps=steps,
                duration=0.001,
            )
        )
        return 1 - np.exp(-1) - r["samples"][-1][1]

    assert 1.9 < err(100) / err(200) < 2


def test_screened_equilibrium():
    result = ex.pair(ex.Pair(electron=0.05, ion=0.05, amplitude=0, cells=31))
    assert result["drift"] < 1e-12
    assert max(abs(r[1]) for r in result["samples"]) < 1e-12


def test_group_results(tmp_path):
    plan = Plan(
        mode="relay",
        axis="amplitude",
        start=40.0,
        stop=80.0,
        points=2,
        budget=2,
        part=1,
        parts=1,
        base={},
    )
    path = tmp_path / "plan.json"
    path.write_text(plan.model_dump_json())

    def compute(p):
        return simulate(p)["samples"]

    pw = "synthetic test key"
    final = participate(path, compute, pw)
    assert participate(path, compute, pw) == final
    assert pw not in final.read_text()
    with pytest.raises(ValueError, match="Senha"):
        participate(path, compute, "another test key")
    for target in [final, final.parent / "parte-1.json"]:
        body = target.read_text()
        target.write_text(body.replace('"budget": 2', '"budget": 3'))
        with pytest.raises(ValueError, match="alterado"):
            participate(path, compute, pw)
        target.write_text(body)
    assert participate(path, compute) != final
