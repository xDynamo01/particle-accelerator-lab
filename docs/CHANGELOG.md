# Histórico

## 1.5.0

Malha de até 4096 células, terceiro material, contatos, câmaras curvas e importação de série CA. O motor inclui uma variável de memória com dissipação. Os estados de temperatura, tensões e motor podem originar novas execuções. O PIC periódico oferece reconstrução determinística em dois ambientes e seis feixes no modelo eletromagnético. A validação inclui dois processos de cálculo independentes, verificação de acessibilidade e um caminho de assinatura opcional para a distribuição.

## 1.4.0

Malha térmica de dois materiais com conversão de cilindros, retomada de quadros locais e importados, transientes RC com diodos, laços de histerese e PIC 1D com dispersão térmica. Quatro novas grades e 12 comparações adicionais. O controlador verifica resultados com senha de grupo opcional.

## 1.3.0

Novos estudos de circuitos de múltiplas malhas, motor com saturação, condução em bloco, PIC eletromagnético e perda contínua com tabela declarada. O detector usa voo analítico em campos uniformes. Projetos preservam os metadados dos HDF5 importados e aceitam reproduzir entradas reconhecidas. A classificação global aceita recálculo local. O painel reúne 60 comparações numéricas.

## 1.2.0

Estudos RLC com condução 1D e onda eletromagnética linear. PIC com cargas positivas móveis, pares elásticos, reflexão com campos, recuperação por espécie e por malha, importação de camadas HDF5 e execução cooperativa de grades. A validação inclui três fluxos Firefox e doze comparações novas.

## 1.1.0

Ampliamos a biblioteca e acrescentamos rede eletrotérmica, projetos, importação de séries, console e painel científico. A fila agora persiste no disco. O conjunto de partículas ganhou fronteiras, espalhamento opcional e divergência. Novos ambientes executam PIC 3D e grades particionadas. Consulte REVISAO-1.1.0.md.

## Histórico dos marcos
M0 aprovado localmente no Windows. Pytest, Vitest, Playwright com API real, Ruff, mypy, ESLint e build passaram. Corrigidas incompatibilidade do navegador de teste e pasta de tipos inicialmente vazia. CI configurada, ainda sem execução remota.
M1 aprovado. Bancada com painéis redimensionáveis, pesquisa, câmera orbital, seleção e layout persistente. Dois testes Playwright passaram após separar carregamento da cena (primeiro teste excedeu 30 s). Build alertou sobre tamanho do pacote 3D.

M2 montagem axial, rotação, posição, grade, duplicação, visibilidade, histórico, JSON e rascunho local. Build e lint passaram. Quatro testes Vitest e três Playwright passaram, após sincronizar o teste com o término da importação.

M3 parcial e núcleo de M4. Integração de catálogos, Pint, parâmetros hipotéticos, solver Boris, reprodução 3D, diagnóstico de trabalho e energia, arquivo com condições iniciais. Sete verificações analíticas no relatório. O teste Playwright cobre conversão, simulação, passo inválido e reabertura de parâmetros. Escopo restante em KNOWN_LIMITATIONS.md.

M3 concluído no escopo dos critérios de aceitação. Catálogo v2 com nove espécies, 14 famílias, curva de cobre, biblioteca local com perfis hipotéticos, validação dimensional e avisos. Sete testes Python e cinco fluxos Playwright passaram, incluindo reuso, interpolação e persistência. Ver MATERIAL_DATA_SOURCES.md.

M4 concluído para uma partícula clássica em campos uniformes. Referência vetorial por execução, força inicial e erros máximos. A renderização usa a mesma lista XYZ para a linha e a amostra. Passaram 12 Pytest, 5 Vitest, 5 Playwright e 7 comparações analíticas. Sem relatividade ou fronteiras.

M5 concluído no escopo de filamentos. Espira, solenoide de 14 voltas, par de Helmholtz, fontes orientadas, sonda, mapa e acoplamento ao Boris. O primeiro teste da troca de montagem encontrou um controle antigo de corrente duplicado. Chaves distintas no inspetor corrigiram o problema. A regressão cobre troca, reabertura, inversão de corrente, máscara e invalidação. Resultado final local de 20 Pytest, 6 Vitest, 6 Playwright e 15 comparações numéricas aprovadas. Ruff, mypy, ESLint e build passaram, com aviso do Vite sobre tamanho.

M6 concluído. A aba Experimentos contém cinco configurações editáveis de elétrons com hipóteses e critérios de verificação. Cinco testes Python e um fluxo Playwright executaram as cinco configurações. A primeira verificação apontou problemas de importação JSON no teste e de tipagem das peças sem corrente, corrigidos antes de repetir os testes.

M7. Gráficos, histórico SQLite local com imagens HDF5, comparação, relatório e refinamento. Dois testes Python verificaram reexecução após reabrir o banco, leitura integral em HDF5, CSV, relatório e arredondamento. Playwright passou com duas séries, restauração, três downloads e ordem 2,000 para a órbita. Os testes de navegador usam servidores e banco separados.

M8 concluído no escopo do editor geométrico. Câmaras curvas e toroidais, hélices fechadas paramétricas, cenas simples e duplas, integração de segmentos na sonda, na trajetória e no traçador. Verificação da consistência entre fontes arquivadas e montagem. Validação por quadratura independente em três pontos e teste RK4 sobre reta e círculo. Passaram 34 Pytest, 7 Vitest, 9 Playwright e os três relatórios numéricos.

M9 concluído. Quatro testes Python e um fluxo Chromium passaram. O ensaio de três tamanhos confirmou igualdade com uma e duas threads. A execução sequencial por espécie foi mais rápida na máquina local e continua padrão. Ver ENSEMBLE_BENCHMARKS.md.

M10 concluído no escopo Vlasov–Poisson 1D1V. Cinco testes Python, 18 casos de Landau e um fluxo de navegador passaram. Ver PLASMA.md e LANDAU.md.

M11 concluído no domínio de um corpo térmico, uma carga e uma reserva elétrica finita. Ver THERMAL.md. Seis testes Python e um fluxo Chromium validaram balanço, limites, degraus elétricos e eficiência. Arquivos CSV, HDF5 e relatórios Markdown nos três ambientes. Regressão final de 68 testes locais aprovada. O Vite ainda emite aviso de tamanho do pacote principal.

## 1.0.0
M12 adiciona o estudo de hélices e balanços com referência externa e incerteza. M13 inclui lotes, classificação e relatórios automáticos. M14 distribui um controlador com serviço local e preferências. M15 inclui verificação do ZIP extraído, navegação por teclado, tratamento de HDF5 corrompido, análise de memória, auditorias e revisão dos limites científicos.

## 1.0.1
Revisão por requisito em REVISAO-1.0.1.md. Adiciona RK4 uniforme, fila de estudos isolados, cancelamento, estimativa de memória, comparação entre estudos, varredura térmica, arquivos de parâmetros, recuperação de rascunho, projeções, medição, cortes, transparência, vista explodida e exportação PNG e WebM. Corrige preferências inválidas, portas conectadas a mais de uma peça, identificação de solver e documentação desatualizada.
