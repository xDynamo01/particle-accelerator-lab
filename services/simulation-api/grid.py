"""Offline portable map/reduce over validated inputs. Higher scores rank first."""

from typing import Literal

import alternating
import concept
import coupled
import energy
import ensemble
import extensions
import machines
import numpy as np
import pic
import plasma
import transverse
import volumes
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

router = APIRouter(prefix="/api/v1/grid")
models: dict[str, type[BaseModel]] = {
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
    "energy": energy.Energy,
    "ensemble": ensemble.Ensemble,
    "plasma": plasma.Plasma,
    "pic": pic.PIC,
    "concept": concept.Concept,
    "network": coupled.Network,
}
solvers = {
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
    "energy": energy.simulate,
    "ensemble": ensemble.simulate,
    "plasma": plasma.simulate,
    "pic": pic.simulate,
    "concept": concept.simulate,
    "network": coupled.simulate,
}
axes = {
    "composite": ["power", "film", "kb", "kc", "contact"],
    "relay": ["amplitude", "coercivity"],
    "pair": ["ratio", "electron", "ion"],
    "transient": ["duration", "scale"],
    "mesh": ["frequency", "span"],
    "motor": ["voltage", "load", "knee", "resistance", "memory", "threshold"],
    "box": ["power", "duration", "conductivity"],
    "empic": ["ratio", "density", "step", "spread"],
    "ac": ["frequency", "resistance", "permeability", "capacitance"],
    "em": ["ratio", "density", "step"],
    "energy": ["power", "conductance", "efficiency", "mass"],
    "ensemble": ["speed", "electric", "magnetic", "spread"],
    "plasma": ["alpha", "density", "temperature"],
    "pic": ["amplitude", "length", "density"],
    "concept": ["current", "heat", "resistance", "efficiency"],
    "network": ["voltage", "ambient", "duration"],
}


class Plan(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    mode: Literal[
        "composite",
        "relay",
        "transient",
        "pair",
        "mesh",
        "motor",
        "box",
        "empic",
        "ac",
        "em",
        "energy",
        "ensemble",
        "plasma",
        "pic",
        "concept",
        "network",
    ]
    axis: str
    start: float
    stop: float
    points: int = Field(ge=2, le=24)
    budget: int = Field(ge=2, le=24)
    parts: int = Field(ge=1, le=8)
    part: int = Field(ge=1, le=8)
    base: dict

    @model_validator(mode="after")
    def verify(self):
        if (
            self.axis not in axes[self.mode]
            or self.start >= self.stop
            or self.points > self.budget
            or self.part > self.parts
            or self.parts > self.points
        ):
            raise ValueError(
                "Revise intervalo crescente, parâmetro, partições e orçamento."
            )
        for i in range(self.points):
            self.trial(i)
        return self

    def trial(self, i):
        return models[self.mode].model_validate(
            self.base
            | {self.axis: float(np.linspace(self.start, self.stop, self.points)[i])}
        )


def evaluate(mode, d):
    r = solvers[mode](d)
    if mode == "composite":
        return -r["peak"], r["error"], True
    if mode == "relay":
        return (
            -r["loss"],
            abs(r["samples"][-1][2] - r["samples"][0][2]),
            r["samples"][-1][2] == r["samples"][0][2],
        )
    if mode == "pair":
        return -r["drift"], abs(r["samples"][-1][5]), r["drift"] <= 0.02
    if mode == "transient":
        return r["samples"][-1][1], r["error"], True
    if mode == "energy":
        return (
            -r["peak_temperature"],
            r["max_residual"],
            not r["over_power"] and r["crossing"] is None,
        )
    if mode == "ensemble":
        return (
            r["samples"][-1][1],
            max(s["max_work_error_J"] for s in r["species"]),
            True,
        )
    if mode == "plasma":
        return -r["fit_error"], r["wave_error"], r["wave_error"] <= 0.012
    if mode == "ac":
        return r["factor"], r["error"], True
    if mode == "mesh":
        return -r["loss"], r["error"], True
    if mode == "motor":
        return r["efficiency"], r["error"], True
    if mode == "box":
        return -r["peak"], r["error"], True
    if mode in ("pic", "em", "empic"):
        return -abs(1 - r["omega"] / r["reference"]), r["drift"], r["drift"] <= 0.02
    if mode == "network":
        return -max(max(row[1:-2]) for row in r["samples"]), r["residual_J"], True
    return r["low"], r["high"] - r["net"], not r["weak"] and not r["over"]


def rank(rows: list) -> list:
    for row in rows:
        row[5] = 0
    for k, row in enumerate(
        sorted((r for r in rows if r[4]), key=lambda r: (-r[2], r[0])), 1
    ):
        row[5] = k
    return sorted(rows, key=lambda r: r[0])


def simulate(d: Plan, snapshot=None) -> dict:
    rows = snapshot.load() if snapshot else []
    trials = list(range(d.part - 1, d.points, d.parts))
    for i in trials[len(rows) :]:
        job = d.trial(i)
        score, error, ok = evaluate(d.mode, job)
        rows.append(
            [i + 1, getattr(job, d.axis), float(score), float(error), int(ok), 0]
        )
        if snapshot:
            snapshot.save(rows)
    return {
        "model": "multi-grid/1",
        "columns": ["index", d.axis, "score", "diagnostic", "eligible", "rank"],
        "samples": rank(rows),
    }


class Fragment(BaseModel):
    inputs: Plan
    samples: list[list[float]] = Field(min_length=1, max_length=24)


@router.post("/merge")
def merge(fragments: list[Fragment]) -> list:
    if not fragments or len(fragments) != fragments[0].inputs.parts:
        raise HTTPException(422, "Selecione todas as partes.")
    d = fragments[0].inputs
    rows = []
    seen = set()
    for f in fragments:
        p = f.inputs
        ids = list(range(p.part, p.points + 1, p.parts))
        if (
            p.model_dump(exclude={"part"}) != d.model_dump(exclude={"part"})
            or p.part in seen
            or len(ids) != len(f.samples)
        ):
            raise HTTPException(422, "Planos incompatíveis ou partes duplicadas.")
        for i, row in zip(ids, f.samples, strict=True):
            if (
                len(row) != 6
                or not np.isfinite(row).all()
                or row[0] != i
                or row[1] != getattr(p.trial(i - 1), p.axis)
                or row[4] not in (0, 1)
            ):
                raise HTTPException(422, "Amostra fora da grade.")
            rows.append(row)
        seen.add(p.part)
    return rank(rows)


@router.post("/check")
def check(plan: Plan) -> Plan:
    return plan
