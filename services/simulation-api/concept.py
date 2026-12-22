"""Prescribed heat and vacuum fields. No plasma or reaction source."""

from typing import Annotated, Literal

import numpy as np
from paths import Segments
from pydantic import BaseModel, ConfigDict, Field, model_validator

Fraction = Annotated[float, Field(ge=0, le=1)]
Power = Annotated[float, Field(ge=0, le=1e12)]


class BaseCase(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    major: float = Field(default=1.2, ge=0.5, le=3)
    minor: float = Field(default=0.36, ge=0.08, le=1)
    turns: int = Field(default=12, ge=3, le=20)
    resistance: float = Field(default=0.002, ge=0, le=1e3)
    source: str = Field(default="Exemplo hipotético", max_length=300, pattern=r"\S")
    heat: Power
    uncertainty: Fraction = 0.1
    capture: Fraction = 0.8
    efficiency: Fraction = 0.3
    hot: float = Field(default=700, gt=0, le=1e6)
    cold: float = Field(default=300, gt=0, le=1e6)
    cryo: Power = 2000
    aux: Power = 1000
    max_load: Power = 10000
    min_field: float = Field(default=0.001, ge=0, le=1e4)

    @model_validator(mode="after")
    def constraints(self):
        if self.minor > 0.65 * self.major:
            raise ValueError("Raio menor acima de 65% do maior.")
        if self.cold >= self.hot or self.efficiency > 1 - self.cold / self.hot:
            raise ValueError(
                "Exija T quente > T fria e rendimento ≤ 1 − T fria/T quente."
            )
        return self


class Concept(BaseCase):
    count: Literal[1, 2] = 2
    current: float = Field(default=1000, ge=-1e6, le=1e6)


def curves(d: Concept) -> tuple[list, np.ndarray]:
    angle = np.linspace(0, 2 * np.pi, 97)
    points = d.major * np.column_stack(
        (np.cos(angle), np.zeros_like(angle), np.sin(angle))
    )
    coils = [
        {
            "kind": "helix",
            "shape": {"major": d.major, "minor": d.minor, "turns": d.turns, "arc": 360},
            "p": [0, 0, 0],
            "a": [0, j * np.pi / d.turns, 0],
            "current": d.current,
        }
        for j in range(2)
    ]
    fields = []
    for resolution in (32, 64):
        vectors = []
        for coil in coils:
            field, blocked = Segments([coil], resolution).evaluate(points)
            if blocked.any():
                raise ValueError("Amostra na zona de exclusão.")
            vectors.append(field)
        fields.append(np.linalg.norm(np.cumsum(vectors, axis=0), axis=2))
    return coils, np.asarray(fields)


def ledger(d: Concept, minimum: float) -> dict:
    captured = d.heat * d.capture
    gross = captured * d.efficiency
    magnets = d.count * d.resistance * d.current**2
    load = magnets + d.cryo + d.aux
    net = gross - load
    return {
        "captured": captured,
        "rejected": d.heat - gross,
        "gross": gross,
        "magnets": magnets,
        "load": load,
        "net": net,
        "low": net - gross * d.uncertainty,
        "high": net + gross * d.uncertainty,
        "recirculation": load / gross if gross else None,
        "minimum": minimum,
        "over": load > d.max_load,
        "weak": minimum < d.min_field,
    }


def simulate(d: Concept) -> dict:
    coils, fields = curves(d)
    fine = fields[1, d.count - 1]
    return dict(
        model="ark-concept/1",
        coils=coils[: d.count],
        columns=["angle_deg", "single_T", "double_T", "selected_delta_T"],
        samples=np.column_stack(
            [np.linspace(0, 360, 97), *fields[1], abs(fine - fields[0, d.count - 1])]
        ).tolist(),
        discrepancy=float(abs(fine - fields[0, d.count - 1]).max()),
        **ledger(d, float(fine.min())),
    )


notice = "Calor externo hipotético. Intervalo apenas da entrada térmica, sem incerteza estatística. Campo no vácuo, sem previsão de confinamento, ignição ou ganho nuclear."


def summary(r: dict) -> list[str]:
    return [
        "## Particle Accelerator Lab conceitual",
        notice,
        "",
        f"Campo mínimo amostrado {r['minimum']:.7g} T · diferença máxima 32/64 segmentos por volta {r['discrepancy']:.6g} T",
        f"Carga excedida {r['over']} · campo insuficiente {r['weak']}",
        f"Fração recirculada {r['recirculation'] if r['gross'] else 'indefinida'}",
        "",
        "| Parcela | W |",
        "|---|---:|",
        *[
            f"| {label} | {r[k]:.9g} |"
            for k, label in zip(
                (
                    "captured",
                    "rejected",
                    "gross",
                    "magnets",
                    "load",
                    "net",
                    "low",
                    "high",
                ),
                (
                    "Captura térmica",
                    "Calor não convertido",
                    "Geração bruta",
                    "Enrolamentos",
                    "Consumo total",
                    "Saldo",
                    "Saldo inferior",
                    "Saldo superior",
                ),
                strict=True,
            )
        ],
    ]
