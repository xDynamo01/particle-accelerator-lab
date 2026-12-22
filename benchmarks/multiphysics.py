import sys
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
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
    lines = [
        "# Circuitos, motor, calor 3D e PIC eletromagnético",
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
