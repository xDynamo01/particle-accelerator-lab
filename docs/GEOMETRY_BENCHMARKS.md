# M8 · precisão do campo helicoidal

Hélice de 12 voltas, raios de 1,2 m e 0,36 m, corrente de 1 A. A referência é a integração adaptativa do fio contínuo, independente dos segmentos retos. Erro relativo vetorial = norma da diferença dividida pela norma de referência. Critérios nos pontos de teste são erro inferior a 1% com 32 segmentos por volta e razão de erros entre 3,5 e 4,5 ao passar de 32 para 64.

| Ponto XYZ (m) | Norma de referência (T) | Norma com 32 (T) | Erro com 16 | Erro com 32 | Erro com 64 | Razão | Estado |
|---|---:|---:|---:|---:|---:|---:|---|
| [0, 0, 0] | 5.11611155e-07 | 5.11866816e-07 | 0.19769% | 0.04997% | 0.01253% | 3.98892 | Passou |
| [1.2, 0, 0] | 2.11132116e-06 | 2.11223344e-06 | 0.32711% | 0.08004% | 0.01990% | 4.02145 | Passou |
| [0.4, 0.3, 0.2] | 5.07207474e-07 | 5.07440765e-07 | 0.19421% | 0.04908% | 0.01230% | 3.98910 | Passou |
