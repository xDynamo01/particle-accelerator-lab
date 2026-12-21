import pytest
from fastapi import HTTPException
from grid import Fragment, Plan, merge, simulate


def test_grid():
    p = Plan(
        mode="concept",
        base={"heat": 1e5},
        axis="current",
        start=100,
        stop=1200,
        points=5,
        budget=6,
        part=1,
        parts=1,
    )
    parts = []
    for i in (2, 1):
        plan = Plan(**(p.model_dump() | {"part": i, "parts": 2}))
        parts.append(Fragment(inputs=plan, samples=simulate(plan)["samples"]))
    assert merge(parts) == simulate(p)["samples"]
    with pytest.raises(HTTPException):
        merge([parts[0], parts[0]])
    with pytest.raises(ValueError):
        Plan(**(p.model_dump() | {"budget": 4}))
