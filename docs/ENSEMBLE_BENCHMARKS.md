# M9 · desempenho local

Windows · AMD64 · Python 3.11.9 · NumPy 2.4.6. Mediana de três execuções aquecidas. Medição do solver incluindo diagnósticos, sem HTTP, HDF5 ou renderização. Mesma semente 42 com elétrons e prótons, 400 passos por partícula inicialmente presente. A contagem de perdas pode reduzir o trabalho.

| Partículas | Uma thread (ms) | Duas threads (ms) | Razão 1 / 2 | Resultados iguais |
|---:|---:|---:|---:|---|
| 256 | 72.71 | 68.42 | 1.063 | Sim |
| 2048 | 104.97 | 152.41 | 0.689 | Sim |
| 16384 | 294.06 | 320.33 | 0.918 | Sim |
