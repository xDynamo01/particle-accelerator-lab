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
