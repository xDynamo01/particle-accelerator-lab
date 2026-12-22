import sys
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
import extensions as ex
import machines
import volumes


def main():
    net = machines.circuit(
        machines.Mesh(
            netlist="V1 1 0 12\nR1 1 2 4\nR2 2 0 8\nR3 1 3 2\nR4 3 0 4\nR5 2 3 6"
        )
    )
    motor = machines.motor(machines.Motor(duration=10))
    box = volumes.heat(volumes.Box(cells=24))
    ref = 300 + 20 * np.exp(-(np.pi**2) * 100 * 10 / 3e6 * (100 + 0.08**-2 + 0.06**-2))
    cases = [
        ("Ponte · V", net["samples"][40][1], 8, 1e-10),
        ("Perda · W", net["loss"], 36, 1e-10),
        ("Motor · rad/s", motor["samples"][-1][2], 75, 1e-5),
        ("Motor · resíduo J", motor["error"], 0.0, 1e-5),
        ("Bloco · K", box["samples"][-1][1], ref, 0.02),
        ("Bloco · resíduo J", box["error"], 0.0, 1e-7),
    ]
    for wave in ["X", "XYZ"]:
        r = volumes.em_pic(volumes.Pulse(cells=16, wave=wave))
        cases.extend(
            [
                (wave + " · frequência relativa", r["omega"] / np.sqrt(2), 1, 0.03),
                (wave + " · deriva", r["drift"], 0.0, 0.002),
                (wave + " · Gauss", r["error"], 0.0, 1e-10),
            ]
        )
    single = ex.composite(ex.Composite(mask="A.......", film=0, power=1, duration=10))
    mix = ex.composite(ex.Composite())
    closed = ex.relay(ex.Relay(cycles=1))
    rc = ex.transient(
        ex.Transient(
            netlist="V1 1 0 1\nR1 1 2 1000\nC1 2 0 1e-6", duration=0.001, steps=500
        )
    )
    diode = ex.transient(ex.Transient(netlist="I1 0 2 0.001\nD1 2 0 1e-12"))
    warm = ex.pair(ex.Pair())
    cold = np.array(
        ex.pair(ex.Pair(electron=0, ion=0, amplitude=0.001, step=0.02, steps=310))[
            "samples"
        ]
    )
    cases.extend(
        [
            ("Célula isolada · K", single["peak"], 305.0, 1e-9),
            ("Malha A/B · resíduo J", mix["error"], 0.0, 1e-7),
            ("Laço · perda J/m³", closed["loss"], 4 * ex.mu_0 * 1e5 * 60, 1e-9),
            ("Remanência · A/m", closed["samples"][150][2], 1e5, 1e-6),
            ("RC · V", rc["samples"][-1][1], 1 - np.exp(-1), 0.0004),
            ("Diodo · V", diode["samples"][-1][1], 0.026 * np.log1p(1e9), 1e-8),
            ("Diodo · resíduo A", diode["error"], 0.0, 1e-10),
            (
                "PIC frio · erro máximo de E / amplitude",
                np.max(abs(cold[:, 1] / 0.001 - np.cos(np.sqrt(1.04) * cold[:, 0]))),
                0.0,
                0.015,
            ),
            ("PIC térmico · deriva", warm["drift"], 0.0, 0.02),
            (
                "PIC térmico · momento máximo",
                max(abs(r[5]) for r in warm["samples"]),
                0.0,
                1e-10,
            ),
            (
                "Cinética inicial dos elétrons",
                warm["samples"][0][2],
                0.05**2 / 2,
                1e-12,
            ),
            (
                "Cinética inicial dos íons",
                warm["samples"][0][3],
                25 * 0.01**2 / 2,
                1e-12,
            ),
        ]
    )
    lines = [
        "# Circuitos, motor, calor 3D, PIC e histerese",
        "",
        "Erros absolutos. Bloco em 24 intervalos e PIC em 16 células por eixo. Frequência dividida pela referência contínua.",
        "",
        "| Grandeza | Medição | Referência | Tolerância | Resultado |",
        "|---|---|---|---|---|",
    ]
    for label, x, y, tol in cases:
        result = "Passou" if abs(x - y) < tol else "Falhou"
        lines.append(f"| {label} | {x:.9g} | {y:.9g} | {tol:.2g} | {result} |")
    (root / "docs" / "MULTIPHYSICS.md").write_text(
        "\n".join(lines) + "\n", encoding="utf8"
    )
    if not all(abs(x - y) < tol for _, x, y, tol in cases):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
