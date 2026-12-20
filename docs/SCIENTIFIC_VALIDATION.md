# Plano inicial
Comparar movimento livre e aceleração constante com soluções exatas (erro relativo 1e-10), raio e frequência com erro relativo < 0,001 para |qBdt/m| ≤ 0,05. Em hélice conservar velocidade paralela e energia a 1e-10. Ao dividir dt por dois esperar redução do erro global próxima de quatro. Testar rejeição dimensional e superposição de campos com fontes independentes antes de habilitar bobinas.

Resultados de referência em BENCHMARKS.md. Gerar com uv run python benchmarks/validate.py. A rotina sai com erro se qualquer comparação falhar. A superposição foi verificada em M5.

M5 passou nos testes de superposição, rotação, inversão e exclusão de condutor. FIELD_BENCHMARKS.md registra os valores, erros e tolerâncias das oito comparações magnéticas. Os modelos estão em MAGNETICS.md.

M6 usa apps/frontend/src/presets.json como entrada comum a tests/test_presets.py e ao editor. Verifica resíduo energético relativo abaixo de 1e-10, aceleração, raio, velocidade paralela e mudança de sinal de vₓ. A reflexão de uma partícula em tempo finito não valida confinamento.
