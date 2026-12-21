# M9 · desempenho local

Windows · AMD64 · Python 3.11.9 · NumPy 2.4.6. Mediana de três execuções aquecidas. Medição do solver incluindo diagnósticos, sem HTTP, HDF5 ou renderização. Mesma semente 42 com elétrons e prótons, 400 passos por partícula inicialmente presente. A contagem de perdas pode reduzir o trabalho.

| Partículas | Uma thread (ms) | Duas threads (ms) | Razão 1 / 2 | Resultados iguais |
|---:|---:|---:|---:|---|
| 256 | 94.50 | 80.30 | 1.177 | Sim |
| 2048 | 136.39 | 208.97 | 0.653 | Sim |
| 16384 | 415.51 | 407.52 | 1.020 | Sim |
