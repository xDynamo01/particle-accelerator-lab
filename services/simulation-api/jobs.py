"""Single bounded FIFO. Only the parent can commit completed results."""

import json
import logging
import multiprocessing as mp
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock
from uuid import uuid4

import psutil
import studies
from fastapi import APIRouter, HTTPException
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ValidationError

router = APIRouter(prefix="/api/v1/jobs")
pool = ThreadPoolExecutor(max_workers=1)
lock = Lock()
jobs: dict[str, dict] = {}
active = {"queued", "running", "saving"}
models: dict[str, type[BaseModel]] = {
    "ensemble": studies.ensemble.Ensemble,
    "plasma": studies.plasma.Plasma,
    "energy": studies.energy.Energy,
    "concept": studies.concept.Concept,
    "sweep": studies.sweep.Batch,
}
solvers = {
    "ensemble": studies.ensemble.simulate,
    "plasma": studies.plasma.simulate,
    "energy": studies.energy.simulate,
    "concept": studies.concept.simulate,
    "sweep": studies.sweep.optimize,
}


def compute(mode, data, path):
    try:
        start = time.perf_counter()
        result = solvers[mode](data)
        result["runtime_s"] = time.perf_counter() - start
        output = {"result": result}
    except ValueError as exc:
        output = {"error": str(exc)}
    path.write_text(json.dumps(output, allow_nan=False), encoding="utf8")


def run(job, data):
    with lock:
        if job["state"] != "queued":
            return
        job["state"] = "running"
    try:
        with TemporaryDirectory() as folder:
            path = Path(folder) / "result.json"
            proc = mp.get_context("spawn").Process(
                target=compute, args=(job["mode"], data, path), daemon=True
            )
            proc.start()
            try:
                deadline = time.monotonic() + 300
                while proc.is_alive():
                    with lock:
                        if job["state"] == "cancelled":
                            return
                        if time.monotonic() > deadline:
                            raise TimeoutError
                        try:
                            rss = psutil.Process(proc.pid).memory_info().rss
                            job["peak_mb"] = max(
                                job["peak_mb"], round(rss / 1048576, 1)
                            )
                        except psutil.Error:
                            pass
                    proc.join(0.1)
                if proc.exitcode:
                    raise RuntimeError("Worker failed")
            finally:
                if proc.is_alive():
                    proc.terminate()
                proc.join()
                proc.close()
            output = json.loads(path.read_text(encoding="utf8"))
            with lock:
                if job["state"] == "cancelled":
                    return
                if "error" in output:
                    job.update(state="failed", error=output["error"])
                    return
                job["state"] = "saving"
            result = studies.save(job["mode"], data, output["result"])
            with lock:
                job.update(state="done", result=result["id"])
    except Exception:
        logging.getLogger(__name__).exception("Job %s", job["id"])
        with lock:
            if job["state"] in active:
                job.update(
                    state="failed",
                    error="Falha ao calcular ou arquivar. Consulte o registro local.",
                )


@router.post("/{mode}", status_code=202)
def submit(mode: str, body: dict) -> dict:
    if mode not in models:
        raise HTTPException(404, "Estudo desconhecido.")
    try:
        data = models[mode].model_validate(body)
    except ValidationError as exc:
        raise RequestValidationError(exc.errors(include_context=False)) from exc
    with lock:
        if sum(j["state"] in active for j in jobs.values()) >= 8:
            raise HTTPException(429, "Fila cheia. Tente novamente após uma conclusão.")
        if len(jobs) >= 100:
            del jobs[next(k for k, v in jobs.items() if v["state"] not in active)]
        key = uuid4().hex
        jobs[key] = job = {"id": key, "mode": mode, "state": "queued", "peak_mb": 0}
        pool.submit(run, job, data)
        return job.copy()


@router.get("/{key}")
def status(key: str) -> dict:
    with lock:
        if key not in jobs:
            raise HTTPException(404, "Tarefa expirada ou servidor reiniciado.")
        return jobs[key].copy()


@router.delete("/{key}")
def cancel(key: str) -> dict:
    with lock:
        if key not in jobs:
            raise HTTPException(404, "Tarefa inexistente.")
        job = jobs[key]
        if job["state"] in ("queued", "running"):
            job["state"] = "cancelled"
        return job.copy()


def stop():
    with lock:
        for job in jobs.values():
            if job["state"] in ("queued", "running"):
                job["state"] = "cancelled"
