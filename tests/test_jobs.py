import time

from test_api import request


def test_jobs(study_db):
    assert request("POST", "jobs/concept", json={"heat": -1}).status_code == 422

    def enqueue():
        return "jobs/" + request("POST", "jobs/concept", json={"heat": 10}).json()["id"]

    first = enqueue()
    second = enqueue()
    assert request("DELETE", second).json()["state"] == "cancelled"
    assert request("DELETE", first).json()["state"] == "cancelled"
    last = enqueue()
    for _ in range(200):
        status = request("GET", last).json()
        if status["state"] in ("failed", "done"):
            break
        time.sleep(0.1)
    assert status["state"] == "done" and status["peak_mb"] > 0
    assert len(request("GET", "studies?mode=concept").json()) == 1
    assert request("GET", "studies/" + status["result"]).json()["runtime_s"] > 0


def test_resume(study_db):
    from journal import Snapshot
    from science import solve
    from test_presets import inputs

    params = inputs(1)
    params.pop("coils")
    snap = Snapshot("a" * 32)
    result = solve(**params, checkpoint=snap)
    assert len(snap.load()) > 0
    assert solve(**params, checkpoint=snap)["samples"] == result["samples"]


def test_reboot(study_db):
    import jobs
    import journal
    from concept import Concept

    job = {"mode": "concept", "id": "b" * 32, "state": "paused", "peak_mb": 0}
    journal.write(job, Concept(heat=0))
    jobs.restore()
    for _ in range(150):
        status = jobs.status(job["id"])
        if status["state"] == "done":
            break
        time.sleep(0.1)
    assert status["state"] == "done" and status["resumed"]
