"""Finite thermal network fed by a prescribed DC bus. SI throughout."""

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator
from scipy.linalg import expm

# NIST WebBook, solid phase Shomate, first interval only.
SOLIDS = {
    "Cobre": (
        "C7440508",
        1358,
        0.063546,
        17.72891,
        28.09870,
        -31.25289,
        13.97243,
        0.068611,
    ),
    "Alumínio": (
        "C7429905",
        933,
        0.0269815385,
        28.08920,
        -5.414849,
        8.560423,
        3.427370,
        -0.277375,
    ),
    "Ferro": (
        "C7439896",
        700,
        0.055845,
        18.42868,
        24.64301,
        -8.913720,
        9.664706,
        -0.012643,
    ),
    "Níquel": (
        "C7440020",
        600,
        0.0586934,
        13.69160,
        82.49509,
        -174.9548,
        161.6011,
        -0.092417,
    ),
    "Tungstênio": (
        "C7440337",
        1900,
        0.18384,
        23.95930,
        2.63968,
        1.25775,
        -0.254642,
        -0.048407,
    ),
}


def capacity(name: str, temperature: float) -> dict:
    if name not in SOLIDS:
        raise ValueError("Cp desconhecido.")
    code, limit, m, a, b, c, d, e = SOLIDS[name]
    if not 298 <= temperature <= limit:
        raise ValueError(f"Faixa documentada de 298 a {limit} K.")
    t = temperature / 1000
    return {
        "cp_J_kgK": (a + b * t + c * t * t + d * t**3 + e / t**2) / m,
        "limit": limit,
        "source": f"https://webbook.nist.gov/cgi/cbook.cgi?ID={code}&Mask=2",
    }


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)


class Node(Strict):
    id: str = Field(min_length=1, max_length=80)
    label: str = Field(min_length=1, max_length=90)
    link: str = Field(default="", max_length=80)
    conductance: float = Field(ge=0, le=1e4)
    cooling: float = Field(ge=0, le=1e4)
    resistance: float = Field(ge=0, le=1e6)
    heat: float = Field(ge=0, le=1e7)
    capacity: float = Field(ge=1, le=1e9)
    temperature: float = Field(gt=0, le=1e4)
    material: str = Field(default="", max_length=60)
    mass: float = Field(ge=0, le=1e6)


class Network(Strict):
    nodes: list[Node] = Field(min_length=1, max_length=100)
    voltage: float = Field(ge=0, le=1e4)
    ambient: float = Field(gt=0, le=1e4)
    duration: float = Field(gt=0, le=1e5)

    @model_validator(mode="after")
    def connections(self):
        ids = {n.id for n in self.nodes}
        if len(ids) != len(self.nodes):
            raise ValueError("Identificadores repetidos.")
        for n in self.nodes:
            if (
                n.link == n.id
                or (n.link and n.link not in ids)
                or bool(n.link) != bool(n.conductance)
            ):
                raise ValueError("Cada contato exige outro nó e condutância positiva.")
            if 0 < n.resistance < 0.001:
                raise ValueError("Resistência fora do domínio.")
        return self


def simulate(data: Network) -> dict:
    nodes = data.nodes
    ids = [n.id for n in nodes]
    size = len(nodes)
    initial = np.array([n.temperature for n in nodes])
    caps = np.array(
        [
            n.mass * capacity(n.material, n.temperature)["cp_J_kgK"]
            if n.mass
            else n.capacity
            for n in nodes
        ]
    )
    currents = np.array(
        [data.voltage / n.resistance if n.resistance else 0.0 for n in nodes]
    )
    power = currents * data.voltage
    thermal = power + np.array([n.heat for n in nodes])
    loss = np.array([n.cooling for n in nodes])
    matrix = np.diag(loss)
    edges = set()
    for i, n in enumerate(nodes):
        if n.link:
            j = ids.index(n.link)
            pair = tuple(sorted((i, j)))
            if pair in edges:
                raise ValueError("Contato térmico duplicado.")
            edges.add(pair)
            v = np.eye(size)[i] - np.eye(size)[j]
            matrix += n.conductance * np.outer(v, v)
    # Integrate temperature, accumulated transfer to ambient and a constant.
    system = np.zeros((size + 2, size + 2))
    system[:size, :size] = -matrix / caps[:, None]
    system[:size, -1] = (thermal + loss * data.ambient) / caps
    system[-2, :size] = loss
    system[-2, -1] = -loss.sum() * data.ambient
    transition = expm(system * data.duration / 100)
    state = np.r_[initial, 0.0, 1.0]
    samples = []
    for i in range(101):
        t = data.duration * i / 100
        if (
            not np.isfinite(state).all()
            or np.max(state[:size]) > 1e5
            or np.min(state[:size]) <= 0
        ):
            raise ValueError("Temperatura fora do domínio do modelo.")
        for n, temp in zip(nodes, state[:size], strict=True):
            if n.mass and not 298 <= temp <= SOLIDS[n.material][1]:
                raise ValueError("A evolução excede a faixa de Cp. Reduza o intervalo.")
        residual = float(
            (state[:size] - initial) @ caps + state[-2] - thermal.sum() * t
        )
        samples.append([t, *state[:size], state[-2], residual])
        state = transition @ state
    return {
        "model": "electrothermal/1",
        "columns": [
            "t_s",
            *[f"T{i + 1}_K" for i in range(size)],
            "ambient_J",
            "residual_J",
        ],
        "samples": np.array(samples).tolist(),
        "currents": currents.tolist(),
        "power": power.tolist(),
        "capacities": caps.tolist(),
        "total_W": float(power.sum()),
        "residual_J": max(abs(row[-1]) for row in samples),
    }
