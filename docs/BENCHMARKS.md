# Boris clássico v1 · verificação analítica

Dados sintéticos em SI para verificar o integrador isolado. Massa 1 kg e carga −1 C, fora dos limites do formulário de partículas. Duração 6 s, 500 passos, posição inicial nula, velocidade (2, 0, 1) m/s com componente axial zero no círculo. E = 3 V/m em X ou B = 2 T em Z, conforme o teste. Convergência compara 300 e 600 passos.

| Teste | Esperado | Calculado | Erro absoluto | Tolerância | Estado |
|---|---:|---:|---:|---:|---|
| Livre, desvio máximo x (m) | 0 | 1.38555833473e-13 | 1.386e-13 | 1e-10 | Passou |
| E, desvio máximo x (m) | 0 | 1.70530256582e-13 | 1.705e-13 | 1e-10 | Passou |
| B, raio final (m) | 1 | 1 | 1.11e-16 | 1e-10 | Passou |
| B, frequência angular (rad/s) | 2 | 1.99990400829 | 9.599e-05 | 0.002 | Passou |
| Hélice, velocidade axial (m/s) | 1 | 1 | 0 | 1e-10 | Passou |
| Hélice, variação máxima de K (J) | 0 | 4.4408920985e-15 | 4.441e-15 | 1e-10 | Passou |
| Convergência, razão dos erros em x | 4 | 3.99775308955 | 0.002247 | 0.05 | Passou |
