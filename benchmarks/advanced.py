"""Additional dimensioned regression checks for the portable distribution."""

import sys
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
import alternating
import pic
import transverse


def main():
    d = alternating.Circuit(
        frequency=1 / (2 * np.pi * np.sqrt(0.01 * 0.001)), duration=2000
    )
    ac = alternating.simulate(d)
    cases = [
        ("Ressonância · A", ac["amps"], 1.0, 1e-10),
        ("Centro estacionário · K", ac["peak"], 312.5, 1e-6),
        ("Resíduo térmico · J", ac["error"], 0.0, 1e-6),
    ]
    for ratio in [0.01, 1.0, 10.0]:
        em = transverse.simulate(transverse.Wave(ratio=ratio, step=0.025))
        cases.append(
            (
                f"Maxwell ck/ωp = {ratio} · ω/ωp",
                em["omega"],
                np.sqrt(1 + ratio**2),
                0.0004,
            )
        )
    for ions in ("Fixos", "Prótons", "Pósitrons"):
        r = pic.simulate(pic.PIC(cells=16, wave="X", ions=ions))
        cases.extend(
            [
                (f"PIC X · {ions} · ω/ωp", r["omega"], r["reference"], 0.02),
                (f"PIC X · {ions} · deriva", r["drift"], 0.0, 0.02),
            ]
        )
    lines = [
        "# RLC, condução e ondas",
        "",
        "Erros absolutos. PIC com 16 células por eixo. Maxwell com ω Δt = 0,025. RLC em ressonância a 2.000 s.",
        "",
        "| Grandeza | Medição | Referência | Tolerância | Resultado |",
        "|---|---|---|---|---|",
    ]
    for label, x, y, tol in cases:
        result = "Passou" if abs(x - y) < tol else "Falhou"
        lines.append(f"| {label} | {x:.9g} | {y:.9g} | {tol:.2g} | {result} |")
    (root / "docs" / "ADVANCED.md").write_text("\n".join(lines) + "\n", encoding="utf8")
    if not all(abs(x - y) < tol for _, x, y, tol in cases):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
