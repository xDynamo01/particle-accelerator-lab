"""Box diffusion and periodic electromagnetic PIC. Uniform Cartesian grids."""

from typing import Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field
from scipy.constants import c, e, epsilon_0, m_e
from scipy.fft import dstn


class Box(BaseModel):
    frame: str = Field(default="profile", max_length=400000)
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    cells: Literal[8, 12, 16, 24] = 16
    length: float = Field(default=0.1, ge=0.001, le=1)
    width: float = Field(default=0.08, ge=0.001, le=1)
    height: float = Field(default=0.06, ge=0.001, le=1)
    conductivity: float = Field(default=100, ge=0.1, le=1000)
    volumetric: float = Field(default=3e6, ge=1000, le=1e8)
    ambient: float = Field(default=300, ge=1, le=3000)
    initial: float = Field(default=20, ge=0, le=1000)
    power: float = Field(default=0, ge=0, le=1e5)
    duration: float = Field(default=10, ge=0.001, le=1e5)


def heat(d: Box) -> dict:
    n = d.cells
    h = np.array([d.length, d.width, d.height]) / n
    coords = np.indices((n - 1,) * 3) + 1
    lam = (
        -4
        * d.conductivity
        / d.volumetric
        * sum(
            (np.sin(np.pi * q / (2 * n)) / dx) ** 2
            for q, dx in zip(coords, h, strict=True)
        )
    )
    mask = np.sum((coords / n - 0.5) ** 2, axis=0) <= 0.18**2
    cap = d.volumetric * np.prod(h)

    def transform(a):
        return dstn(a, type=1, norm="ortho")

    start = d.initial * np.prod(np.sin(np.pi * coords / n), axis=0)
    if d.frame != "profile":
        values = np.array([float(v) for v in d.frame.split()])
        if values.size != (n + 1) ** 3 or not np.all((values > 0) & (values <= 5000)):
            raise ValueError("Quadro incompatível com o bloco.")
        start = values.reshape((n + 1,) * 3)[1:-1, 1:-1, 1:-1] - d.ambient
    mode = transform(start)
    source = transform(mask * (d.power / (mask.sum() * cap)))

    def boundary(a):
        return (
            d.conductivity
            * np.prod(h)
            * sum(
                (np.take(a, 0, axis=i).sum() + np.take(a, -1, axis=i).sum()) / dx**2
                for i, dx in enumerate(h)
            )
        )

    frames = []
    rows = []
    for t in np.linspace(0, d.duration, 21):
        response = np.expm1(lam * t) / lam
        delta = transform(np.exp(lam * t) * mode + source * response)
        integral = transform(mode * response + source * (response - t) / lam)
        loss = boundary(integral)
        stored = cap * delta.sum()
        field = d.ambient + np.pad(delta, 1)
        if field.max() > 5000:
            raise ValueError("Temperatura acima de 5000 K. Reduza a potência.")
        frames.append(field.tolist())
        rows.append(
            [
                t,
                field.max(),
                stored,
                loss,
                stored + loss - cap * start.sum() - d.power * t,
            ]
        )
    return {
        "model": "box-heat/1",
        "columns": ["t_s", "peak_K", "stored_J", "removed_J", "balance_J"],
        "samples": np.asarray(rows).tolist(),
        "thermal": frames,
        "peak": float(max(r[1] for r in rows)),
        "error": float(max(abs(r[-1]) for r in rows)),
    }


class Pulse(BaseModel):
    offset: int = Field(default=0, ge=0, le=1200)
    spread: float = Field(default=0, ge=0, le=0.003)
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    cells: Literal[8, 12, 16] = 12
    density: float = Field(default=1e10, ge=1e6, le=1e14)
    ratio: float = Field(default=1, ge=0.5, le=2)
    amplitude: float = Field(default=0.0001, ge=1e-6, le=0.002)
    step: float = Field(default=0.05, ge=0.025, le=0.075)
    wave: Literal["X", "XYZ"] = "X"


def em_pic(d: Pulse, snapshot=None) -> dict:
    n = d.cells
    q = d.ratio
    wp = np.sqrt(d.density * e**2 / (epsilon_0 * m_e))
    scale = m_e * c * wp / e
    mode = np.array([1, 0, 0] if d.wave == "X" else [1, 1, 1])
    length = 2 * np.pi * np.linalg.norm(mode) / q
    h = length / n
    dt = d.step
    if np.pi * np.sqrt(3) * dt / h >= 1.8:
        raise ValueError("Passo temporal excessivo para a malha espectral.")
    shape = (n, n, n)
    grid = np.indices(shape).reshape(3, -1).T
    corners = np.indices((2, 2, 2)).reshape(3, -1).T
    polarization = np.array([-mode[1], 1.0, 0.0])
    polarization /= np.linalg.norm(polarization)
    basis = np.cos(2 * np.pi * (grid @ mode) / n)[:, None] * polarization
    freq = 2 * np.pi * np.fft.fftfreq(n, h)
    freq[n // 2] = 0  # symmetric spectral derivative
    k = np.stack(np.meshgrid(freq, freq, freq, indexing="ij"), axis=-1)
    k2 = np.sum(k * k, axis=-1, keepdims=True)
    denom = np.where(k2 == 0, 1.0, k2)

    def fft(a):
        return np.fft.fftn(a, axes=(0, 1, 2))

    def real(a):
        return np.fft.ifftn(a, axes=(0, 1, 2)).real

    def curl(a):
        return 1j * np.cross(k, a)

    def weights(pos):
        cell = pos / h
        base = np.floor(cell).astype(int)
        f = (cell - base)[:, None, :]
        w = np.prod(np.where(corners[None, :, :], f, 1 - f), axis=2)
        idx = (base[:, None, :] + corners) % n
        ids = (idx[:, :, 0] * n + idx[:, :, 1]) * n + idx[:, :, 2]
        return ids, w

    def gather(field, ids, w):
        return np.einsum("ij,ijk->ik", w, field.reshape(-1, 3)[ids])

    def deposit(ids, w):
        return (
            np.bincount(ids.ravel(), weights=w.ravel(), minlength=n**3).reshape(shape)
            / streams
        )

    x = (grid + 0.5) * h
    ef = d.amplitude * basis.reshape((*shape, 3))
    bf = np.zeros_like(ef)
    v = np.zeros_like(x)
    streams = 1
    if d.spread:
        # Six equal beams per cell, zero mean and prescribed component variance.
        streams = 6
        x = np.tile(x, (streams, 1))
        v = (
            np.repeat(np.vstack([np.eye(3), -np.eye(3)]), n**3, axis=0)
            * np.sqrt(3)
            * d.spread
        )
    steps = int(np.ceil(15 / (dt * np.sqrt(1 + q * q))))
    keep = np.linspace(0, steps, 17, dtype=int)
    samples = []
    frames = []
    state = snapshot.load() if snapshot else []
    if state:
        sx, sv, se, sb, samples, frames = state
        x, v, ef, bf = map(np.array, (sx, sv, se, sb))
    ids, w = weights(x)
    for i in range(d.offset + len(samples) if state else 0, d.offset + steps + 1):
        if i:
            # Faraday half step. Centered Boris rotation for electrons.
            ek = fft(ef)
            bk = fft(bf) - 0.5 * dt * curl(ek)
            mid = real(bk)
            force = gather(ef, ids, w)
            t = -0.5 * dt * gather(mid, ids, w)
            minus = v - 0.5 * dt * force
            plus = minus + np.cross(
                minus + np.cross(minus, t),
                2 * t / (1 + np.sum(t * t, axis=1, keepdims=True)),
            )
            new = plus - 0.5 * dt * force
            u = 0.5 * (v + new)
            mi, mw = weights(x + 0.5 * dt * u)
            j = -np.stack([deposit(mi, mw * u[:, a, None]) for a in range(3)], axis=-1)
            x = (x + dt * u) % length
            ids, w = weights(x)
            rho = fft(1 - deposit(ids, w))[..., None]
            ek += dt * (curl(bk) - fft(j))
            ek -= k * (np.sum(k * ek, axis=-1, keepdims=True) + 1j * rho) / denom
            bk -= 0.5 * dt * curl(ek)
            ef = real(ek)
            bf = real(bk)
            # Correct velocity to use the mean field during the step.
            v = new - 0.5 * dt * (gather(ef, ids, w) - force)
            if np.max(np.linalg.norm(v, axis=1)) >= 0.01:
                raise ValueError("Regime clássico excedido.")
            gauss = float(
                abs(real(1j * np.sum(k * ek, axis=-1, keepdims=True) - rho)).max()
            )
        else:
            gauss = 0.0
        if i < d.offset:
            continue
        i -= d.offset
        signal = 2 * np.sum(ef.reshape(-1, 3) * basis) / n**3
        energy = (
            0.5
            * d.density
            * m_e
            * c
            * c
            * np.mean(
                np.sum(ef**2 + bf**2, axis=-1)
                + np.sum(v * v, axis=1).reshape((streams, *shape)).mean(axis=0)
            )
        )
        samples.append(
            [
                float(i * dt / wp),
                float(signal * scale),
                float(np.max(np.linalg.norm(bf, axis=-1)) * scale / c),
                float(energy),
                gauss,
            ]
        )
        if i in keep:
            frames.append((np.linalg.norm(bf, axis=-1) * scale / c).tolist())
        if snapshot and i and i % 80 == 0:
            snapshot.save(
                [x.tolist(), v.tolist(), ef.tolist(), bf.tolist(), samples, frames]
            )
    a = np.array(samples)
    y = a[:, 1]
    zeros = np.flatnonzero((y[:-1] > 0) & (y[1:] <= 0))
    times = dt * (zeros + y[zeros] / (y[zeros] - y[zeros + 1]))
    if len(times) < 2:
        raise ValueError("Frequência não resolvida.")
    return {
        "model": "em-pic/1" if not d.spread else "em-beams/1",
        "streams": streams,
        "samples": samples,
        "columns": ["t_s", "E_mode_V_m", "peak_B_T", "energy_J_m3", "gauss_normalized"],
        "magnetic": frames,
        "indices": keep.tolist(),
        "omega": float(2 * np.pi / np.mean(np.diff(times))),
        "reference": float(np.sqrt(1 + q * q)),
        "drift": float(np.max(abs(a[:, 3] / a[0, 3] - 1))),
        "error": float(a[:, 4].max()),
        "length": float(length * c / wp),
    }
