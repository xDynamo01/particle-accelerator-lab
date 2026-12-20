"""Prescribed filament currents in vacuum. Positions in m, fields in T."""

import numpy as np
from paths import Segments
from scipy.constants import mu_0
from scipy.spatial.transform import Rotation
from scipy.special import ellipe, ellipk


class Windings:
    def __init__(self, coils: list[dict]):
        helices = [c for c in coils if c["kind"] == "helix" and c["current"]]
        if sum(c["shape"]["turns"] * 32 for c in helices) > 2048:
            raise ValueError("Limite de 64 voltas helicoidais ativas por cálculo.")
        self.segments = Segments(helices) if helices else None
        self.active = any(c["current"] != 0 for c in coils)
        centers, axes, radii, currents, wires = [], [], [], [], []
        for coil in coils:
            if coil["current"] == 0 or coil["kind"] == "helix":
                continue
            axis = Rotation.from_euler("XYZ", coil["a"]).apply([1, 0, 0])
            loop = coil["kind"] == "loop"
            for offset in [0.0] if loop else (np.arange(14) - 6.5) * 0.088:
                centers.append(np.asarray(coil["p"]) + offset * axis)
                axes.append(axis)
                radii.append(0.591 if loop else 0.501)
                currents.append(coil["current"])
                wires.append(0.060 if loop else 0.043)
        self.centers = np.asarray(centers)
        self.axes = np.asarray(axes)
        self.r = np.asarray(radii)
        self.factor = mu_0 * np.asarray(currents) / (2 * np.pi)
        self.wires = np.asarray(wires)

    def evaluate(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Vectorize over points and turns. Mask every point in a wire."""
        total, mask = self.rings(points)
        if self.segments is not None:
            for i in range(0, len(points), 16):
                add, excluded = self.segments.evaluate(points[i : i + 16])
                total[i : i + 16] += add
                mask[i : i + 16] |= excluded
        total[mask] = np.nan
        return total, mask

    def rings(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        if not self.r.size:
            return np.zeros_like(points, dtype=float), np.zeros(len(points), dtype=bool)
        d = points[:, None, :] - self.centers
        z = np.sum(d * self.axes, axis=2)
        radial = d - z[:, :, None] * self.axes
        rho = np.linalg.norm(radial, axis=2)
        a = self.r
        den = (a - rho) ** 2 + z * z
        blocked = den <= self.wires**2
        # Mask before evaluating K(1) or dividing by zero.
        den = np.where(blocked, 1.0, den)
        root = np.sqrt((a + rho) ** 2 + z * z)
        m = np.where(blocked, 0.0, 4 * a * rho / root**2)
        k, e = ellipk(m), ellipe(m)
        bz = self.factor / root * (k + (a * a - rho * rho - z * z) / den * e)
        near = rho < 1e-5 * a
        br_over_rho = (
            self.factor
            * z
            / (np.where(near, 1.0, rho**2) * root)
            * (-k + (a * a + rho * rho + z * z) / den * e)
        )
        # Leading radial derivative on axis avoids cancellation in E-K.
        br_over_rho = np.where(
            near,
            1.5 * np.pi * self.factor * a * a * z / (a * a + z * z) ** 2.5,
            br_over_rho,
        )
        field = np.sum(
            bz[:, :, None] * self.axes + br_over_rho[:, :, None] * radial, axis=1
        )
        mask = blocked.any(axis=1)
        field[mask] = np.nan
        return field, mask

    def at(self, point: np.ndarray) -> np.ndarray:
        b, mask = self.evaluate(point[None, :])
        if mask[0]:
            raise ValueError(
                "Ponto dentro do condutor. O modelo de filamento é inválido."
            )
        return b[0]

    def survey(self, probe: list[float]) -> dict:
        center = np.array(probe)
        point = self.at(center)
        grid = (
            np.array(
                [
                    [x, y, 0]
                    for x in np.linspace(-1.8, 1.8, 19)
                    for y in np.linspace(-1.0, 1.0, 11)
                ]
            )
            + center
        )
        vectors, mask = self.evaluate(grid)
        norms = np.linalg.norm(vectors[~mask], axis=1)
        return {
            "model": "filaments/1",
            "probe_T": point.tolist(),
            "magnitude_T": float(np.linalg.norm(point)),
            "min_T": float(norms.min()),
            "max_T": float(norms.max()),
            "masked": int(mask.sum()),
            "samples": np.column_stack((grid[~mask], vectors[~mask])).tolist(),
        }
