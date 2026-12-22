from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from grid import Fragment, Plan, simulate
from shared import participate


def test_workers(tmp_path):
    p = Plan(
        mode="ac",
        axis="frequency",
        start=40.0,
        stop=80.0,
        points=6,
        budget=6,
        parts=2,
        part=1,
        base={},
    )
    path = tmp_path / "plan.json"
    path.write_text(p.model_dump_json())
    sync = Barrier(2, timeout=10)
    seen = []

    def execute(plan):
        seen.append(plan.part)
        sync.wait()
        return simulate(plan)["samples"]

    with ThreadPoolExecutor(2) as pool:
        files = list(pool.map(lambda _: participate(path, execute), range(2)))
    assert sorted(seen) == [1, 2]
    final = participate(path, execute)
    assert final in files
    result = Fragment.model_validate_json(final.read_bytes())
    assert result.samples == simulate(result.inputs)["samples"]


def run_worker(path, sync, results, password):
    def compute(plan):
        results.put(plan.part)
        sync.wait(timeout=25)
        return simulate(plan)["samples"]

    participate(path, compute, password)


@pytest.mark.parametrize("password", ["", "synthetic test group"])
def test_processes(tmp_path, password):
    import multiprocessing

    ctx = multiprocessing.get_context("spawn")
    plan = Plan(
        mode="em",
        axis="ratio",
        start=0.3,
        stop=3.0,
        points=7,
        budget=8,
        parts=2,
        part=1,
        base={},
    )
    path = tmp_path / "shared.json"
    path.write_text(plan.model_dump_json())
    barrier = ctx.Barrier(2)
    results = ctx.Queue()
    workers = [
        ctx.Process(target=run_worker, args=(path, barrier, results, password))
        for _ in range(2)
    ]
    for proc in workers:
        proc.start()
    for proc in workers:
        proc.join(45)
        if proc.is_alive():
            proc.terminate()
            proc.join()
        assert proc.exitcode == 0
    assert sorted(results.get(timeout=3) for _ in workers) == [1, 2]
    out = next(tmp_path.glob("ARK-*/global.json"))
    assert (
        participate(path, lambda p: pytest.fail("unexpected recomputation"), password)
        == out
    )
    combined = Fragment.model_validate_json(out.read_bytes())
    assert combined.samples == simulate(combined.inputs)["samples"]
