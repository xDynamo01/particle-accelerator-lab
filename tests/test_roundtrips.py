import grid
import jobs
import pytest
import studies
from projects import Project, decode


@pytest.mark.parametrize(
    ("mode", "params"),
    [
        ("composite", {}),
        ("relay", {}),
        ("transient", {}),
        ("pair", {}),
        ("mesh", {}),
        ("motor", {}),
        ("box", {"cells": 24}),
        ("empic", {"cells": 8}),
        (
            "csda",
            {
                "particle": "Teste",
                "material": "Teste",
                "source": "Unidade",
                "values": "1 2\n2 3",
                "upper": 2.0,
                "lower": 1.0,
            },
        ),
    ],
)
def test_portable(mode, params, study_db):
    d = jobs.models[mode].model_validate(params)
    record = studies.save(mode, d, jobs.solvers[mode](d))
    entries = decode(studies.image_for(record["id"]))
    project = Project.model_validate({"name": "Importado", "entries": entries})
    assert len(project.model_dump_json().encode()) < 16000000
    original, inputs = project.entries
    assert inputs.payload == d.model_dump()
    assert original.payload["samples"] == record["samples"]
    assert original.payload["metadata"]["model"] == record["model"]
    for key, value in original.payload["volumes"].items():
        assert value == record[key]
    for fmt in ("md", "csv", "h5"):
        assert studies.export(record["id"], fmt).body


@pytest.mark.parametrize(
    ("mode", "axis", "lo", "hi", "base"),
    [
        ("composite", "power", 1.0, 2.0, {}),
        ("relay", "amplitude", 10.0, 20.0, {}),
        ("pair", "ratio", 5.0, 10.0, {}),
        ("transient", "scale", 0.025, 0.03, {}),
        ("mesh", "frequency", 40.0, 80.0, {}),
        ("motor", "load", 0.002, 0.003, {}),
        ("box", "power", 0.0, 4.0, {}),
        ("empic", "ratio", 1.0, 1.2, {"cells": 8}),
    ],
)
def test_sweep(mode, axis, lo, hi, base):
    plan = grid.Plan(
        mode=mode,
        axis=axis,
        start=lo,
        stop=hi,
        points=2,
        budget=2,
        parts=1,
        part=1,
        base=base,
    )
    samples = grid.simulate(plan)["samples"]
    assert len(samples) == 2
    assert sorted(row[5] for row in samples) == [1, 2]
