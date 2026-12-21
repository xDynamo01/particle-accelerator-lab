"""Reproduce the local M9 performance comparison."""

import platform
import sys
from pathlib import Path
from statistics import median
from time import perf_counter

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services" / "simulation-api"))
from ensemble import Ensemble, simulate


def example(**overrides):
    return Ensemble.model_validate(
        {
            "first": "e−",
            "second": "p+ / H+",
            "fraction": 0.35,
            "count": 2048,
            "seed": 42,
            "speed": 300000.0,
            "spread": 45000.0,
            "width": 0.065,
            "half": 1.0,
            "electric": 0.0,
            "magnetic": 1e-5,
            "dt": 1e-8,
            "steps": 400,
            "workers": 1,
        }
        | overrides
    )


def main():
    lines = [
        "# M9 · desempenho local",
        "",
        f"{platform.system()} · {platform.machine()} · Python {platform.python_version()} · NumPy {np.__version__}. Mediana de três execuções aquecidas. Medição do solver incluindo diagnósticos, sem HTTP, HDF5 ou renderização. Mesma semente 42 com elétrons e prótons, 400 passos por partícula inicialmente presente. A contagem de perdas pode reduzir o trabalho.",
        "",
        "| Partículas | Uma thread (ms) | Duas threads (ms) | Razão 1 / 2 | Resultados iguais |",
        "|---:|---:|---:|---:|---|",
    ]
    for count in [256, 2048, 16384]:
        times = []
        outputs = []
        for workers in [1, 2]:
            data = example(count=count, workers=workers)
            outputs.append(simulate(data))
            measurements = []
            for _ in range(3):
                start = perf_counter()
                simulate(data)
                measurements.append(perf_counter() - start)
            times.append(1000 * median(measurements))
        if outputs[0] != outputs[1]:
            raise RuntimeError("Resultados divergentes entre threads")
        lines.append(
            f"| {count} | {times[0]:.2f} | {times[1]:.2f} | {times[0] / times[1]:.3f} | Sim |"
        )
    (root / "docs" / "ENSEMBLE_BENCHMARKS.md").write_text(
        "\n".join(lines) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
