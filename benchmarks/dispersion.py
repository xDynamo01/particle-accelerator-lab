"""Report a finite-spread regression, using the cold limit only as a comparator."""

import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
import volumes


def main():
    lines = [
        "# Dispersão de velocidades no PIC 3D",
        "",
        "Seis feixes simétricos, σ/c de 0,001 por eixo, passo 0,05, modo X e ck/ωp igual a 1. A referência fria mede proximidade ao limite de pequena dispersão. A tabela não valida uma distribuição térmica contínua.",
        "",
        "| Células por eixo | ω/ωp | Distância relativa à referência fria | Deriva relativa | Resíduo de Gauss |",
        "|---|---|---|---|---|",
    ]
    previous = 1.0
    for n in [8, 12, 16]:
        r = volumes.em_pic(volumes.Pulse(cells=n, spread=0.001))
        error = abs(r["omega"] / r["reference"] - 1)
        lines.append(
            f"| {n} | {r['omega']:.8g} | {error:.7g} | {r['drift']:.7g} | {r['error']:.7g} |"
        )
        if not (
            error < min(0.05, previous) and r["drift"] < 1e-4 and r["error"] < 1e-10
        ):
            raise ValueError(f"Rever referência em {n} células: {lines[-1]}")
        previous = error
    (root / "docs" / "DISPERSION.md").write_text(
        "\n".join(lines) + "\n", encoding="utf8"
    )
    print("\n".join(lines[-3:]))


if __name__ == "__main__":
    main()
