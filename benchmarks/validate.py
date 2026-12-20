"""Regenerate the dimensioned validation table from solver output."""

import sys
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
from science import solve


def sample(e=0, b=0, n=500, parallel=1):
    return np.array(
        solve(1, -1, [0, 0, 0], [2, 0, parallel], [e, 0, 0], [0, 0, b], 6 / n, n)[
            "samples"
        ]
    )


def report():
    free = sample()
    electric = sample(e=3)
    circle = sample(b=2, parallel=0)
    helix = sample(b=2)
    time = free[:, 0]
    phase = np.unwrap(np.arctan2(circle[:, 5], circle[:, 4]))
    radius = np.hypot(circle[:, 1], circle[:, 2] - 1)
    coarse = abs(sample(b=2, n=300)[-1, 1] - np.sin(12))
    fine = abs(sample(b=2, n=600)[-1, 1] - np.sin(12))
    rows = [
        ("Livre, desvio máximo x (m)", 0, max(abs(free[:, 1] - 2 * time)), 1e-10),
        (
            "E, desvio máximo x (m)",
            0,
            max(abs(electric[:, 1] - 2 * time + 1.5 * time**2)),
            1e-10,
        ),
        ("B, raio final (m)", 1, radius[-1], 1e-10),
        ("B, frequência angular (rad/s)", 2, phase[-1] / 6, 0.002),
        ("Hélice, velocidade axial (m/s)", 1, helix[-1, 6], 1e-10),
        ("Hélice, variação máxima de K (J)", 0, max(abs(helix[:, 7] - 2.5)), 1e-10),
        ("Convergência, razão dos erros em x", 4, coarse / fine, 0.05),
    ]
    lines = [
        "# Boris clássico v1 · verificação analítica",
        "",
        "Dados sintéticos em SI para verificar o integrador isolado. Massa 1 kg e carga −1 C, fora dos limites do formulário de partículas. Duração 6 s, 500 passos, posição inicial nula, velocidade (2, 0, 1) m/s com componente axial zero no círculo. E = 3 V/m em X ou B = 2 T em Z, conforme o teste. Convergência compara 300 e 600 passos.",
        "",
        "| Teste | Esperado | Calculado | Erro absoluto | Tolerância | Estado |",
        "|---|---:|---:|---:|---:|---|",
    ]
    ok = True
    for label, target, actual, tolerance in rows:
        error = abs(actual - target)
        state = "Passou" if error <= tolerance else "Falhou"
        ok = ok and state == "Passou"
        lines.append(
            f"| {label} | {target} | {actual:.12g} | {error:.4g} | {tolerance} | {state} |"
        )
    (root / "docs" / "BENCHMARKS.md").write_text(
        "\n".join(lines) + "\n", encoding="utf8"
    )
    return ok


if __name__ == "__main__":
    sys.exit(0 if report() else 1)
