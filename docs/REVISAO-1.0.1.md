# Revisão de Particle Accelerator Lab 1.0.1

A revisão da 1.0.0 identificou diferenças entre os marcos entregues e o conjunto completo de funcionalidades descritas em SPEC.md. A versão revisada mantém os estudos independentes e amplia a bancada. Os modelos têm domínios restritos. Um teste aprovado de software não valida um dispositivo físico.

## Cobertura por etapa

| Etapa | Verificação e alteração | Evidência local |
|---|---|---|
| M0 | Versões da API, da distribuição e dos projetos npm e Python alinhadas. Contratos anteriores preservados. | test_api.py, testes de compilação e tipos |
| M1 | Recuperação de layout corrompido, câmera ortográfica, quatro vistas, controles de inspeção e foco. | studio.spec.ts, review.spec.ts e accessibility.spec.ts |
| M2 | Detecção de portas ambíguas ao editar e importar, seleção após desfazer, deslocamentos locais e globais e medição entre origens. | model.test.ts e fluxo de montagem |
| M3 | Catálogo e perfis hipotéticos, unidades, avisos e reabertura. Propriedades sem fonte continuam desconhecidas. | catalog.spec.ts e testes Python |
| M4 | RK4 selecionável para campos uniformes. Boris para campos uniformes e bobinas. Velocidade da reprodução separada do passo. | test_analysis.py, review.spec.ts e BENCHMARKS.md |
| M5 | Referências de campo, superposição, máscara e descarte de dados obsoletos. | fields.spec.ts e FIELD_BENCHMARKS.md |
| M6 | Cinco modelos editáveis com execução real e verificações numéricas. | presets.spec.ts e test_presets.py |
| M7 | Identificação do solver, tempo, campo externo e raio quando aplicável. Richardson adaptado à ordem correta. | analysis.spec.ts e test_analysis.py |
| M8 | Geometrias por segmentos, cortes, opacidade e vista explodida. A separação das peças só altera a visualização. | geometry.spec.ts, review.spec.ts e GEOMETRY_BENCHMARKS.md |
| M9 | Comparação de perdas e dispersão espacial, estatísticas por espécie, desempenho e reprodutibilidade. | studies.spec.ts e ENSEMBLE_BENCHMARKS.md |
| M10 | Comparação de frequência, amortecimento e desvios no modelo 1D1V. | studies.spec.ts e LANDAU.md |
| M11 | Comparação de consumo, calor removido, perdas de armazenamento e resíduos. | studies.spec.ts e THERMAL.md |
| M12 | Comparação de campo, consumo e saldo. Validação de limites e hipóteses. | test_concept.py e design.spec.ts |
| M13 | Escolha de eixo entre corrente e entrada térmica, classificação, orçamento e comparação de lotes. | test_sweep.py e review.spec.ts |
| M14 | Controlador local, início de processos isolados no executável e histórico fora do diretório da aplicação. | apps/desktop/smoke.ps1 |
| M15 | Regressão, memória Python, arquivos corrompidos, teclado e dependências. | TESTING.md e test_release.py |

## Como conferir

1. Na bancada, nomeie o experimento e selecione Partícula e telemetria. Escolha RK4 uniforme com as correntes zeradas. Execute, alterne a velocidade e abra Análise para conferir a referência. O integrador rejeita a combinação de RK4 com bobinas ativas.
2. Na barra da cena, abra Inspecionar montagem. Selecione a vista, um plano e a opacidade. Meça da peça ativa até outra peça. A distância é entre origens físicas. Explodir afasta as peças ao longo de X e esconde resultados tridimensionais durante a inspeção. Redefinir vista restaura a apresentação.
3. PNG e WebM capturam o canvas, sem painéis ou áudio. O limite é de 60 s por gravação. O suporte depende de [captureStream](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream) e MediaRecorder no navegador.
4. Em Varredura e otimização, escolha o eixo e os dois extremos. Execute, altere os pontos e repita. Abra Comparar com outro estudo e escolha B. O valor B − A é assinado. Compare apenas casos com hipóteses e condições compatíveis. Use o JSON de parâmetros para repetir em outro perfil. O JSON não armazena resultados.
5. Durante o cálculo de estudos, confira a etapa e o pico de memória observado. Cancelar antes da gravação descarta o cálculo. Consulte ADR/002-jobs.md.

## Pendências em relação ao escopo amplo

- Seções 4 e 5. O catálogo 3D contém nove tipos. Faltam vários módulos elétricos, térmicos e diagnósticos, prévias 3D individuais na biblioteca, hierarquia aninhada, console e perfilador completo. As ligações atuais são axiais e geométricas. Não existe rede multifísica de componentes.
- Seções 6 e 7. O catálogo não cobre todas as propriedades solicitadas em todas as faixas. Materiais personalizados continuam hipotéticos. Os solvers não incluem colisões gerais, plasma 3D ou produção nuclear. A entrada de calor continua prescrita.
- Seção 8. Faltam mapas gerais de potencial, superfícies equipotenciais, campos térmicos espaciais acoplados e algumas camadas de partículas por espécie e energia. As setas de E e velocidade mostram direções normalizadas e módulos numéricos. O corte visual não recalcula o domínio do solver.
- Seções 9 a 12. O histórico e os arquivos de configuração não formam um gerenciador de projetos com múltiplos experimentos, migração universal e importação de resultados HDF5. A comparação de estudos usa indicadores e entradas de duas execuções do mesmo ambiente. Não há divergência angular de feixe calculada. A busca em grade fica restrita ao modelo conceitual. Não há painel único agregando todos os benchmarks.
- Seção 13. A bancada e seu refinamento continuam síncronos. A fila dos cinco estudos é local e não sobrevive ao encerramento. Não há retomada de checkpoints internos, execução distribuída ou monitoramento completo da GPU.
- Seções 14 a 19. A validação é local no Windows x64 com Chromium. Não foi realizada certificação de acessibilidade, assinatura do executável, CI remota ou teste em múltiplos computadores. O Vite ainda alerta sobre o tamanho do pacote principal. As verificações de memória e auditorias têm escopo limitado, descrito em TESTING.md.

## Verificações de entrega

- A regressão local usa 62 casos Python, 8 testes Vitest, 21 fluxos Chromium e quatro scripts com 36 comparações numéricas. Os três tamanhos de conjunto produziram estatísticas iguais com uma e duas threads. Tempos locais constam de ENSEMBLE_BENCHMARKS.md.
- O navegador de teste do executável restringe as requisições da página ao servidor local. O ensaio usa um perfil separado, realiza a simulação RK4 e os cinco estudos, lê relatórios, verifica a rejeição de origem externa e solicita encerramento. Essa verificação não substitui testes em uma máquina limpa ou em outros navegadores.
- O teste de inspeção inicialmente não encontrou o seletor de vista. A correção de rótulo e do seletor foi verificada no navegador. A captura da janela levou ao aumento da área de telemetria. A ação de transferência das hélices fica bloqueada enquanto os dados estiverem alterados ou em cálculo.
- As auditorias npm audit e pip-audit do ambiente de distribuição não apontaram vulnerabilidades conhecidas na consulta. Não abrangem o sistema operacional ou todos os binários nativos. O PyInstaller advertiu sobre módulos como tzdata, scipy.special._cdflib e drivers opcionais pysqlite2, MySQLdb e psycopg2. O uso local é SQLite pelo módulo sqlite3. Os caminhos exercitados no pacote não apresentaram erro de importação.
- A versão portátil não tem assinatura digital. O checksum deve ser comparado com a referência da mesma entrega. Faça backup dos projetos e da pasta de dados antes da troca de versões. A 1.0.1 não exige apagar o histórico anterior.

- Compatibilidade verificada numa cópia do banco de testes gerado pelo executável 1.0.0. A API 1.0.1 reabriu uma trajetória e os cinco estudos, exportou CSV, HDF5 e Markdown dos cinco e reproduziu as amostras da trajetória e da varredura ark-grid/1. Nenhum banco pessoal foi usado nesse ensaio.
