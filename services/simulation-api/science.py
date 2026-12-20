"""SI-only, prescribed uniform fields. No geometry or material interactions."""

import math

import numpy as np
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


def solve(
    mass: float,
    charge: float,
    position: list[float],
    velocity: list[float],
    electric: list[float],
    magnetic: list[float],
    dt: float,
    steps: int,
) -> dict:
    """Symmetric drift–Boris kick–drift. Full-step position and velocity."""
    x = np.array(position, dtype=float)
    v = np.array(velocity, dtype=float)
    e = np.array(electric)
    b = np.array(magnetic)
    h = (charge / mass) * dt / 2
    t = h * b
    if np.linalg.norm(t) > 0.025:
        raise ValueError("Reduza Δt para |qBΔt/m| ≤ 0,05.")
    s = 2 * t / (1 + t @ t)
    samples = []
    for i in range(steps + 1):
        if np.linalg.norm(v) >= 0.01 * const.c:
            raise ValueError("Velocidade fora do domínio clássico adotado (< 0,01 c).")
        samples.append([i * dt, *x, *v, 0.5 * mass * (v @ v)])
        if i == steps:
            break
        minus = v + h * e
        prime = minus + np.cross(minus, t)
        updated = minus + np.cross(prime, s) + h * e
        x += 0.5 * dt * (v + updated)
        v = updated
    values = np.array(samples)
    work = charge * ((values[:, 1:4] - values[0, 1:4]) @ e)
    residual = values[:, 7] - values[0, 7] - work
    return {
        "model": "boris-classical/1",
        "samples": values.tolist(),
        "max_residual_J": float(np.max(np.abs(residual))),
    }
