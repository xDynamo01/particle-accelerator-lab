# Revisão do Particle Accelerator Lab 1.1.0

Esta entrega amplia a aplicação portátil para Windows x64 com base em SPEC.md e nas pendências de REVISAO-1.0.1.md. Os resultados servem para experimentos numéricos dentro das hipóteses documentadas. Não constituem validação de dispositivos físicos.

## Cobertura e evidências

| Seções da especificação | Entrega | Como foi verificada |
|---|---|---|
| 4 e 5 | Biblioteca com 59 tipos, prévia 3D, árvore lógica, contatos, cargas CC e mapa de temperatura por nó | Montagem de resistor e dissipador, agrupamento, cálculo, gravação e repetição no projeto. Balanço de dois nós verificado em test_coupled.py |
| 6 | Calor específico em cinco sólidos com fonte e intervalo, conversão de massa para capacidade inicial | Comparação a 300 K e rejeição fora do intervalo |
| 7 | Fronteiras absorventes, detector, reflexão ideal, espalhamento aleatório e plasma frio 3D periódico | test_ensemble.py, test_coupled.py e test_pic.py. O caso de voo livre confirma o tempo e a posição do impacto e a conservação de energia após reflexão |
| 8 | Projeções por espécie ou energia, divergência angular RMS, potencial por corte e superfície de nível variável | Testes com e sem espalhamento, controle de nível e inspeção do resultado no Chromium |
| 9 e 10 | Projetos com múltiplas entradas, cópias, controle de revisão, migração do formato v1 de coleções e importação de séries HDF5 | test_projects.py, reabertura da montagem e reprodução da rede. Cópia do banco de teste da 1.0.1 reaberta com uma trajetória e cinco estudos. Os cinco foram exportados em CSV, Markdown e HDF5 |
| 11 e 12 | Grades de um parâmetro para seis modelos, limite de avaliações, classificação com restrições e painel de validação | test_grid.py compara grade integral e partes em ordem inversa, rejeita duplicatas e orçamento excedido. Os seis modos geraram tabelas e três formatos de exportação a partir de execuções de teste |
| 13 | Fila local persistente, recuperação, cancelamento, console com duração e memória e leitura opcional da GPU | test_jobs.py verifica retomada e cancelamento. A consulta local encontrou dois adaptadores. Contadores são do sistema, sem atribuição exclusiva à aplicação |
| 14 a 19 | Divisão dos módulos JavaScript, compilação local e distribuição portátil com checksum | Tipagem, análise estática, testes, comparação numérica, abertura do executável e leitura dos relatórios no navegador |

## Roteiro de uso

1. Extraia o ZIP em uma pasta nova. Execute Particle Accelerator Lab.exe e mantenha o controlador aberto. Para atualizar, primeiro faça uma cópia dos dados e dos arquivos de projeto da versão anterior.
2. Crie uma montagem. Adicione Resistor e Dissipador. No dissipador escolha o resistor em Contato com. Calcule na aba Rede e altere o tempo. Em Projetos crie uma coleção, inclua a bancada e a última rede calculada. A primeira entrada preserva o desenho e a segunda permite repetir o cálculo com as mesmas condições.
3. Em Conjunto de partículas, selecione Detector. A tabela registra a face e o cruzamento. Para reflexão ideal zere E e B. Em Plasma 3D compare os modos X e XYZ em 8, 12 e 16 células por eixo. Use o controle de Z e o nível relativo para examinar os volumes.
4. Após um estudo salvo, abra Grades de parâmetros e use a última execução do modelo. Escolha o intervalo em unidades do estudo. Salve o plano, execute cada parte uma vez e exporte os resultados JSON individuais. Selecione todos em Unir resultados. A coluna Posição indica a ordem global. Um traço identifica pontos excluídos. Use apenas arquivos de origem confiável.
5. Abra Console e desempenho para ver a fila e Validação científica para consultar as tabelas incorporadas na compilação. A validação exibida é uma referência da versão e não executa novamente os testes ao abrir.

## Limites ainda aplicáveis

- Os módulos adicionais compartilham um modelo de nós e cargas. Geometria, agrupamento e encaixe não criam circuitos automaticamente. As funções internas de dispositivos específicos, circuitos CA, transporte térmico contínuo e magnetização geral permanecem fora do modelo. Propriedades sem fonte permanecem desconhecidas.
- A reflexão vale para voo livre. O detector interpola segmentos. O espalhamento isotrópico usa uma taxa prescrita. Não calcula poder de frenagem material, colisões de pares ou reações. PIC é eletrostático, frio e periódico, com íons imóveis. O calor conceitual continua prescrito. Não há previsão de produção nuclear ou validação de confinamento.
- A importação HDF5 aceita séries numéricas dos formatos Particle Accelerator Lab suportados. Não recria a montagem nem todos os volumes do arquivo. A migração cobre esquemas conhecidos. A distribuição de grades ocorre por arquivos, sem orquestrador remoto. A recuperação intermediária cobre trajetórias, refinamentos e grades. Outros cálculos reiniciam a partir das entradas.
- A entrega foi exercitada localmente em Windows x64 com Chromium. Permanecem sem verificação uma segunda máquina, outros navegadores, CI remota e certificação formal de acessibilidade. O executável não tem assinatura digital. Não havia certificado de assinatura no repositório pessoal consultado nem remoto Git configurado.
- O PyInstaller advertiu sobre tzdata, scipy.special._cdflib, pysqlite2, MySQLdb e psycopg2. Os caminhos testados usam SQLite e funcionaram sem esses módulos. As auditorias de dependências npm e Python da distribuição não indicaram vulnerabilidades conhecidas na consulta. Isso não abrange todos os binários nativos, o navegador ou o Windows.


## Verificação local

A suíte inclui 74 casos Python, 8 testes Vitest e 24 fluxos de navegador. As 36 comparações numéricas e o ensaio com 256, 2.048 e 16.384 partículas foram repetidos. Os resultados do conjunto coincidiram com uma e duas threads. O maior módulo JavaScript minificado ficou em 422 kB. Consulte TESTING.md, SCIENTIFIC_VALIDATION.md e PHYSICS_MODELS.md para reproduzir os testes e interpretar as tolerâncias.
