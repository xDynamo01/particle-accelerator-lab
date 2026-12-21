# M9 · desempenho local

Windows · AMD64 · Python 3.11.9 · NumPy 2.4.6. Mediana de três execuções aquecidas. Medição do solver incluindo diagnósticos, sem HTTP, HDF5 ou renderização. Mesma semente 42 com elétrons e prótons, 400 passos por partícula inicialmente presente. A contagem de perdas pode reduzir o trabalho.

| Partículas | Uma thread (ms) | Duas threads (ms) | Razão 1 / 2 | Resultados iguais |
|---:|---:|---:|---:|---|
| 256 | 68.57 | 73.87 | 0.928 | Sim |
| 2048 | 111.39 | 180.34 | 0.618 | Sim |
| 16384 | 365.96 | 395.36 | 0.926 | Sim |
