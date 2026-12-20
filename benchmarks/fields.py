"""Generate M5 validation evidence independently of the scene."""

import sys
from pathlib import Path

import numpy as np
from scipy.constants import mu_0
from scipy.integrate import quad_vec

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
from magnetics import Windings
from science import solve

R = 0.591


def source(x=0.0, current=1.0, kind="loop"):
    return {"kind": kind, "p": [x, 0.0, 0.0], "a": [0.0, 0.0, 0.0], "current": current}


def report():
    zero = np.zeros(3)
    single = Windings([source()])
    pair = Windings([source(-R / 2), source(R / 2)])
    opposite = Windings([source(-R / 2), source(R / 2, -1)])
    solenoid = Windings([source(kind="coil")])
    axis_ref = sum(
        mu_0 * 0.501**2 / (2 * (0.501**2 + ((i - 6.5) * 0.088) ** 2) ** 1.5)
        for i in range(14)
    )
    point = np.array([0.25, 0.32, -0.23])

    def integrand(t):
        c, s = R * np.cos(t), R * np.sin(t)
        delta = point - [0, c, s]
        return np.cross([0.0, -s, c], delta) / np.linalg.norm(delta) ** 3

    ref = quad_vec(integrand, 0, 2 * np.pi, epsrel=1e-12)[0] * mu_0 / (4 * np.pi)
    field = single.at(point)

    def position(n):
        result = solve(
            1e-27,
            1e-19,
            [0, 0, 0],
            [1e4, 2e4, 0],
            [0, 0, 0],
            [0, 0, 0],
            1e-5 / n,
            n,
            single,
        )
        return np.array(result["samples"][-1][1:4])

    x, y, z = map(position, [50, 100, 200])
    ratio = np.linalg.norm(x - y) / np.linalg.norm(y - z)
    rows = [
        ("Espira · centro", mu_0 / (2 * R), single.at(zero)[0], 2e-18),
        ("Solenoide · centro", axis_ref, solenoid.at(zero)[0], 2e-17),
        ("Helmholtz · centro", mu_0 / R * (4 / 5) ** 1.5, pair.at(zero)[0], 2e-18),
        ("Correntes opostas · centro", 0, opposite.at(zero)[0], 1e-18),
        *(
            ("Biot–Savart · B" + axis, ref[i], field[i], 1e-16)
            for i, axis in enumerate("xyz")
        ),
        ("Boris · razão de convergência", 4, ratio, 0.04),
    ]
    lines = [
        "# M5 · validação magnética",
        "",
        "Campos em tesla. Correntes de módulo 1 A no vácuo. Eixo X. Espira de raio 0,591 m e par separado por esse raio. Solenoide discreto de 14 voltas de raio 0,501 m com passo 0,088 m. Fora do eixo, quadratura de Biot–Savart em (0,25, 0,32, −0,23) m. A razão adimensional compara diferenças entre posições finais de trajetórias com 50, 100 e 200 passos em 10 µs.",
        "",
        "| Teste | Referência | Calculado | Erro absoluto | Tolerância | Estado |",
        "|---|---:|---:|---:|---:|---|",
    ]
    ok = True
    for name, target, actual, tolerance in rows:
        error = abs(target - actual)
        passed = error <= tolerance
        ok = ok and passed
        lines.append(
            f"| {name} | {target:.10g} | {actual:.10g} | {error:.3g} | {tolerance} | {'Passou' if passed else 'Falhou'} |"
        )
    (root / "docs" / "FIELD_BENCHMARKS.md").write_text(
        "\n".join(lines) + "\n", encoding="utf8"
    )
    return ok


if __name__ == "__main__":
    sys.exit(0 if report() else 1)
