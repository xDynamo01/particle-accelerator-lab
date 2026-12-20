"""Check spatial refinement against continuous Biot-Savart quadrature."""

import sys
from pathlib import Path

import numpy as np
from scipy.constants import mu_0
from scipy.integrate import quad_vec

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
from paths import Segments

coil = {
    "kind": "helix",
    "current": 1.0,
    "p": [0.0, 0.0, 0.0],
    "a": [0.0, 0.0, 0.0],
    "shape": {"major": 1.2, "minor": 0.36, "turns": 12, "arc": 360.0},
}


def reference(point):
    def differential(t):
        r = 1.2 + 0.36 * np.cos(12 * t)
        dr = -0.36 * 12 * np.sin(12 * t)
        c, s = np.cos(t), np.sin(t)
        dl = [dr * c - r * s, 0.36 * 12 * np.cos(12 * t), dr * s + r * c]
        d = point - [r * c, 0.36 * np.sin(12 * t), r * s]
        return np.cross(dl, d) / np.linalg.norm(d) ** 3

    return quad_vec(differential, 0, 2 * np.pi, epsrel=1e-11)[0] * mu_0 / (4 * np.pi)


def report():
    lines = [
        "# M8 · precisão do campo helicoidal",
        "",
        "Hélice de 12 voltas, raios de 1,2 m e 0,36 m, corrente de 1 A. A referência é a integração adaptativa do fio contínuo, independente dos segmentos retos. Erro relativo vetorial = norma da diferença dividida pela norma de referência. Critérios nos pontos de teste são erro inferior a 1% com 32 segmentos por volta e razão de erros entre 3,5 e 4,5 ao passar de 32 para 64.",
        "",
        "| Ponto XYZ (m) | Norma de referência (T) | Norma com 32 (T) | Erro com 16 | Erro com 32 | Erro com 64 | Razão | Estado |",
        "|---|---:|---:|---:|---:|---:|---:|---|",
    ]
    ok = True
    for xyz in [[0, 0, 0], [1.2, 0, 0], [0.4, 0.3, 0.2]]:
        point = np.array(xyz)
        target = reference(point)
        norm = np.linalg.norm(target)
        fields = [
            Segments([coil], n).evaluate(point[None, :])[0][0] for n in (16, 32, 64)
        ]
        errors = [np.linalg.norm(v - target) / norm for v in fields]
        ratio = errors[1] / errors[2]
        passed = errors[1] < 0.01 and 3.5 < ratio < 4.5
        ok = ok and passed
        lines.append(
            f"| {xyz} | {norm:.9g} | {np.linalg.norm(fields[1]):.9g} | {errors[0]:.5%} | {errors[1]:.5%} | {errors[2]:.5%} | {ratio:.5f} | {'Passou' if passed else 'Falhou'} |"
        )
    (root / "docs" / "GEOMETRY_BENCHMARKS.md").write_text(
        "\n".join(lines) + "\n", encoding="utf8"
    )
    return ok


if __name__ == "__main__":
    sys.exit(0 if report() else 1)
