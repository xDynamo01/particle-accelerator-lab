# M9 · desempenho local

Windows · AMD64 · Python 3.11.9 · NumPy 2.4.6. Mediana de três execuções aquecidas. Medição do solver incluindo diagnósticos, sem HTTP, HDF5 ou renderização. Mesma semente 42 com elétrons e prótons, 400 passos por partícula inicialmente presente. A contagem de perdas pode reduzir o trabalho.

| Partículas | Uma thread (ms) | Duas threads (ms) | Razão 1 / 2 | Resultados iguais |
|---:|---:|---:|---:|---|
| 256 | 83.92 | 83.93 | 1.000 | Sim |
| 2048 | 137.97 | 195.14 | 0.707 | Sim |
| 16384 | 430.33 | 354.27 | 1.215 | Sim |
