import extensions as ex
import machines
import numpy as np
import projects
import pytest
import studies
import volumes
from scipy.constants import c, m_e


def serialize(array):
    return " ".join(map(str, np.ravel(array)))


def test_contact_c():
    data = ex.Composite(
        mask="AC......",
        contact=0.003,
        film=0,
        initial="310 300 300 300 300 300 300 300",
        power=0,
        duration=5,
    )
    a, b = np.array(ex.composite(data)["thermal"][-1])[:, 0, 0]
    g = data.pitch**2 / (
        data.contact + data.pitch / (2 * data.ka) + data.pitch / (2 * data.kc)
    )
    rate = g / data.pitch**3 * (1 / data.ca + 1 / data.cc)
    assert a - b == pytest.approx(10 / (1 + rate * data.duration / 80) ** 80)
    assert data.ca * (a - 310) == pytest.approx(data.cc * (300 - b))


def test_large_composite(study_db):
    data = ex.Composite(mask="AAAABBBBCCCC...." * 256)
    first = ex.composite(data)
    assert len(first["thermal"][-1]) == 16
    inputs = ex.Composite(
        **(data.model_dump() | {"initial": serialize(first["thermal"][-1])})
    )
    result = ex.composite(inputs)
    np.testing.assert_allclose(first["thermal"][-1], result["thermal"][0])
    record = studies.save("composite", inputs, result)
    entries = projects.decode(studies.image_for(record["id"]))
    projects.Project.model_validate({"name": "16", "entries": entries})
    assert entries[1]["payload"] == inputs.model_dump()


@pytest.mark.parametrize("n", [8, 24])
def test_block_branch(study_db, n):
    original = volumes.heat(volumes.Box(power=3, cells=n))
    d = volumes.Box(frame=serialize(original["thermal"][10]), power=3, cells=n)
    result = volumes.heat(d)
    np.testing.assert_allclose(
        original["thermal"][20], result["thermal"][10], rtol=1e-12
    )
    record = studies.save("box", d, result)
    entries = projects.decode(studies.image_for(record["id"]))
    assert entries[1]["payload"] == d.model_dump()
    project = projects.Project.model_validate({"name": "Block", "entries": entries})
    assert len(project.model_dump_json().encode()) < 16000000


def test_motor_memory():
    a = machines.motor(machines.Motor(memory=0.02))
    rows = np.array(a["samples"])
    assert a["error"] < 1e-6 and rows[-1, 11] > 0
    assert np.min(np.diff(rows[:, 11])) > -1e-9
    state = serialize(rows[250, [1, 2, 10]])
    resumed = machines.motor(machines.Motor(memory=0.02, start=state))
    np.testing.assert_allclose(resumed["samples"][250][1:5], rows[-1, 1:5], rtol=1e-7)
    assert resumed["error"] < 1e-6
    assert 0 < resumed["efficiency"] < 1
    assert (
        machines.motor(machines.Motor(memory=0.02, threshold=20))["samples"][-1][11]
        == 0
    )


def test_diode_branch():
    r = ex.transient(ex.Transient())
    branch = ex.transient(ex.Transient(state=serialize(r["samples"][119][4:])))
    np.testing.assert_allclose(
        np.array(r["samples"])[120:, 1:],
        np.array(branch["samples"])[:120, 1:],
        atol=1e-10,
    )


def test_pair_offset():
    a = ex.pair(ex.Pair(steps=50))
    b = ex.pair(ex.Pair(steps=30, offset=20))
    np.testing.assert_array_equal(
        np.array(a["samples"])[20:, 1:], np.array(b["samples"])[:, 1:]
    )


def test_em_beams():
    d = volumes.Pulse(cells=8, step=0.07, spread=0.001)
    a = volumes.em_pic(d)
    assert a["streams"] == 6
    expected = 0.5 * d.density * m_e * c * c * (3 * d.spread**2 + 0.5 * d.amplitude**2)
    assert a["samples"][0][3] == pytest.approx(expected, rel=1e-12)
    assert a["drift"] < 1e-4 and a["error"] < 1e-10
    assert abs(a["omega"] / a["reference"] - 1) < 0.05
    b = volumes.em_pic(d.model_copy(update={"offset": 30}))
    np.testing.assert_array_equal(
        np.array(a["samples"])[30:, 1:], np.array(b["samples"])[:-30, 1:]
    )


def test_invalid_frames():
    with pytest.raises(ValueError):
        volumes.heat(volumes.Box(frame="1 2"))
    with pytest.raises(ValueError):
        machines.motor(machines.Motor(start="nan 0 1"))
    with pytest.raises(ValueError):
        ex.transient(ex.Transient(state="1"))
