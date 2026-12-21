import numpy as np
import pytest
from alternating import Circuit, simulate


def test_resonance():
    d = Circuit(frequency=1 / (2 * np.pi * np.sqrt(0.01 * 0.001)))
    r = simulate(d)
    assert r["amps"] == pytest.approx(1)
    assert r["phase_deg"] == pytest.approx(0, abs=1e-10)
    assert r["power"] == pytest.approx(np.mean(np.array(r["ac"])[:-1, 3]))
    assert r["error"] < 1e-8
    assert simulate(Circuit(permeability=5))["reactive"] > 0
    assert simulate(Circuit(inductance=0))["reactive"] < 0


def test_steady_temperature():
    d = Circuit(duration=2000)
    r = simulate(d)
    x = np.linspace(0, d.length, d.cells + 1)
    ref = d.ambient + r["power"] * x * (d.length - x) / (
        2 * d.conductivity * d.area * d.length
    )
    np.testing.assert_allclose(r["samples"][-1][5:], ref, rtol=1e-9)
    assert simulate(Circuit(rms=0))["peak"] == 300
    with pytest.raises(ValueError):
        simulate(Circuit(duration=0.01))


def test_hdf5_ac(study_db):
    import projects
    import studies

    d = Circuit()
    r = studies.save("ac", d, simulate(d))
    a, b = projects.decode(studies.image_for(r["id"]))
    assert a["payload"]["volumes"]["ac"] == r["ac"]
    assert b["payload"] == d.model_dump()
