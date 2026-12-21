"""Numerical stability and independent published targets for weak Landau damping."""

import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
from plasma import Plasma, simulate

TARGETS = {0.3: (1.1598, -0.0126), 0.4: (1.2850, -0.0661), 0.5: (1.4156, -0.1533)}


def settings(**overrides):
    return Plasma.model_validate(
        {
            "density": 1e12,
            "temperature": 1.0,
            "k": 0.5,
            "nx": 32,
            "nv": 128,
            "alpha": 0.001,
            "dt": 0.05,
        }
        | overrides
    )


def main():
    lines = [
        "# M10 · amortecimento linear de Landau",
        "",
        "Referências entre parênteses na [Tabela 1 de Discontinuous Galerkin semi-Lagrangian method for Vlasov-Poisson, ESAIM Proceedings](https://www.esaim-proc.org/articles/proc/pdf/2011/02/proc113215.pdf#page=12). Perturbação 0,001. Janela de ajuste de 6 a 24 em unidades de 1/ωₚ. Frequência e amortecimento em unidades de ωₚ. Limites absolutos de aceitação 0,002 para ω e 0,0007 para γ. A energia é comparada com a energia elétrica inicial da perturbação e deve variar menos de 1,2% dela. Exigimos ainda desvio de massa inferior a 10⁻¹¹ e ajuste com resíduo relativo abaixo de 1%.",
        "",
        "| kλD | Nx × Nv | Δτω | ω ref. | ω medida | Erro ω | γ ref. | γ medido | Erro γ | Δenergia / Uₑ(0) | Erro massa | Estado |",
        "|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|",
    ]
    ok = True
    for k, (w, g) in TARGETS.items():
        for nx, nv, dt in [
            (32, 128, 0.2),
            (32, 128, 0.1),
            (32, 128, 0.05),
            (32, 128, 0.025),
            (32, 64, 0.05),
            (64, 256, 0.05),
        ]:
            r = simulate(settings(k=k, nx=nx, nv=nv, dt=dt))
            ew, eg = abs(r["omega"] - w), abs(r["gamma"] - g)
            passed = (
                ew < 0.002
                and eg < 0.0007
                and r["wave_error"] < 0.012
                and r["mass_error"] < 1e-11
                and r["fit_error"] < 0.01
            )
            ok = ok and passed
            lines.append(
                f"| {k} | {nx} × {nv} | {dt} | {w} | {r['omega']:.7f} | {ew:.3g} | {g} | {r['gamma']:.7f} | {eg:.3g} | {r['wave_error']:.4%} | {r['mass_error']:.3g} | {'Passou' if passed else 'Falhou'} |"
            )
    (root / "docs" / "LANDAU.md").write_text("\n".join(lines) + "\n", encoding="utf8")
    return ok


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
