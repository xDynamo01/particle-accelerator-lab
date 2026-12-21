"""Single Fourier mode of Maxwell's equations coupled to a cold electron fluid."""

import numpy as np
from pydantic import BaseModel, ConfigDict, Field
from scipy.constants import c, e, epsilon_0, m_e


class Wave(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    density: float = Field(default=1e10, ge=1e6, le=1e16)
    ratio: float = Field(default=1, ge=0.01, le=10)
    amplitude: float = Field(default=1, gt=0, le=1e3)
    step: float = Field(default=0.05, ge=0.005, le=0.2)


def simulate(d: Wave) -> dict:
    wp = np.sqrt(d.density * e**2 / (epsilon_0 * m_e))
    q = d.ratio
    ref = np.sqrt(1 + q * q)
    if e * d.amplitude / (m_e * wp * ref) >= 0.009 * c:
        raise ValueError("Reduza a amplitude para manter o regime linear clássico.")
    dt = d.step / ref
    x, b, j = 1.0, 0.0, 0.0
    rows = []
    for i in range(1 + int(np.ceil(16 / d.step))):
        if i:
            half = x - 0.5 * dt * (q * b + j)
            b += dt * q * half
            j += dt * half
            x = half - 0.5 * dt * (q * b + j)
        rows.append(
            [
                i * dt / wp,
                x * d.amplitude,
                b * d.amplitude / c,
                j * epsilon_0 * wp * d.amplitude,
                epsilon_0 * d.amplitude**2 * (x * x + b * b + j * j) / 4,
            ]
        )
    a = np.array(rows)
    s = a[:, 1]
    ids = np.flatnonzero((s[:-1] > 0) & (s[1:] <= 0))
    times = dt * (ids + s[ids] / (s[ids] - s[ids + 1]))
    omega = 2 * np.pi / np.mean(np.diff(times))
    return {
        "model": "maxwell-fluid/1",
        "columns": ["t_s", "Ey_V_m", "Bz_T", "Jy_A_m2", "energy_J_m3"],
        "samples": rows,
        "omega": float(omega),
        "reference": float(ref),
        "wp": float(wp),
        "length": float(2 * np.pi * c / (q * wp)),
        "drift": float(abs(a[:, 4] / a[0, 4] - 1).max()),
    }
