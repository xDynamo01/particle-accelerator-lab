"""CSDA path mass between two tabulated energies. No extrapolation."""

import numpy as np
from pydantic import BaseModel, ConfigDict, Field


class Table(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    material: str = Field(min_length=1, max_length=80, pattern=r"\S")
    particle: str = Field(min_length=1, max_length=80, pattern=r"\S")
    source: str = Field(min_length=1, max_length=300, pattern=r"\S")
    values: str = Field(min_length=3, max_length=16000)
    upper: float = Field(gt=0, le=1e6)
    lower: float = Field(gt=0, le=1e6)


def simulate(d: Table) -> dict:
    try:
        rows = [
            list(map(float, line.split()))
            for line in d.values.splitlines()
            if line.strip()
        ]
        table = np.asarray(rows)
    except ValueError as exc:
        raise ValueError(
            "Use dois valores numéricos por linha, separados por espaço."
        ) from exc
    if (
        table.ndim != 2
        or table.shape[1] != 2
        or not 2 <= len(table) <= 500
        or not np.isfinite(table).all()
        or table.min() < 1e-15
        or table.max() > 1e15
        or np.any(np.diff(table[:, 0]) <= 0)
    ):
        raise ValueError(
            "Use 2 a 500 pares positivos em energia estritamente crescente."
        )
    energies, stopping = table.T
    if not energies[0] <= d.lower < d.upper <= energies[-1]:
        raise ValueError(
            "As duas energias devem estar dentro da tabela, em ordem decrescente no percurso."
        )
    grid = np.unique(
        np.r_[
            np.linspace(d.lower, d.upper, 201),
            energies[(energies > d.lower) & (energies < d.upper)],
        ]
    )[::-1]
    s = np.interp(grid, energies, stopping)
    # Exact integral of reciprocal of a piecewise linear positive function.
    delta = np.diff(s)
    coeff = 1 / s[:-1]
    changed = delta != 0
    coeff[changed] = np.log1p(delta[changed] / s[:-1][changed]) / delta[changed]
    extreme = delta < -0.9 * s[:-1]
    coeff[extreme] = np.diff(np.log(s))[extreme] / delta[extreme]
    path = np.r_[0.0, np.cumsum(-np.diff(grid) * coeff)]
    return {
        "model": "csda-table/1",
        "columns": ["mass_g_cm2", "energy_MeV", "stopping_MeV_cm2_g", "lost_MeV"],
        "samples": np.column_stack((path, grid, s, d.upper - grid)).tolist(),
        "path": float(path[-1]),
        "loss": d.upper - d.lower,
        "points": len(table),
    }
