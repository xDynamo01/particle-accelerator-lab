"""Series RMS phasors and period-averaged 1D Joule heating. SI."""

from typing import Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field
from scipy.linalg import eigh_tridiagonal


class Circuit(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    rms: float = Field(default=10, ge=0, le=1000)
    frequency: float = Field(default=50, ge=0.1, le=1e6)
    resistance: float = Field(default=10, ge=0.01, le=1e6)
    inductance: float = Field(default=0.01, ge=0, le=100)
    permeability: float = Field(default=1, ge=1, le=10000)
    capacitance: float = Field(default=0.001, ge=1e-10, le=1)
    length: float = Field(default=0.1, ge=0.001, le=10)
    area: float = Field(default=1e-4, ge=1e-8, le=1)
    conductivity: float = Field(default=100, ge=0.01, le=1000)
    volumetric: float = Field(default=3e6, ge=100, le=1e8)
    ambient: float = Field(default=300, ge=1, le=3000)
    duration: float = Field(default=60, ge=0.01, le=1e5)
    cells: Literal[16, 32, 64] = 32


def simulate(d: Circuit) -> dict:
    if d.frequency * d.duration < 10:
        raise ValueError("A média térmica requer pelo menos dez ciclos.")
    w = 2 * np.pi * d.frequency
    inductance = d.inductance * d.permeability
    z = complex(d.resistance, w * inductance - 1 / (w * d.capacitance))
    current = d.rms / z
    power = abs(current) ** 2 * d.resistance
    phase = np.angle(z)
    n = d.cells
    dx = d.length / n
    capacity = d.volumetric * d.area * dx
    g = d.conductivity * d.area / dx
    # Interior points. Each fixed-temperature endpoint receives half a cell of source.
    eigen, basis = eigh_tridiagonal(
        np.full(n - 1, -2 * g / capacity), np.full(n - 2, g / capacity)
    )
    t = np.linspace(0, d.duration, 101)
    forcing = basis.T @ np.full(n - 1, power / n / capacity)
    response = np.expm1(np.outer(t, eigen)) / eigen
    theta = (response * forcing) @ basis.T
    integrated = ((response - t[:, None]) / eigen * forcing) @ basis.T
    drained = g * (integrated[:, 0] + integrated[:, -1]) + power * t / n
    stored = capacity * theta.sum(axis=1)
    profile = np.pad(theta, ((0, 0), (1, 1))) + d.ambient
    if profile.max() > 5000:
        raise ValueError("Temperatura acima do domínio ilustrativo de 5000 K.")
    residual = power * t - stored - drained
    times = np.linspace(0, 2 / d.frequency, 201)
    voltage = np.sqrt(2) * d.rms * np.cos(w * times)
    amps = np.sqrt(2) * abs(current) * np.cos(w * times - phase)
    return {
        "model": "rlc-heat/1",
        "columns": ["t_s", "center_K", "stored_J", "removed_J", "balance_J"]
        + [f"T{i}_K" for i in range(n + 1)],
        "samples": np.column_stack(
            (t, profile[:, n // 2], stored, drained, residual, profile)
        ).tolist(),
        "ac": np.column_stack((times, voltage, amps, voltage * amps)).tolist(),
        "amps": abs(current),
        "power": power,
        "reactive": abs(current) ** 2 * z.imag,
        "phase_deg": float(np.degrees(phase)),
        "factor": d.resistance / abs(z),
        "peak": float(profile.max()),
        "error": float(abs(residual).max()),
    }
