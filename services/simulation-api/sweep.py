"""Exhaustive bounded search over one or two closed windings and signed current."""

from typing import Literal

import numpy as np
from concept import BaseCase, Concept, curves, ledger, notice
from pydantic import Field, model_validator


class Batch(BaseCase):
    start: float = Field(default=0, ge=-1e6, le=1e6)
    stop: float = Field(default=2000, ge=-1e6, le=1e6)
    steps: int = Field(default=11, ge=2, le=200)
    budget: int = Field(default=50, ge=2, le=400)
    objective: Literal["Saldo inferior", "Campo mínimo"] = "Saldo inferior"

    @model_validator(mode="after")
    def check_grid(self):
        if self.steps * 2 > self.budget:
            raise ValueError(
                "Orçamento insuficiente. Reserve duas avaliações por ponto."
            )
        if self.start >= self.stop:
            raise ValueError("Corrente final deve exceder a inicial.")
        return self


def optimize(d: Batch) -> dict:
    base = Concept(**d.model_dump(include=set(BaseCase.model_fields)), current=1.0)
    _, fields = curves(base)
    minimum = fields[1].min(axis=1)
    delta = np.abs(fields[1] - fields[0]).max(axis=1)
    rows = []
    for current in np.linspace(d.start, d.stop, d.steps):
        for n in (1, 2):
            job = base.model_copy(update={"count": n, "current": float(current)})
            r = ledger(job, float(minimum[n - 1] * abs(current)))
            rows.append(
                [
                    float(current),
                    n,
                    r["minimum"],
                    r["load"],
                    r["net"],
                    r["low"],
                    r["high"],
                    float(delta[n - 1] * abs(current)),
                    int(r["weak"]),
                    int(r["over"]),
                    0,
                ]
            )
    target = 5 if d.objective == "Saldo inferior" else 2
    valid = sorted(
        [row for row in rows if not any(row[8:10])],
        key=lambda row: (-row[target], row[3], row[0], row[1]),
    )
    for rank, row in enumerate(valid, 1):
        row[-1] = rank
    return {
        "model": "ark-grid/1",
        "columns": [
            "current_A",
            "windings",
            "min_T",
            "load_W",
            "net_W",
            "low_W",
            "high_W",
            "delta_T",
            "weak",
            "over",
            "rank",
        ],
        "samples": rows,
        "feasible": len(valid),
    }


def summary(r: dict) -> list[str]:
    d = r["inputs"]
    return [
        "## Busca em grade",
        notice,
        "",
        f"Objetivo máximo de {d['objective']} · {r['feasible']} admissíveis em {len(r['samples'])} avaliações de {d['budget']} permitidas.",
        f"Restrições de campo ≥ {d['min_field']} T e consumo ≤ {d['max_load']} W. Posição 0 indica exclusão. ΔB compara 32 e 64 segmentos por volta.",
        "",
        "| Posição | I (A) | Hélices | B mín (T) | Consumo (W) | Saldo (W) | Inferior (W) | Superior (W) | ΔB (T) | B baixo | Excesso |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
        *[
            "| " + " | ".join(f"{x:.8g}" for x in [row[-1], *row[:-1]]) + " |"
            for row in sorted(r["samples"], key=lambda row: row[-1] or 401)
        ],
    ]
