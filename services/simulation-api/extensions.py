"""Bounded teaching models. Thermal and circuit inputs in SI."""

import numpy as np
from machines import Strict, parse
from pydantic import Field
from scipy import sparse
from scipy.constants import mu_0
from scipy.special import ndtri


class Composite(Strict):
    mask: str = Field(default="AAABBB" * 36, min_length=8, max_length=5000)
    initial: str = Field(default="uniform", max_length=110000)
    pitch: float = Field(default=0.01, ge=0.0001, le=100)
    kc: float = Field(default=5, ge=0.01, le=1000)
    cc: float = Field(default=1.5e6, ge=1000, le=1e8)
    contact: float = Field(default=0, ge=0, le=10)
    ka: float = Field(default=10, ge=0.01, le=1000)
    kb: float = Field(default=1, ge=0.01, le=1000)
    ca: float = Field(default=2e6, ge=1000, le=1e8)
    cb: float = Field(default=1e6, ge=1000, le=1e8)
    power: float = Field(default=8, ge=0, le=1e6)
    ambient: float = Field(default=300, ge=1, le=3000)
    film: float = Field(default=10, ge=0, le=10000)
    duration: float = Field(default=60, ge=0.0001, le=1e6)


def composite(d: Composite):
    mask = "".join(d.mask.split())
    n = round(len(mask) ** (1 / 3))
    if (
        n**3 != len(mask)
        or not 2 <= n <= 16
        or set(mask) - set("ABC.")
        or not set(mask) & set("ABC")
    ):
        raise ValueError(
            "Use um cubo de lado 2 a 16, com A, B, C ou ponto e ao menos um sólido."
        )
    # Text is x-fastest. HDF5 frame axes are x,y,z.
    labels = np.array(list(mask)).reshape((n,) * 3).T
    active = labels != "."
    a = labels[active] == "A"
    if d.power and not a.any():
        raise ValueError("Potência positiva exige ao menos uma célula A.")
    index = np.full(active.shape, -1)
    index[active] = np.arange(len(a))
    groups = labels[active]
    k = np.where(groups == "C", d.kc, np.where(a, d.ka, d.kb))
    cap = np.where(groups == "C", d.cc, np.where(a, d.ca, d.cb)) * d.pitch**3
    power = a * d.power / max(1, a.sum())
    sink = np.zeros(len(a))
    lap = sparse.lil_matrix((len(a), len(a)))
    for i, p in enumerate(np.argwhere(active)):
        for step in np.vstack([np.eye(3, dtype=int), -np.eye(3, dtype=int)]):
            q = p + step
            j = index[tuple(q)] if np.all((q >= 0) & (q < n)) else -1
            if j < 0:
                sink[i] += d.film * d.pitch**2 / (1 + d.film * d.pitch / (2 * k[i]))
            else:
                interface = d.contact if groups[i] != groups[j] else 0.0
                g = 2 * d.pitch / (1 / k[i] + 1 / k[j] + 2 * interface / d.pitch)
                lap[i, i] += g
                lap[i, j] = -g
    field = np.full(active.shape, float(d.ambient))
    if d.initial != "uniform":
        raw = np.array([float(x) for x in d.initial.split()])
        if raw.size != n**3 or not np.all((raw > 0) & (raw <= 1e5)):
            raise ValueError(
                "Quadro inicial incompatível com a malha ou fora de (0, 100000] K."
            )
        field[active] = raw.reshape(field.shape)[active]
    start = field[active] - d.ambient
    state = start.copy()
    dt = d.duration / 80
    solve = sparse.linalg.factorized((lap + sparse.diags(cap / dt + sink)).tocsc())
    frames = []
    samples = []
    removed = 0.0
    for step in range(81):
        if step:
            state = solve(cap / dt * state + power)
            removed += float(sink @ state) * dt
        if step % 4 == 0:
            field[active] = state + d.ambient
            if not np.all((field > 0) & (field <= 1e5)):
                raise ValueError(
                    "Temperatura fora do intervalo numérico. Revise escala e potência."
                )
            stored = float(cap @ (state - start))
            frames.append(field.tolist())
            samples.append(
                [
                    step * dt,
                    float(field[active].max()),
                    stored,
                    removed,
                    stored + removed - d.power * dt * step,
                ]
            )
    error = max(abs(row[4]) for row in samples)
    if error > 1e-6 * max(1, d.power * d.duration, abs(removed)):
        raise ValueError("Balanço térmico impreciso. Revise passo e propriedades.")
    return {
        "model": "composite-fv/1",
        "columns": ["t_s", "peak_K", "stored_J", "removed_J", "balance_J"],
        "samples": samples,
        "thermal": frames,
        "error": error,
        "peak": max(r[1] for r in samples),
    }


class Relay(Strict):
    amplitude: float = Field(default=200, gt=0, le=1e7)
    coercivity: float = Field(default=60, gt=0, le=1e7)
    saturation: float = Field(default=1e5, gt=0, le=1e8)
    bias: float = Field(default=0, ge=-1e7, le=1e7)
    cycles: int = Field(default=2, ge=1, le=12)


def relay(d: Relay):
    # Equal weights. Initially negative saturation, conditioned at the first minimum.
    thresholds = d.coercivity * np.linspace(0.5, 1.5, 41)
    up = np.zeros(len(thresholds), bool)
    rows = []
    heat = 0.0
    for i in range(200 * d.cycles + 1):
        h = d.bias - d.amplitude * np.cos(2 * np.pi * (i % 200) / 200)
        new = np.where(h >= thresholds, True, np.where(h <= -thresholds, False, up))
        if i:
            heat += 2 * mu_0 * d.saturation * thresholds[new != up].sum() / len(up)
        up = new
        m = d.saturation * (2 * up.mean() - 1)
        rows.append([i / 200, h, m, mu_0 * (h + m), heat])
    return {
        "model": "relay-bank/1",
        "samples": rows,
        "columns": ["cycles", "H_A_m", "M_A_m", "B_T", "loss_J_m3"],
        "loss": heat,
    }


class Transient(Strict):
    state: str = Field(default="zero", max_length=600)
    netlist: str = Field(
        default="V1 1 0 1\nR1 1 2 1000\nC1 2 0 1e-6\nD1 2 0 1e-12", max_length=2400
    )
    probe: int = Field(default=2, ge=1, le=64)
    scale: float = Field(default=0.026, ge=0.001, le=1)
    duration: float = Field(default=0.006, gt=1e-10, le=1000)
    steps: int = Field(default=240, ge=10, le=2000)


def transient(d: Transient):
    parts, nodes = parse(d.netlist, transient=True)
    if len(nodes) > 20 or d.probe not in nodes:
        raise ValueError("Use até 20 nós livres e uma sonda existente.")
    size = len(nodes) + sum(name.startswith("V") for name in parts)
    matrix = np.zeros((size, size))
    history = np.zeros_like(matrix)
    rhs = np.zeros(size)
    diodes = []
    j = len(nodes)
    dt = d.duration / d.steps
    for name, (a, b, v, _) in parts.items():
        branch = np.zeros(size)
        if a:
            branch[nodes.index(a)] = 1
        if b:
            branch[nodes.index(b)] = -1
        outer = np.outer(branch, branch)
        match name[0]:
            case "V":
                matrix[:, j] = matrix[j, :] = branch
                rhs[j] = v
                j += 1
            case "I":
                rhs -= v * branch
            case "R":
                matrix += outer / v
            case "C":
                history += outer * v / dt
            case "D":
                diodes.append((branch, v))
    matrix += history
    x = np.zeros(size)
    if d.state != "zero":
        raw = np.array([float(v) for v in d.state.split()])
        if len(raw) != len(nodes) or not np.all(abs(raw) <= 1e9):
            raise ValueError("Informe uma tensão por nó livre em ordem crescente.")
        x[: len(nodes)] = raw
    samples = []
    for i in range(1, d.steps + 1):
        target = rhs + history @ x
        for _ in range(100):
            jac = matrix.copy()
            residual = matrix @ x - target
            total = 0.0
            for branch, v in diodes:
                z = branch @ x / d.scale
                if z > 80:
                    raise ValueError("Polarização fora do intervalo do diodo.")
                current = v * np.expm1(z)
                total += abs(current)
                residual += branch * current
                jac += np.outer(branch, branch) * (v * np.exp(z) / d.scale)
            try:
                delta = np.linalg.solve(jac, residual)
            except np.linalg.LinAlgError as exc:
                raise ValueError("Rede singular. Confira as referências.") from exc
            if np.max(abs(residual)) < 1e-10 and np.max(abs(delta)) < 1e-9:
                break
            x -= delta / max(
                [1.0] + [abs(b @ delta) / (2 * d.scale) for b, _ in diodes]
            )
        else:
            raise ValueError("Sem convergência de Newton. Revise a rede e o passo.")
        samples.append(
            [
                i * dt,
                x[nodes.index(d.probe)],
                total,
                max(abs(residual[: len(nodes)])),
                *x[: len(nodes)],
            ]
        )
    return {
        "model": "rc-diode/1",
        "samples": samples,
        "columns": ["t_s", "probe_V", "sum_abs_diode_A", "kcl_A"]
        + [f"node_{node}_V" for node in nodes],
        "error": max(r[3] for r in samples),
    }


class Pair(Strict):
    offset: int = Field(default=0, ge=0, le=10000)
    ratio: float = Field(default=25, ge=1, le=1e5)
    electron: float = Field(default=0.05, ge=0, le=0.3)
    ion: float = Field(default=0.01, ge=0, le=0.3)
    amplitude: float = Field(default=0.01, ge=0, le=0.1)
    step: float = Field(default=0.04, ge=0.001, le=0.08)
    steps: int = Field(default=400, ge=10, le=2000)
    cells: int = Field(default=64, ge=16, le=128)


def pair(d: Pair):
    """Periodic electrostatic PIC. Time in inverse electron plasma frequencies, length in 1/k."""
    n = d.cells
    dx = 2 * np.pi / n
    count = 32
    base = np.repeat((np.arange(n) + 0.5) * dx, count)
    quantile = ndtri((np.arange(count) + 0.5) / count)
    speeds = np.tile(quantile / quantile.std(), n)
    x = np.array([base + d.amplitude * np.sin(base), base])
    v = np.array([speeds * d.electron, speeds * d.ion])
    charge_mass = np.array([[-1.0], [1 / d.ratio]])
    k = np.fft.rfftfreq(n, 1 / n)
    inverse = np.zeros_like(k, dtype=complex)
    inverse[1:] = 1 / (1j * k[1:])
    if n % 2 == 0:
        inverse[-1] = 0

    def forces():
        u = x / dx
        left = np.floor(u).astype(int)
        f = u - left
        left %= n
        right = (left + 1) % n
        ne, ni = [
            (np.bincount(l, 1 - w, minlength=n) + np.bincount(r, w, minlength=n))
            / count
            for l, r, w in zip(left, right, f, strict=True)
        ]
        field = np.fft.irfft(np.fft.rfft(ni - ne) * inverse, n)
        return charge_mass * ((1 - f) * field[left] + f * field[right]), field

    acceleration, field = forces()
    samples = []
    for i in range(d.steps + d.offset + 1):
        if i:
            v += d.step * 0.5 * acceleration
            x = (x + d.step * v) % (2 * np.pi)
            acceleration, field = forces()
            v += d.step * 0.5 * acceleration
        if i < d.offset:
            continue
        ke, ki = 0.5 * np.mean(v * v, axis=1) * [1, d.ratio]
        samples.append(
            [
                (i - d.offset) * d.step,
                -2 * np.fft.rfft(field)[1].imag / n,
                ke,
                ki,
                ke + ki + 0.5 * np.mean(field**2),
                v[0].mean() + d.ratio * v[1].mean(),
            ]
        )
    drift = max(abs(r[4] - samples[0][4]) for r in samples) / max(samples[0][4], 1e-24)
    return {
        "model": "two-species-pic/1",
        "columns": ["omega_pe_t", "E_sin", "Ke", "Ki", "energy", "momentum"],
        "samples": samples,
        "drift": drift,
    }
