Execute uv run pytest, uv run ruff check, uv run mypy services, npm run lint, npm test e npm run build. Instale Chromium com npx playwright install chromium e rode npm run e2e. Use portas 5179 e 8019 livres. Documente alterações de modelo com domínio, equações, referência, unidades, tolerância e evidência de teste.
Última execução local no Windows com 7 testes Pytest, 4 Vitest e 4 Playwright aprovados. Ruff, mypy, ESLint e build passaram. Aviso de tamanho do bundle documentado em PERFORMANCE.md. O script uv run python benchmarks/validate.py confirmou sete comparações adicionais.

Regressão M5 no Windows. uv run pytest -q (20), npm test (6), npm run e2e -- --workers=1 (6), uv run python benchmarks/validate.py (7 comparações), uv run python benchmarks/fields.py (8 comparações). Relatórios reproduzíveis na pasta docs. Para a verificação estática, uv run ruff check, uv run mypy services, npm run lint e npm run build. CI remota não executada.

## Regressão local M8
Comandos na raiz do projeto no Windows. uv run pytest -q (34), npm test (7), npm run e2e (9), uv run ruff check, uv run mypy services, npm run lint, npm run build. Os testes Playwright usam 5189 e 8029 e experiments/e2e.sqlite3. O banco de testes é separado do pessoal. Em CI o workflow também executa uv run python benchmarks/validate.py, uv run python benchmarks/fields.py e uv run python benchmarks/geometry.py. Os três scripts passaram localmente, com 7, 8 e 3 comparações. CI remota não executada.

## Regressão local M11 no Windows
49 testes em uv run pytest -q, 7 em npm test e 12 fluxos Chromium em npm run e2e. Ruff, mypy, ESLint, TypeScript e build aprovados. Verifique a física com uv run python benchmarks/validate.py, benchmarks/fields.py, benchmarks/geometry.py e benchmarks/landau.py usando o mesmo prefixo. Meça o desempenho à parte com uv run python benchmarks/ensembles.py. A CI remota não foi executada.
