"""RMS modified nodal analysis and a saturating brushed motor. SI."""

import re

import numpy as np
from pydantic import BaseModel, ConfigDict, Field
from scipy.integrate import solve_ivp


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Mesh(Strict):
    netlist: str = Field(
        default="V1 1 0 10\nR1 1 2 10\nR2 2 0 20\nC1 2 0 0.001",
        min_length=1,
        max_length=2400,
    )
    probe: int = Field(default=2, ge=1, le=64)
    frequency: float = Field(default=50, ge=0.1, le=1e6)
    span: float = Field(default=10, ge=1, le=100)


def parse(text, *, transient=False):
    kinds = "RCVID" if transient else "RLCVI"
    parts = {}
    nodes = set()
    for line in text.splitlines():
        if not line.strip():
            continue
        try:
            name, a, b, val, *extra = line.upper().split()
            kind = name[0]
            x, y = int(a), int(b)
            value = float(val)
            angle = float(extra[0]) if extra else 0
            if (
                not re.fullmatch(rf"[{kinds}][A-Z0-9_]{{0,11}}", name)
                or name in parts
                or len(parts) >= 64
                or x == y
                or min(x, y) < 0
                or max(x, y) > 64
                or len(extra) > int(kind in "VI" and not transient)
                or not -360 <= angle <= 360
                or not 1e-12 <= value <= 1e9
            ):
                raise ValueError
        except ValueError as exc:
            raise ValueError(
                "Revise o ramo, terminais e valor positivo em " + line[:60]
            ) from exc
        nodes.update([x, y])
        parts[name] = (x, y, value, angle)
    if 0 not in nodes or not any(k[0] in "VI" for k in parts):
        raise ValueError("Inclua uma fonte V ou I e o nó de referência 0.")
    return parts, sorted(nodes - {0})


def circuit(d: Mesh) -> dict:
    parts, nodes = parse(d.netlist)
    if d.probe not in nodes:
        raise ValueError("A sonda deve indicar um nó existente diferente de 0.")
    source = [k for k in parts if k.startswith("V")]
    n = len(nodes)
    size = n + len(source)
    incidence = {
        key: np.array([int(a == i) - int(b == i) for i in nodes])
        for key, (a, b, _, _) in parts.items()
    }

    def solve(freq):
        jw = 2j * np.pi * freq
        matrix = np.zeros((size, size), complex)
        rhs = np.zeros(size, complex)
        branch = {}
        for key, (_, _, val, angle) in parts.items():
            r = incidence[key]
            kind = key[0]
            if kind in "VI":
                s = val * np.exp(1j * np.deg2rad(angle))
                if kind == "V":
                    idx = n + source.index(key)
                    matrix[idx, :n] = r
                    matrix[:n, idx] = r
                    rhs[idx] = s
                else:
                    rhs[:n] -= s * r
                    branch[key] = s
            else:
                adm = {"R": 1 / val, "L": 1 / (jw * val), "C": jw * val}[kind]
                matrix[:n, :n] += adm * np.outer(r, r)
                branch[key] = adm
        if np.linalg.cond(matrix) > 1e12:
            raise ValueError(
                "Sistema singular ou mal condicionado. Confira nós flutuantes e fontes redundantes."
            )
        try:
            solution = np.linalg.solve(matrix, rhs)
        except np.linalg.LinAlgError as exc:
            raise ValueError("Não há solução única para esta rede.") from exc
        details = []
        total = 0j
        loss = 0.0
        for key in parts:
            drop = incidence[key] @ solution[:n]
            current = (
                solution[n + source.index(key)]
                if key[0] == "V"
                else branch[key] * (1 if key[0] == "I" else drop)
            )
            power = drop * np.conj(current)
            total += power
            if key[0] == "R":
                loss += power.real
            details.append(
                [
                    key,
                    float(abs(drop)),
                    float(abs(current)),
                    float(power.real),
                    float(power.imag),
                    float(np.angle(current, deg=True)),
                ]
            )
        voltage = solution[nodes.index(d.probe)]
        return [
            float(freq),
            float(abs(voltage)),
            float(np.angle(voltage, deg=True)),
            float(loss),
            float(abs(total)),
            float(max(abs(matrix @ solution - rhs)[:n])),
        ], details

    samples = []
    for i, freq in enumerate(d.frequency * np.geomspace(1 / d.span, d.span, 81)):
        row, details = solve(d.frequency if i == 40 else freq)
        samples.append(row)
        if i == 40:
            branches = details
    return {
        "model": "phasor-mna/1",
        "columns": ["Hz", "probe_V", "angle_deg", "loss_W", "imbalance_VA", "kcl_A"],
        "samples": samples,
        "branches": branches,
        "loss": samples[40][3],
        "error": max(row[5] for row in samples),
        "balance": max(row[4] for row in samples),
    }


class Motor(Strict):
    memory: float = Field(default=0, ge=0, le=1)
    threshold: float = Field(default=0.2, ge=0, le=100)
    relaxation: float = Field(default=0.01, ge=0.0001, le=10)
    start: str = Field(default="rest", max_length=150)
    voltage: float = Field(default=12, ge=-100, le=100)
    resistance: float = Field(default=2, ge=0.1, le=100)
    leakage: float = Field(default=0.005, ge=0.001, le=1)
    magnetic: float = Field(default=0.05, ge=0, le=2)
    knee: float = Field(default=2, ge=0.1, le=100)
    constant: float = Field(default=0.1, ge=0.001, le=1)
    inertia: float = Field(default=0.002, ge=0.0001, le=1)
    friction: float = Field(default=0.001, ge=0.0001, le=1)
    load: float = Field(default=0.002, ge=0, le=1)
    duration: float = Field(default=2, ge=0.01, le=60)


def motor(d: Motor) -> dict:
    initial = np.zeros(7 if d.memory else 5)
    if d.start != "rest":
        values = np.array([float(v) for v in d.start.split()])
        if (
            values.size != 3
            or not np.all(abs(values) <= [1e4, 1e6, 1e4])
            or (not d.memory and values[2])
        ):
            raise ValueError(
                "Estado do motor incompatível. Use corrente, velocidade e fluxo de memória."
            )
        initial[:2] = values[:2]
        if d.memory:
            initial[5] = values[2]

    def rhs(t, y):
        i, w = y[:2]
        ld = d.leakage + d.magnetic * (1 - np.tanh(i / d.knee) ** 2)
        rate = heat = 0.0
        if d.memory:
            gap = i - y[5] / d.memory
            rate = (
                d.memory
                / d.relaxation
                * np.sign(gap)
                * max(abs(gap) - d.threshold, 0.0)
            )
            heat = gap * rate
        return [
            (d.voltage - d.resistance * i - d.constant * w - rate) / ld,
            (d.constant * i - (d.friction + d.load) * w) / d.inertia,
            d.voltage * i,
            d.resistance * i**2 + d.friction * w**2 + heat,
            d.load * w**2,
        ] + ([rate, heat] if d.memory else [])

    t = np.linspace(0, d.duration, 501)
    sol = solve_ivp(
        rhs,
        (0, d.duration),
        initial,
        method="Radau",
        rtol=1e-8,
        atol=1e-11,
        t_eval=t,
    )
    if not sol.success:
        raise ValueError("Falha de integração.")
    i, w, work, loss, useful = sol.y[:5]
    u = i / d.knee
    flux = d.leakage * i + d.magnetic * d.knee * np.tanh(u)
    stored = (
        0.5 * d.leakage * i * i
        + d.magnetic * d.knee**2 * (u * np.tanh(u) - np.logaddexp(u, -u) + np.log(2))
        + 0.5 * d.inertia * w * w
    )
    extra = []
    if d.memory:
        z, hysteresis = sol.y[5:]
        stored += 0.5 * z * z / d.memory
        flux += z
        extra = [z, hysteresis]
    error = work - loss - useful - (stored - stored[0])
    return {
        "model": "motor-memory/1" if d.memory else "motor-flux/1",
        "columns": [
            "t_s",
            "current_A",
            "speed_rad_s",
            "torque_Nm",
            "flux_Wb_turn",
            "input_J",
            "loss_J",
            "shaft_J",
            "stored_J",
            "balance_J",
        ]
        + (["memory_Wb_turn", "hysteresis_J"] if d.memory else []),
        "samples": np.column_stack(
            (t, i, w, d.constant * i, flux, work, loss, useful, stored, error, *extra)
        ).tolist(),
        "error": float(max(abs(error))),
        "output": float(useful[-1]),
        "efficiency": float(useful[-1] / (max(0.0, work[-1]) + stored[0]))
        if work[-1] > 0 or stored[0]
        else 0.0,
    }
