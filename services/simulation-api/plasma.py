"""1D1V periodic electrostatic Vlasov-Poisson, immobile neutralizing ions."""

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator
from scipy import constants as sc
from scipy.optimize import least_squares


class Plasma(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    density: float = Field(ge=1e6, le=1e18)
    temperature: float = Field(ge=0.01, le=1.0)
    k: float
    alpha: float = Field(ge=0.0001, le=0.003)
    nx: int
    nv: int
    dt: float

    @model_validator(mode="after")
    def domain(self):
        if (
            self.k not in (0.3, 0.4, 0.5)
            or self.dt not in (0.025, 0.05, 0.1, 0.2)
            or self.nx not in (32, 64)
            or self.nv not in (64, 128, 256)
        ):
            raise ValueError("Use uma das malhas e passos validados.")
        return self


def poisson(f: np.ndarray, dv: float, kx: np.ndarray) -> np.ndarray:
    charge = 1 - f.sum(axis=1) * dv
    modes = np.fft.rfft(charge)
    modes[0] = 0
    modes[-1] = 0
    modes[1:] /= 1j * kx[1:]
    return np.fft.irfft(modes)


def fit_mode(t: np.ndarray, signal: np.ndarray) -> dict:
    # Exclude the initial transient. Fit both quadratures with a common damping.
    selected = t >= 6
    tau = t[selected] - 6
    values = signal[selected]
    scale = max(float(abs(values).max()), 1e-30)
    values = values / scale
    spectrum = abs(np.fft.rfft(values - values.mean(), n=8192))
    frequency = np.fft.rfftfreq(8192, tau[1]) * 2 * np.pi
    w = frequency[spectrum.argmax()]

    def residual(z: np.ndarray) -> np.ndarray:
        a, b, g, omega = z
        return (
            np.exp(g * tau) * (a * np.cos(omega * tau) + b * np.sin(omega * tau))
            - values
        )

    solution = least_squares(
        residual,
        [values[0], 0.0, -0.05, np.clip(w, 0.6, 2.4)],
        bounds=([-5, -5, -0.7, 0.5], [5, 5, 0.1, 2.5]),
    )
    error = float(
        np.linalg.norm(solution.fun) / max(float(np.linalg.norm(values)), 1e-30)
    )
    if not solution.success or scale <= 1e-15 or error > 0.05:
        raise ValueError("A série não admite um ajuste amortecido confiável.")
    return {
        "gamma": float(solution.x[2]),
        "omega": float(solution.x[3]),
        "fit_error": error,
    }


def simulate(d: Plasma, snapshot=None) -> dict:
    wp = float(np.sqrt(d.density * sc.e**2 / (sc.m_e * sc.epsilon_0)))
    thermal = float(np.sqrt(sc.e * d.temperature / sc.m_e))
    debye = thermal / wp
    field_scale = sc.m_e * thermal * wp / sc.e
    length = 2 * np.pi / d.k
    x = np.arange(d.nx) * length / d.nx
    dv = 12 / d.nv
    v = (np.arange(d.nv) - d.nv / 2) * dv
    kx = 2 * np.pi * np.fft.rfftfreq(d.nx, length / d.nx)
    kv = 2 * np.pi * np.fft.rfftfreq(d.nv, dv)
    equilibrium = np.exp(-0.5 * v * v)
    equilibrium /= equilibrium.sum() * dv
    f = (1 + d.alpha * np.cos(d.k * x[:, None])) * equilibrium
    drifter = np.exp(-0.5j * d.dt * kx[:, None] * v)

    def drift(state: np.ndarray) -> np.ndarray:
        return np.fft.irfft(np.fft.rfft(state, axis=0) * drifter, axis=0)

    samples = []
    frames = []
    field = []
    indices = []
    steps = round(24 / d.dt)
    minimum = 0.0
    edge = 0.0
    state = snapshot.load() if snapshot else []
    if state:
        saved, samples, frames, field, indices, minimum, edge = state
        f = np.array(saved)
    for i in range(len(samples), steps + 1):
        if i:
            f = drift(f)
            mid = poisson(f, dv, kx)
            f = np.fft.irfft(np.fft.rfft(f) * np.exp(1j * d.dt * mid[:, None] * kv))
            f = drift(f)
        e = poisson(f, dv, kx)
        minimum = min(minimum, float(f.min()))
        edge = max(edge, float(abs(f[:, [0, -1]]).max()))
        if not np.isfinite(f).all() or minimum < -1e-7 or edge > 1e-5:
            raise ValueError(
                "Malha insuficiente ou distribuição fora do domínio de velocidade."
            )
        wave = 2 * np.mean(e * np.sin(d.k * x))
        electric = 0.5 * np.mean(e * e)
        kinetic = 0.5 * dv * np.mean(f @ (v * v))
        samples.append(
            [
                i * d.dt / wp,
                i * d.dt,
                wave * field_scale,
                electric * sc.e * d.temperature * d.density,
                (kinetic + electric) * sc.e * d.temperature * d.density,
                float(f.sum() * dv / d.nx - 1),
            ]
        )
        if i % (steps // 24) == 0:
            frames.append((f - equilibrium).T.tolist())
            field.append((e * field_scale).tolist())
            indices.append(i)
        if snapshot and i and i % (steps // 4) == 0 and i < steps:
            snapshot.save([f.tolist(), samples, frames, field, indices, minimum, edge])
    a = np.array(samples)
    drift_energy = float(abs(a[:, 4] - a[0, 4]).max())
    return {
        "model": "vlasov-poisson-1d1v/1",
        "columns": [
            "t_s",
            "omega_p_t",
            "mode_V_m",
            "electric_J_m3",
            "total_J_m3",
            "relative_charge_defect",
        ],
        "samples": samples,
        "phase": frames,
        "field": field,
        "indices": indices,
        "phase_peak": float(np.max(np.abs(frames))),
        "omega_p": wp,
        "thermal_m_s": thermal,
        "length_m": float(length * debye),
        "debye_m": debye,
        "recurrence": float(2 * np.pi / (d.k * dv)),
        "mass_error": float(abs(a[:, 5]).max()),
        "energy_error": drift_energy / float(a[0, 4]),
        "wave_error": drift_energy / float(a[0, 3]),
        "min_f": minimum,
        "edge": edge,
        **fit_mode(a[:, 1], a[:, 2]),
    }
