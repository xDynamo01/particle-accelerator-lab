"""Cold periodic electrostatic PIC in three dimensions. Fixed or mobile positive species."""

from typing import Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field
from scipy.constants import e, epsilon_0, m_e, m_p


class PIC(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    ions: Literal["Fixos", "Prótons", "Pósitrons"] = "Fixos"
    cells: Literal[8, 12, 16] = 12
    density: float = Field(default=1e10, ge=1e6, le=1e12)
    length: float = Field(default=0.01, ge=0.001, le=0.1)
    amplitude: float = Field(default=0.01, ge=0.0001, le=0.03)
    dt: float = Field(default=0.08, ge=0.04, le=0.1)
    wave: Literal["X", "XYZ"] = "XYZ"


def poisson(charge: np.ndarray):
    n = charge.shape[0]
    k = np.fft.fftfreq(n, 1 / n)
    axes = np.stack(np.meshgrid(k, k, k, indexing="ij"), axis=-1)
    k2 = (axes**2).sum(axis=-1)
    spectrum = np.fft.fftn(charge)
    phi = spectrum / np.where(k2 == 0, 1.0, k2)
    phi[0, 0, 0] = 0.0
    field = np.fft.ifftn(-1j * axes * phi[..., None], axes=(0, 1, 2)).real
    return np.fft.ifftn(phi).real, field


def simulate(d: PIC, snapshot=None) -> dict:
    ratio = {"Fixos": 0.0, "Prótons": m_e / m_p, "Pósitrons": 1.0}[d.ions]
    n = d.cells
    h = 2 * np.pi / n
    wp = np.sqrt(d.density * e**2 / (epsilon_0 * m_e))
    length = d.length / (2 * np.pi)
    scale = m_e * (wp * length) ** 2 / e
    cells = np.indices((n, n, n)).reshape(3, -1).T
    xyz = (cells + 0.5) * h
    mode = np.array([1, 0, 0] if d.wave == "X" else [1, 1, 1])
    x = xyz + d.amplitude * np.sin(xyz @ mode)[:, None] * mode / (mode @ mode)
    if ratio:
        x = np.vstack((x, xyz))
    velocity = np.zeros_like(x)
    corners = np.indices((2, 2, 2)).reshape(3, -1).T
    phases = np.sin(xyz @ mode)

    def calculate(pos):
        p = pos / h
        base = np.floor(p).astype(int)
        f = p - base
        weights = np.prod(
            np.where(corners[None, :, :], f[:, None, :], 1 - f[:, None, :]), axis=2
        )
        idx = (base[:, None, :] + corners) % n
        ids = (idx[:, :, 0] * n + idx[:, :, 1]) * n + idx[:, :, 2]
        signed = -weights.copy()
        if ratio:
            signed[n**3 :] *= -1
        rho = np.bincount(ids.ravel(), weights=signed.ravel(), minlength=n**3).reshape(
            (n, n, n)
        )
        if not ratio:
            rho += 1
        potential, field = poisson(rho)
        acceleration = -np.einsum("ij,ijk->ik", weights, field.reshape(-1, 3)[ids])
        if ratio:
            acceleration[n**3 :] *= -ratio
        return acceleration, potential, field, rho

    steps = int(np.ceil(14 / d.dt))
    keep = np.linspace(0, steps, 21, dtype=int)
    volumes = []
    samples = []
    state = snapshot.load() if snapshot else []
    if state:
        saved_x, saved_v, samples, volumes = state
        x, velocity = np.array(saved_x), np.array(saved_v)
    a, pot, field, rho = calculate(x)
    for i in range(len(samples), steps + 1):
        if i:
            velocity += a * d.dt / 2
            x = (x + d.dt * velocity) % (2 * np.pi)
            a, pot, field, rho = calculate(x)
            velocity += a * d.dt / 2
        if np.max(np.linalg.norm(velocity, axis=1)) * wp * length >= 2997924.58:
            raise ValueError("Velocidade fora do regime clássico.")
        delta = (x[: n**3] - (x[n**3 :] if ratio else xyz) + np.pi) % (
            2 * np.pi
        ) - np.pi
        signal = 2 * np.mean((delta @ mode) * phases)
        kinetic = 0.5 * np.sum(velocity[: n**3] ** 2) / n**3
        if ratio:
            kinetic += 0.5 * np.sum(velocity[n**3 :] ** 2) / (ratio * n**3)
        electric = 0.5 * np.mean(np.sum(field**2, axis=3))
        samples.append(
            [
                i * d.dt / wp,
                i * d.dt,
                signal,
                scale * np.max(abs(pot)),
                (kinetic + electric) * d.density * e * scale,
                abs(rho.mean()),
            ]
        )
        if i in keep:
            volumes.append((pot * scale).tolist())
        if snapshot and i and i % 60 == 0:
            snapshot.save([x.tolist(), velocity.tolist(), samples, volumes])
    series = np.asarray(samples)
    s = series[:, 2]
    crossings = np.flatnonzero((s[:-1] > 0) & (s[1:] <= 0))
    times = d.dt * (crossings + s[crossings] / (s[crossings] - s[crossings + 1]))
    if len(times) < 2:
        raise ValueError("Período não resolvido.")
    return {
        "model": "pic-periodic-3d/2" if ratio else "pic-periodic-3d/1",
        "reference": float(np.sqrt(1 + ratio)),
        "samples": series.tolist(),
        "columns": ["t_s", "wp_t", "mode", "max_V", "energy_J_m3", "charge_defect"],
        "potential": volumes,
        "indices": keep.tolist(),
        "omega": float(2 * np.pi / np.mean(np.diff(times))),
        "wp": float(wp),
        "drift": float(np.max(abs(series[:, 4] / series[0, 4] - 1))),
        "defect": float(series[:, 5].max()),
    }
