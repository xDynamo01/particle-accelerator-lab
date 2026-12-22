Execute uv run pytest, uv run ruff check, uv run mypy services, npm run lint, npm test e npm run build. Instale Chromium com npx playwright install chromium e rode npm run e2e. Use portas 5179 e 8019 livres. Documente alterações de modelo com domínio, equações, referência, unidades, tolerância e evidência de teste.
Execução histórica no Windows com 7 testes Pytest, 4 Vitest e 4 Playwright aprovados. Ruff, mypy, ESLint e build passaram. Aviso de tamanho do bundle documentado em PERFORMANCE.md. O script uv run python benchmarks/validate.py confirmou sete comparações adicionais.

Regressão M5 no Windows. uv run pytest -q (20), npm test (6), npm run e2e -- --workers=1 (6), uv run python benchmarks/validate.py (7 comparações), uv run python benchmarks/fields.py (8 comparações). Relatórios reproduzíveis na pasta docs. Para a verificação estática, uv run ruff check, uv run mypy services, npm run lint e npm run build. CI remota não executada.

## Regressão local M8
Comandos na raiz do projeto no Windows. uv run pytest -q (34), npm test (7), npm run e2e (9), uv run ruff check, uv run mypy services, npm run lint, npm run build. Os testes Playwright usam 5189 e 8029 e experiments/e2e.sqlite3. O banco de testes é separado do pessoal. Em CI o workflow também executa uv run python benchmarks/validate.py, uv run python benchmarks/fields.py e uv run python benchmarks/geometry.py. Os três scripts passaram localmente, com 7, 8 e 3 comparações. CI remota não executada.

## Regressão local M11 no Windows
49 testes em uv run pytest -q, 7 em npm test e 12 fluxos Chromium em npm run e2e. Ruff, mypy, ESLint, TypeScript e build aprovados. Verifique a física com uv run python benchmarks/validate.py, benchmarks/fields.py, benchmarks/geometry.py e benchmarks/landau.py usando o mesmo prefixo. Meça o desempenho à parte com uv run python benchmarks/ensembles.py. A CI remota não foi executada.

## Versão 1.0.0 no Windows x64

A regressão local inclui 59 casos em uv run pytest -q, 7 em npm test e 15 fluxos em npm run e2e. Os scripts validate, fields, geometry e landau cobrem 36 comparações numéricas. O relatório ENSEMBLE_BENCHMARKS.md registra os tempos de ensembles.py e a igualdade dos resultados nas duas contagens de threads. Ruff, mypy services, ESLint, tsc e Vite fazem parte da verificação.

O teste test_release.py injeta uma imagem truncada e uma inválida em banco temporário, confirma resposta 409 inclusive na exportação e permite nova gravação. Com tracemalloc mede a diferença de memória Python viva após mais 25 ciclos de codificação e leitura HDF5, depois de 50 ciclos de aquecimento e coleta de lixo. O teto de regressão é 256 KiB. Os testes de navegador verificam rótulos acessíveis, foco por Tab e envio por Enter. A inspeção visual do ambiente conceitual levou ao aumento de precisão no eixo do campo.

O teste do executável usa apps/desktop/smoke.ps1. Ver DESKTOP.md. A auditoria local npm audit e pip-audit não indicou vulnerabilidades conhecidas nas dependências consultadas. Para repetir a auditoria Python após a compilação, use no PowerShell:

```powershell
uv pip freeze --python .venv-release/Scripts/python.exe | Set-Content -Encoding ascii .actual.log
uvx pip-audit --no-deps --disable-pip -r .actual.log
```

Essas verificações não auditam o Windows, o navegador ou todos os componentes nativos. A CI remota não foi executada nesta entrega.

## Revisão 1.0.1 no Windows x64
A suíte inclui 62 casos Python, 8 testes Vitest e 21 fluxos Playwright. O teste de fila cancela uma execução em curso e outra em espera e verifica que só a terceira é gravada. O teste de inspeção altera câmera, plano, opacidade e apresentação sem mudar a coordenada física. A regressão de parâmetros rejeita um arquivo danificado sem substituir o formulário, recupera um rascunho e importa o JSON válido. O teste de captura verifica downloads de PNG e WebM. O script desktop valida também RK4 e os controles de inspeção no pacote extraído.

Um teste inicial de inspeção excedeu o tempo ao localizar a lista de vistas pelo texto completo do rótulo. A reprodução direta confirmou o nome acessível da lista. O controle recebeu rótulo explícito e o teste passou a identificá-lo por função e nome. O Vite emite aviso de tamanho. Os avisos do PyInstaller sobre importações opcionais constam da revisão. Não houve publicação ou execução da CI remota.


## Regressão 1.1.0
Os 74 testes Python e 8 testes Vitest cobrem os modelos e contratos. O Playwright executa 24 fluxos em Chromium. A configuração cria o banco SQLite em test-results por processo de teste. Evite copiar o arquivo durante a execução. Em um ensaio simultâneo com a cópia do banco anterior o SQLite reportou uma tentativa de gravação em modo de leitura. A rede foi retestada com um banco novo. O teste de Helmholtz aguarda o registro final, pois o envio à fila agora devolve o identificador da tarefa. O teste de montagem distingue Emissor e Emissor de feixe. O teste PIC confere os dois canvases após ajustar o nível. Os cinco scripts em benchmarks foram reexecutados, com 36 comparações numéricas e três tamanhos de conjunto.

O ensaio apps/desktop/smoke.ps1 verifica a soma e usa uma extração em diretório novo, um perfil descartável e Chromium com o tráfego da página restrito ao servidor local. Verifica a bancada com RK4, seis estudos, os dois canvases PIC, a leitura dos relatórios, a rejeição de origem externa e o encerramento do processo. Consulte REVISAO-1.1.0.md.


## 1.2.0
Na raiz, execute uv run pytest -q, uv run ruff check, uv run mypy services, npm run lint, npm test e npm run build. Instale os navegadores com npx playwright install chromium firefox. Execute npm run e2e e depois npm run e2e -- physics.spec.ts --browser=firefox, sem sobrepor as portas. Os novos fluxos verificam a série elétrica completa em HDF5, o estudo transversal e os parâmetros vindos das quatro peças da bancada. Para repetir as tabelas use uv run python e cada script de benchmarks, incluindo advanced.py. O painel espera 48 comparações.

O teste de grades força a disputa por partes com barreiras entre participantes em uma mesma máquina. O primeiro cenário usa threads e o segundo processos independentes. A validação de recuperação compara todas as amostras reconstituídas. O teste do pacote com apps/desktop/smoke.ps1 inclui oito estudos, os relatórios e a bancada com RK4 em perfil isolado.


## 1.3.0
A suíte local soma 106 testes Python, nove Vitest e 32 fluxos Chromium. Os três fluxos de physics.spec.ts também são verificados no Firefox. A navegação por teclado percorre os treze formulários de estudos. test_roundtrips.py valida armazenamento, formato de projeto, exportação e grades dos novos modelos. O teste do primeiro circuito inicialmente procurou um identificador isolado em um elemento que incluía também a duração. A verificação passou a localizar o modelo e checar o resultado do ramo, o relatório e a rejeição de uma rede sem fonte.

Execute também uv run python benchmarks/multiphysics.py. Os 60 casos de referência estão em seis arquivos Markdown. O teste de desempenho separado usa benchmarks/ensembles.py. A distribuição é gerada por apps/desktop/build.ps1 e testada por apps/desktop/smoke.ps1. O teste do pacote usa uma tabela sintética identificada como teste de integração, exclusiva da suíte.


## 1.4.0

Use portas 5189 e 8029 livres. Execute os comandos abaixo na raiz após instalar as dependências e os navegadores Chromium e Firefox do Playwright.

```powershell
uv run pytest -q
uv run ruff check
uv run mypy services
npm run lint
npm test
foreach ($case in 'validate','fields','geometry','landau','advanced','multiphysics') {
    uv run python "benchmarks/$case.py"
    if ($LASTEXITCODE) { throw $case }
}
npm run build
npm run e2e
npm run e2e -- physics.spec.ts accessibility.spec.ts advanced.spec.ts --browser=firefox
./apps/desktop/build.ps1 -ReuseWeb
./apps/desktop/smoke.ps1
```

O teste térmico continua o quadro 10 e compara o novo quadro 10 ao quadro 20 original com tolerância relativa de 10⁻¹². Outro caso compara dois volumes com resistência de contato dada pelas meias células. O teste do navegador exporta o HDF5, importa no projeto e inicia um estudo com as 216 temperaturas do quadro. O teste da grade rejeita senha errada, modificação de parte e alteração do agregado. O teste do pacote abre o executável em perfil isolado, restringe o navegador à origem local e testa a bancada, os 17 estudos, relatórios e o recálculo de uma grade.