"""SI-only, prescribed uniform fields. No geometry or material interactions."""

import math

import numpy as np
from magnetics import Windings
from pint import UnitRegistry
from scipy import constants as const

units: UnitRegistry = UnitRegistry()
density_source = "https://physics.nist.gov/PhysRefData/XrayMassCoef/tab1.html"
densities = {
    "Cobre": 8.96,
    "Alumínio": 2.699,
    "Tungstênio": 19.3,
    "Ferro": 7.874,
    "Níquel": 8.902,
    "Grafite": 1.7,
    "Lítio": 0.534,
    "Berílio": 1.848,
    "Aço inoxidável": None,
    "Cerâmica": None,
    "NdFeB": None,
    "SmCo": None,
    "REBCO": None,
    "Polímero": None,
}
species = {
    "e−": ("electron", -1, 0, 0),
    "p+ / H+": ("proton", 1, 1, 1),
    "n": ("neutron", 0, 0, 1),
    "D+": ("deuteron", 1, 1, 2),
    "T+": ("triton", 1, 1, 3),
    "α / He²+": ("alpha particle", 2, 2, 4),
}


def density(value: float, unit: str) -> float:
    if not math.isfinite(value) or value <= 0:
        raise ValueError("Densidade inválida")
    return float(units.Quantity(value, unit).to("kg/m^3").magnitude)


def heat_capacity(temperature: float) -> float:
    """NIST SRD 69, solid copper, Shomate equation in J/(kg K)."""
    if not 298 <= temperature <= 1358:
        raise ValueError("Temperatura fora de 298–1358 K")
    t = temperature / 1000
    return (
        17.72891 + 28.09870 * t - 31.25289 * t**2 + 13.97243 * t**3 + 0.068611 / t**2
    ) / 0.063546


def ion(mass: float, z: int, a: int) -> dict:
    return {
        "mass": mass,
        "charge": const.e,
        "Z": z,
        "A": a,
        "source": "NIST + CODATA 2022 · massa derivada",
    }


def catalog() -> dict:
    return {
        "version": 2,
        "source": density_source,
        "materials": {
            k: density(v, "g/cm^3") if v else None for k, v in densities.items()
        },
        "species": {
            key: {
                "mass": const.value(name + " mass"),
                "charge": charge * const.e,
                "Z": z,
                "A": a,
                "source": "SciPy · CODATA 2022",
            }
            for key, (name, charge, z, a) in species.items()
        }
        | {
            "⁴He⁺": ion(
                const.value("alpha particle mass")
                + const.m_e
                - 54.417760 * const.e / const.c**2,
                2,
                4,
            ),
            "¹²C⁺": ion(
                12 * const.u - const.m_e + 11.26030 * const.e / const.c**2, 6, 12
            ),
            "¹⁶O⁺": ion(
                15.99491461957 * const.u - const.m_e + 13.61805 * const.e / const.c**2,
                8,
                16,
            ),
        },
    }


def lorentz(
    charge: float, velocity: np.ndarray, electric: np.ndarray, magnetic: np.ndarray
) -> np.ndarray:
    return charge * (electric + np.cross(velocity, magnetic))


def uniform_reference(
    values: np.ndarray, mass: float, charge: float, e: np.ndarray, b: np.ndarray
) -> dict:
    """Integrate rotating initial acceleration analytically, including E parallel to B."""
    time = values[:, :1]
    origin, v0 = values[0, 1:4], values[0, 4:7]
    acceleration = lorentz(charge, v0, e, b) / mass
    magnitude = np.linalg.norm(b)
    axis = b / magnitude if magnitude else np.zeros(3)
    parallel = (acceleration @ axis) * axis
    transverse = acceleration - parallel
    tangent = np.cross(transverse, axis)
    angle = time * (charge / mass * magnitude)
    sinc = np.sinc(angle / np.pi)
    cosc = 0.5 * np.sinc(angle / (2 * np.pi)) ** 2
    # (theta - sin(theta)) / theta², avoid cancellation at zero
    third = np.divide(1 - sinc, angle, out=np.zeros_like(angle), where=angle != 0)
    third = np.where(abs(angle) < 1e-3, angle * (1 / 6 - angle**2 / 120), third)
    pos = (
        origin
        + time * v0
        + time**2 * (parallel / 2 + cosc * transverse + third * tangent)
    )
    vel = v0 + time * (parallel + sinc * transverse + angle * cosc * tangent)
    return {
        "max_position_error_m": float(
            np.linalg.norm(pos - values[:, 1:4], axis=1).max()
        ),
        "max_velocity_error_m_s": float(
            np.linalg.norm(vel - values[:, 4:7], axis=1).max()
        ),
        "initial_force_N": (mass * acceleration).tolist(),
    }


def solve(
    mass: float,
    charge: float,
    position: list[float],
    velocity: list[float],
    electric: list[float],
    magnetic: list[float],
    dt: float,
    steps: int,
    windings: Windings | None = None,
    method: str = "boris",
    checkpoint=None,
) -> dict:
    """Symmetric drift–Boris kick–drift. Full-step position and velocity."""
    x = np.array(position, dtype=float)
    v = np.array(velocity, dtype=float)
    e = np.array(electric)
    b = np.array(magnetic)
    h = (charge / mass) * dt / 2
    coils = windings if windings is not None and windings.active else None
    if method not in ("boris", "rk4") or (method == "rk4" and coils is not None):
        raise ValueError("RK4 exige campos uniformes sem bobinas ativas.")
    if coils is not None:
        coils.at(x)

    def acceleration(speed):
        return lorentz(charge, speed, e, b) / mass

    samples = checkpoint.load() if checkpoint else []
    offset = len(samples)
    if offset:
        last = samples.pop()
        x = np.array(last[1:4], dtype=float)
        v = np.array(last[4:7], dtype=float)
        offset -= 1
    for i in range(offset, steps + 1):
        if np.linalg.norm(v) >= 0.01 * const.c:
            raise ValueError("Velocidade fora do domínio clássico adotado (< 0,01 c).")
        samples.append([i * dt, *x, *v, 0.5 * mass * (v @ v)])
        if checkpoint and i > offset and i % 100 == 0:
            checkpoint.save(samples)
        if i == steps:
            break
        local = b
        if coils is not None:
            if dt * np.linalg.norm(v) > 0.02:
                raise ValueError(
                    "Reduza Δt para deslocamento por passo ≤ 0,02 m nas bobinas."
                )
            local = b + coils.at(x + v * (dt / 2))
        t = h * local
        if np.linalg.norm(t) > 0.025:
            raise ValueError("Reduza Δt para |qBΔt/m| ≤ 0,05.")
        if method == "rk4":
            k1 = acceleration(v)
            v2 = v + dt * k1 / 2
            k2 = acceleration(v2)
            v3 = v + dt * k2 / 2
            k3 = acceleration(v3)
            v4 = v + dt * k3
            k4 = acceleration(v4)
            x += dt * (v + 2 * v2 + 2 * v3 + v4) / 6
            v = v + dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6
            continue
        s = 2 * t / (1 + t @ t)
        minus = v + h * e
        prime = minus + np.cross(minus, t)
        updated = minus + np.cross(prime, s) + h * e
        x += 0.5 * dt * (v + updated)
        if coils is not None:
            if dt * np.linalg.norm(updated) > 0.02:
                raise ValueError(
                    "Reduza Δt para deslocamento por passo ≤ 0,02 m nas bobinas."
                )
            coils.at(x)
        v = updated
    values = np.array(samples)
    work = charge * ((values[:, 1:4] - values[0, 1:4]) @ e)
    residual = values[:, 7] - values[0, 7] - work
    return {
        "model": "rk4-uniform/1"
        if method == "rk4"
        else "boris-filaments/1"
        if coils is not None
        else "boris-classical/1",
        "reference": None
        if coils is not None
        else uniform_reference(values, mass, charge, e, b),
        "samples": values.tolist(),
        "max_residual_J": float(np.max(np.abs(residual))),
    }
