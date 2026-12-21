import pic
import plasma
import pytest
import transverse
from journal import Snapshot
from landau import settings


@pytest.mark.parametrize("q", [0.01, 1.0, 10.0])
def test_maxwell(q):
    errors = []
    for step in (0.1, 0.05, 0.025):
        r = transverse.simulate(transverse.Wave(step=step, ratio=q))
        errors.append(abs(r["omega"] / r["reference"] - 1))
        assert r["drift"] < 0.003
    assert errors[0] > errors[1] > errors[2]
    assert errors[-1] < 0.00004


@pytest.mark.parametrize("ions", ["Pósitrons", "Prótons"])
def test_mobile(ions):
    coarse = pic.simulate(pic.PIC(cells=12, wave="X", ions=ions))
    r = pic.simulate(pic.PIC(cells=16, wave="X", ions=ions))
    assert coarse["drift"] > 0.02 and r["drift"] < coarse["drift"]
    assert abs(r["omega"] - r["reference"]) < abs(coarse["omega"] - coarse["reference"])
    assert abs(r["omega"] / r["reference"] - 1) < 0.025
    assert r["defect"] < 1e-12 and r["drift"] < 0.02


@pytest.mark.parametrize(
    "solver,config",
    [
        (pic.simulate, pic.PIC(cells=8, ions="Pósitrons")),
        (plasma.simulate, settings(k=0.5)),
    ],
)
def test_resume(study_db, solver, config):
    snap = Snapshot("a" * 32)
    original = solver(config, snap)
    assert snap.load()
    assert solver(config, snap) == original
