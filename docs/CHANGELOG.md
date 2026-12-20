# Histórico
M0 aprovado localmente no Windows. Pytest, Vitest, Playwright com API real, Ruff, mypy, ESLint e build passaram. Corrigidas incompatibilidade do navegador de teste e pasta de tipos inicialmente vazia. CI configurada, ainda sem execução remota.
M1 aprovado. Bancada com painéis redimensionáveis, pesquisa, câmera orbital, seleção e layout persistente. Dois testes Playwright passaram após separar carregamento da cena (primeiro teste excedeu 30 s). Build alertou sobre tamanho do pacote 3D.

M2 montagem axial, rotação, posição, grade, duplicação, visibilidade, histórico, JSON e rascunho local. Build e lint passaram. Quatro testes Vitest e três Playwright passaram, após sincronizar o teste com o término da importação.

M3 parcial e núcleo de M4. Integração de catálogos, Pint, parâmetros hipotéticos, solver Boris, reprodução 3D, diagnóstico de trabalho e energia, arquivo com condições iniciais. Sete verificações analíticas no relatório. O teste Playwright cobre conversão, simulação, passo inválido e reabertura de parâmetros. Escopo restante em KNOWN_LIMITATIONS.md.
