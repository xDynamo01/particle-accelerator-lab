"""Closed toroidal windings in vacuum and arc-length integration of field lines."""

from collections.abc import Callable

import numpy as np
from scipy.constants import mu_0
from scipy.spatial.transform import Rotation


def vertices(coil: dict, resolution: int = 32) -> np.ndarray:
    g = coil["shape"]
    n = g["turns"]
    t = np.linspace(0, 2 * np.pi, n * resolution + 1)
    rho = g["major"] + g["minor"] * np.cos(n * t)
    loop = np.column_stack(
        [rho * np.cos(t), g["minor"] * np.sin(n * t), rho * np.sin(t)]
    )
    loop[-1] = loop[0]
    return Rotation.from_euler("XYZ", coil["a"]).apply(loop) + coil["p"]


class Segments:
    def __init__(self, coils: list[dict], resolution: int = 32):
        curves = [vertices(c, resolution) for c in coils]
        self.starts = np.vstack([v[:-1] for v in curves])
        self.ends = np.vstack([v[1:] for v in curves])
        self.delta = self.ends - self.starts
        self.factor = (
            mu_0
            / (4 * np.pi)
            * np.concatenate(
                [
                    np.full(len(v) - 1, c["current"])
                    for c, v in zip(coils, curves, strict=True)
                ]
            )
        )
        self.squared = np.sum(self.delta**2, axis=1)

    def evaluate(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        # Exact field for each straight chord. Exclude a 0.022 m tube around it.
        a = points[:, None, :] - self.starts
        b = points[:, None, :] - self.ends
        along = np.clip((a * self.delta).sum(axis=2) / self.squared, 0.0, 1.0)
        blocked = np.sum((a - along[:, :, None] * self.delta) ** 2, axis=2) <= 0.022**2
        r = np.linalg.norm(a, axis=2)
        s = np.linalg.norm(b, axis=2)
        denom = r * s * (r * s + (a * b).sum(axis=2))
        scale = self.factor * (r + s) / np.where(blocked, 1.0, denom)
        return (np.cross(self.delta, a) * scale[:, :, None]).sum(axis=1), blocked.any(
            axis=1
        )


def trace(
    field: Callable[[np.ndarray], np.ndarray],
    seed: list[float],
    step: float,
    steps: int,
) -> dict:
    """Follow the normalized field forward and backward. Do not force closure."""

    def unit(x: np.ndarray) -> np.ndarray:
        b = field(x)
        magnitude = np.linalg.norm(b)
        if not np.isfinite(magnitude) or magnitude < 1e-15:
            raise ValueError("Campo nulo ou abaixo de 10⁻¹⁵ T")
        return b / magnitude

    origin = np.array(seed, dtype=float)
    unit(origin)
    paths = []
    stops = []
    for h in [-step, step]:
        path = []
        x = origin
        reason = "Limite de passos"
        for _ in range(steps):
            try:
                k1 = unit(x)
                k2 = unit(x + h * k1 / 2)
                k3 = unit(x + h * k2 / 2)
                k4 = unit(x + h * k3)
                x = x + h * (k1 + 2 * k2 + 2 * k3 + k4) / 6
                unit(x)
            except ValueError as exc:
                reason = str(exc)
                break
            path.append(x.tolist())
        paths.append(path)
        stops.append(reason)
    return {
        "points": paths[0][::-1] + [seed] + paths[1],
        "stops": stops,
        "model": "field-line-rk4/1",
    }
