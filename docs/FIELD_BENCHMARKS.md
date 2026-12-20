# M5 · validação magnética

Campos em tesla. Correntes de módulo 1 A no vácuo. Eixo X. Espira de raio 0,591 m e par separado por esse raio. Solenoide discreto de 14 voltas de raio 0,501 m com passo 0,088 m. Fora do eixo, quadratura de Biot–Savart em (0,25, 0,32, −0,23) m. A razão adimensional compara diferenças entre posições finais de trajetórias com 50, 100 e 200 passos em 10 µs.

| Teste | Referência | Calculado | Erro absoluto | Tolerância | Estado |
|---|---:|---:|---:|---:|---|
| Espira · centro | 1.063144722e-06 | 1.063144722e-06 | 0 | 2e-18 | Passou |
| Solenoide · centro | 1.1085237e-05 | 1.1085237e-05 | 3.39e-21 | 2e-17 | Passou |
| Helmholtz · centro | 1.521448876e-06 | 1.521448876e-06 | 4.24e-22 | 2e-18 | Passou |
| Correntes opostas · centro | 0 | 0 | 0 | 1e-18 | Passou |
| Biot–Savart · Bx | 7.910047631e-07 | 7.910047631e-07 | 2.12e-22 | 1e-16 | Passou |
| Biot–Savart · By | 3.6389623e-07 | 3.6389623e-07 | 0 | 1e-16 | Passou |
| Biot–Savart · Bz | -2.615504153e-07 | -2.615504153e-07 | 5.29e-23 | 1e-16 | Passou |
| Boris · razão de convergência | 4 | 3.998106433 | 0.00189 | 0.04 | Passou |
