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

import alternating
import archive
import coupled
import extensions
import grid
import journal
import machines
import pic
import psutil
import science
import stopping
import studies
import transverse
import volumes
from fastapi import APIRouter, HTTPException
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ValidationError


class Refinement(BaseModel):
    key: str


router = APIRouter(prefix="/api/v1/jobs")
pool = ThreadPoolExecutor(max_workers=1)
lock = Lock()
jobs: dict[str, dict] = {}
active = {"queued", "running", "saving"}
models: dict[str, type[BaseModel]] = {
    "refine": Refinement,
    "csda": stopping.Table,
    "composite": extensions.Composite,
    "relay": extensions.Relay,
    "transient": extensions.Transient,
    "pair": extensions.Pair,
    "mesh": machines.Mesh,
    "motor": machines.Motor,
    "box": volumes.Box,
    "empic": volumes.Pulse,
    "ac": alternating.Circuit,
    "em": transverse.Wave,
    "network": coupled.Network,
    "pic": pic.PIC,
    "grid": grid.Plan,
    "ensemble": studies.ensemble.Ensemble,
    "plasma": studies.plasma.Plasma,
    "energy": studies.energy.Energy,
    "concept": studies.concept.Concept,
    "sweep": studies.sweep.Batch,
}
solvers = {
    "csda": stopping.simulate,
    "composite": extensions.composite,
    "relay": extensions.relay,
    "transient": extensions.transient,
    "pair": extensions.pair,
    "mesh": machines.circuit,
    "motor": machines.motor,
    "box": volumes.heat,
    "empic": volumes.em_pic,
    "ac": alternating.simulate,
    "em": transverse.simulate,
    "network": coupled.simulate,
    "pic": pic.simulate,
    "ensemble": studies.ensemble.simulate,
    "plasma": studies.plasma.simulate,
    "energy": studies.energy.simulate,
    "concept": studies.concept.simulate,
    "sweep": studies.sweep.optimize,
}


def compute(mode, data, path, snapshot):
    try:
        start = time.perf_counter()
        if mode == "run":
            result = science.solve(
                **data.model_dump(exclude={"coils", "experiment"}),
                windings=data.windings(),
                checkpoint=snapshot,
            )
        elif mode in ("plasma", "pic", "ensemble", "empic"):
            result = solvers[mode](data, snapshot)
        elif mode == "grid":
            result = grid.simulate(data, snapshot)
        elif mode == "refine":
            result = archive.refine(data, snapshot)
        else:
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
    snapshot = journal.Snapshot(job["id"])
    start = time.monotonic()
    try:
        journal.write(job)
        payload = archive.read(data.key) if job["mode"] == "refine" else data
        with TemporaryDirectory() as folder:
            path = Path(folder) / "result.json"
            proc = mp.get_context("spawn").Process(
                target=compute, args=(job["mode"], payload, path, snapshot), daemon=True
            )
            proc.start()
            try:
                deadline = time.monotonic() + 300
                while proc.is_alive():
                    with lock:
                        if job["state"] in ("cancelled", "paused"):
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
                if job["state"] in ("cancelled", "paused"):
                    return
                if "error" in output:
                    job.update(state="failed", error=output["error"])
                    return
                job["state"] = "saving"
            mode = job["mode"]
            identifier = job["id"]
            output_data = output["result"]
            if mode == "run":
                inputs = data.model_dump(exclude={"experiment"})
                if "method" not in data.model_fields_set:
                    inputs.pop("method")
                archive.save(inputs, data.experiment, output_data, "1.5.2", identifier)
            elif mode == "refine":
                archive.convergence(data.key, output_data)
                identifier = data.key
            else:
                studies.save(mode, data, output_data, identifier)
            with lock:
                job.update(
                    state="done", result=identifier, solver_s=output_data["runtime_s"]
                )
    except Exception:
        logging.getLogger(__name__).exception("Job %s", job["id"])
        with lock:
            if job["state"] in active:
                job.update(
                    state="failed",
                    error="Falha ao calcular ou arquivar. Consulte o registro local.",
                )

    finally:
        with lock:
            job["elapsed_s"] = round(time.monotonic() - start, 3)
            journal.write(job)
            if job["state"] != "paused":
                snapshot.clear()


def restore():
    with lock:
        for job, raw in journal.records():
            key = job["id"]
            jobs[key] = job
            if not raw:
                continue
            try:
                if job["mode"] == "run":
                    archive.read(key)
                elif job["mode"] == "refine":
                    raise KeyError(key)
                else:
                    studies.image_for(key)
            except (HTTPException, KeyError):
                data = models[job["mode"]].model_validate_json(raw)
                job.update(state="queued", resumed=True)
                pool.submit(run, job, data)
            else:
                job.update(state="done", result=key)
                journal.write(job)
                journal.Snapshot(key).clear()


@router.get("")
def monitor() -> dict:
    with lock:
        return {
            "rss_mb": round(psutil.Process().memory_info().rss / 1048576, 1),
            "jobs": [j.copy() for j in reversed(list(jobs.values()))],
        }


@router.post("/{mode}", status_code=202)
def submit(mode: str, body: dict) -> dict:
    if mode not in models:
        raise HTTPException(404, "Estudo desconhecido.")
    try:
        data = models[mode].model_validate(body)
    except ValidationError as exc:
        raise RequestValidationError(exc.errors(include_context=False)) from exc
    if mode == "run" and not body.get("experiment"):
        raise HTTPException(422, "Forneça uma montagem para o histórico.")
    if mode == "refine":
        try:
            archive.read(body["key"])
        except KeyError as exc:
            raise HTTPException(404, "Execução desconhecida.") from exc
    with lock:
        if sum(j["state"] in active for j in jobs.values()) >= 8:
            raise HTTPException(429, "Fila cheia. Tente novamente após uma conclusão.")
        if len(jobs) >= 100:
            del jobs[next(k for k, v in jobs.items() if v["state"] not in active)]
        key = uuid4().hex
        jobs[key] = job = {"id": key, "mode": mode, "state": "queued", "peak_mb": 0}
        journal.write(job, data)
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
            journal.write(job)
        return job.copy()


def stop():
    with lock:
        for job in jobs.values():
            if job["state"] in ("queued", "running"):
                job["state"] = "paused"
                journal.write(job)
