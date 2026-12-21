"""Exhaustive bounded search over one or two closed windings and signed current."""

from typing import Literal

import numpy as np
from concept import BaseCase, Concept, curves, ledger, notice
from pydantic import Field, model_validator


class Batch(BaseCase):
    parameter: Literal["Corrente · A", "Calor · W"] = "Corrente · A"
    current: float = Field(default=1000, ge=-1e6, le=1e6)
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
        if self.parameter == "Calor · W" and self.start < 0:
            raise ValueError("Calor inicial deve ser não negativo.")
        if self.start >= self.stop:
            raise ValueError("Fim deve exceder o início.")
        return self


def optimize(d: Batch) -> dict:
    base = Concept(**d.model_dump(include=set(BaseCase.model_fields)), current=1.0)
    _, fields = curves(base)
    minimum = fields[1].min(axis=1)
    delta = np.abs(fields[1] - fields[0]).max(axis=1)
    rows = []
    thermal = d.parameter == "Calor · W"
    for value in np.linspace(d.start, d.stop, d.steps):
        current = d.current if thermal else float(value)
        heat = float(value) if thermal else d.heat
        for n in (1, 2):
            job = base.model_copy(update={"count": n, "current": current, "heat": heat})
            r = ledger(job, float(minimum[n - 1] * abs(current)))
            rows.append(
                [
                    float(value),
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
        "model": "ark-grid/2",
        "columns": [
            "heat_W" if thermal else "current_A",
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
        f"| Posição | {d.get('parameter', 'Corrente · A')} | Hélices | B mín (T) | Consumo (W) | Saldo (W) | Inferior (W) | Superior (W) | ΔB (T) | B baixo | Excesso |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
        *[
            "| " + " | ".join(f"{x:.8g}" for x in [row[-1], *row[:-1]]) + " |"
            for row in sorted(r["samples"], key=lambda row: row[-1] or 401)
        ],
    ]
