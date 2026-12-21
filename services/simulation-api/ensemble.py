"""Deterministic classical particles, uniform Ex/Bz, ideal box."""

from concurrent.futures import ThreadPoolExecutor
from typing import Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field
from science import catalog
from scipy.constants import c


class Ensemble(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    first: str
    second: str
    fraction: float = Field(ge=0, le=1)
    count: int = Field(ge=1, le=32768)
    seed: int = Field(ge=0, le=2**32 - 1)
    speed: float = Field(ge=-2e6, le=2e6)
    spread: float = Field(ge=0, le=5e5)
    width: float = Field(ge=0, le=10)
    half: float = Field(gt=0, le=100)
    electric: float = Field(ge=-1e6, le=1e6)
    magnetic: float = Field(ge=-10, le=10)
    dt: float = Field(ge=1e-16, le=1)
    steps: int = Field(ge=1, le=1000)
    scattering: float = Field(default=0, ge=0, le=1e12)
    boundary: Literal["Absorção", "Reflexão", "Detector"] = "Absorção"
    workers: int = Field(ge=1, le=2)


def propagate(
    data: Ensemble, sp: dict, x: np.ndarray, v: np.ndarray, frames: np.ndarray
) -> dict:
    n = len(x)
    m = sp["mass"]
    h = sp["charge"] / m * data.dt / 2
    t = h * data.magnetic
    if abs(t) > 0.025:
        raise ValueError("Reduza Δt para |qBΔt/m| ≤ 0,05 em todas as espécies.")
    # Closed form of the Boris rotation in the XY plane.
    cosine = (1 - t * t) / (1 + t * t)
    sine = 2 * t / (1 + t * t)
    kick = h * data.electric
    alive = np.ones(n, dtype=bool)
    exits = np.zeros(6, dtype=int)
    records = []
    maps = []
    cloud = []
    detections: list[list[float]] = []
    reflect = data.boundary == "Reflexão"
    if reflect and (data.electric or data.magnetic):
        raise ValueError("A reflexão especular requer ambos os campos nulos.")
    divergence = []
    if data.scattering * data.dt > 0.1:
        raise ValueError("Reduza o produto frequência × Δt para ≤ 0,1.")
    rng = np.random.default_rng([data.seed, sp["Z"], sp["A"], n, 37])
    hits = 0
    max_residual = 0.0
    initial = x[:, 0].copy()
    energy0 = 0.5 * m * np.sum(v * v, axis=1)
    half = data.half
    for i in range(data.steps + 1):
        if i:
            prev = x.copy()
            u = v[:, 0] + kick
            vx = u * cosine + v[:, 1] * sine + kick
            vy = v[:, 1] * cosine - u * sine
            x[:, 0] += data.dt / 2 * (v[:, 0] + vx)
            x[:, 1] += data.dt / 2 * (v[:, 1] + vy)
            x[:, 2] += data.dt * v[:, 2]
            v[:, 0] = vx
            v[:, 1] = vy
        speed2 = np.einsum("ij,ij->i", v, v)
        if (speed2[alive] >= (0.01 * c) ** 2).any():
            raise ValueError(
                "Velocidade ≥ 0,01 c. Reduza velocidade, dispersão ou campo."
            )
        outside = alive & (np.abs(x) >= half).any(axis=1)
        if reflect and i:
            if (np.abs(x - prev) >= 2 * half).any():
                raise ValueError(
                    "Reduza o passo para cruzar menos de uma largura da caixa."
                )
            for dim in range(3):
                for sign in (-1, 1):
                    hit = (sign * x[:, dim] >= half) & (sign * v[:, dim] > 0)
                    exits[2 * dim + int(sign > 0)] += int(hit.sum())
                    x[hit, dim] = 2 * sign * half - x[hit, dim]
                    v[hit, dim] *= -1
        elif outside.any():
            if i == 0:
                raise ValueError(
                    "A nuvem inicial ultrapassa a caixa. Reduza σ espacial."
                )
            delta = x[outside] - prev[outside]
            target = np.where(delta >= 0, half, -half)
            fractions = np.divide(
                target - prev[outside],
                delta,
                out=np.full_like(delta, np.inf),
                where=delta != 0,
            )
            axis = fractions.argmin(axis=1)
            sides = 2 * axis + (delta[np.arange(len(axis)), axis] > 0)
            exits += np.bincount(sides, minlength=6)
            if data.boundary == "Detector" and len(detections) < 128:
                ids = np.flatnonzero(outside)
                for j in range(min(len(axis), 128 - len(detections))):
                    f = fractions[j, axis[j]]
                    detections.append(
                        [
                            float((i - 1 + f) * data.dt),
                            int(sides[j]),
                            *(prev[ids[j]] + delta[j] * f).tolist(),
                        ]
                    )
            alive[outside] = False
        if i and data.scattering:
            hit = alive & (rng.random(n) < -np.expm1(-data.scattering * data.dt))
            count = int(hit.sum())
            hits += count
            if count:
                direction = rng.normal(size=(count, 3))
                v[hit] = (
                    direction
                    * np.sqrt(speed2[hit, None])
                    / np.linalg.norm(direction, axis=1)[:, None]
                )
        if i in frames:
            vel = v[alive & (speed2 > 0)]
            theta = np.arctan2(np.linalg.norm(vel[:, 1:], axis=1), np.abs(vel[:, 0]))
            divergence.append([float(theta @ theta), len(theta)])
            idx = np.flatnonzero(alive)[:128]
            cloud.append(np.column_stack((x[idx], 0.5 * m * speed2[idx])).tolist())
            pos = x[alive]
            energy = 0.5 * m * speed2[alive]
            residual = (
                energy
                - energy0[alive]
                - sp["charge"] * data.electric * (pos[:, 0] - initial[alive])
            )
            max_residual = max(max_residual, float(np.abs(residual).max(initial=0.0)))
            records.append(
                [len(pos), energy.sum(), *pos.sum(axis=0), np.sum(pos * pos)]
            )
            maps.append(
                np.histogram2d(
                    pos[:, 1], pos[:, 0], bins=40, range=[[-half, half]] * 2
                )[0]
            )
        if not alive.any():
            for _ in frames[frames > i]:
                cloud.append([])
                divergence.append([0, 0])
                records.append([0] * 6)
                maps.append(np.zeros((40, 40)))
            break
    return {
        "records": np.array(records),
        "cloud": cloud,
        "detections": detections,
        "divergence": divergence,
        "hits": hits,
        "maps": np.array(maps),
        "faces": exits.tolist(),
        "max_work_error_J": max_residual,
    }


def simulate(data: Ensemble) -> dict:
    if data.count * data.steps > 12_000_000:
        raise ValueError("Limite de 12 milhões de passos de partícula por execução.")
    library = catalog()["species"]
    if data.first not in library or data.second not in library:
        raise ValueError("Espécie fora do catálogo.")
    second = round(data.fraction * data.count) if data.first != data.second else 0
    groups = [(data.first, data.count - second), (data.second, second)]
    rng = np.random.Generator(np.random.PCG64(data.seed))
    x = rng.normal(0, data.width, (data.count, 3))
    v = rng.normal(0, data.spread, (data.count, 3))
    v[:, 0] += data.speed
    frames = np.linspace(0, data.steps, min(41, data.steps + 1), dtype=int)
    jobs = [
        (label, start, count)
        for (label, count), start in zip(groups, [0, data.count - second], strict=True)
        if count
    ]

    def compute(job: tuple[str, int, int]) -> dict:
        label, start, count = job
        return propagate(
            data,
            library[label],
            x[start : start + count],
            v[start : start + count],
            frames,
        )

    if data.workers == 2 and len(jobs) > 1:
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(compute, jobs))
    else:
        results = list(map(compute, jobs))
    aggregate = np.sum([r["records"] for r in results], axis=0)
    maps = np.sum([r["maps"] for r in results], axis=0)
    angles = np.sum([r["divergence"] for r in results], axis=0)
    samples = []
    stats = []
    for (name, _, n), group in zip(jobs, results, strict=True):
        stats.append(
            {
                "name": name,
                "detections": group["detections"],
                "scattered_steps": group["hits"],
                "initial": n,
                "remaining": int(group["records"][-1, 0]),
                "faces": group["faces"],
                "max_work_error_J": group["max_work_error_J"],
                "constants": library[name],
            }
        )
    for step, row in zip(frames, aggregate, strict=True):
        count = int(row[0])
        center = row[2:5] / count if count else np.zeros(3)
        rms = np.sqrt(max(0.0, row[5] / count - center @ center)) if count else 0.0
        samples.append(
            [step * data.dt, count, data.count - count, row[1], *center, rms]
        )
    return {
        "model": "independent-boris/1",
        "columns": ["t_s", "active", "lost", "kinetic_J", "x_m", "y_m", "z_m", "rms_m"],
        "samples": samples,
        "species": stats,
        "cloud": [r["cloud"] for r in results],
        "divergence_rad": [
            float(np.sqrt(total / count)) if count else None for total, count in angles
        ],
        "density": (maps / (2 * data.half / 40) ** 2).tolist(),
        "peak": float(maps.max() / (2 * data.half / 40) ** 2),
    }
