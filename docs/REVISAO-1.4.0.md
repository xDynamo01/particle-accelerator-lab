# Particle Accelerator Lab 1.4.0

O laboratório local para Windows x64 ganhou quatro estudos, retomada térmica e verificação de resultados por grupo. Os exemplos iniciais usam parâmetros didáticos. Os resultados são verificações numéricas dentro das hipóteses de cada modelo. Para consultar as equações e fontes, abra PHYSICS_MODELS.md.

## Instalação e compatibilidade

1. Encerre o controlador antigo e faça uma cópia da pasta de dados. Confira o SHA-256 contra o arquivo recebido de uma fonte confiável. Extraia todo o ZIP em uma pasta nova. Mantenha a versão antiga até verificar seus arquivos.
2. Abra Particle Accelerator Lab.exe e mantenha o controlador aberto. O navegador precisa de WebGL 2. O laboratório usa uma porta local e grava rascunhos no navegador. O histórico fica no SQLite do perfil.
3. O formato dos registros existentes foi mantido. Em uma cópia isolada da base de testes 1.3.0, a reprodução das amostras de rede CA, motor, bloco térmico, PIC eletromagnético e perda contínua coincidiu integralmente. Nenhum banco pessoal foi usado nos testes.

## Como avaliar os estudos

1. Em **Malha térmica A/B**, use o exemplo de 6³ células ou selecione **Gerar malha da bancada**. O conversor ajusta 8³ células à caixa das peças cilíndricas visíveis. Solenoides e espiras ocupam A. Tubos, câmaras cilíndricas, emissores e detectores ocupam B. São envelopes maciços. A tem prioridade em sobreposições. Confira as peças omitidas, o tamanho da célula e a máscara antes de calcular. Uma linha percorre X, as linhas sucessivas percorrem Y e os planos percorrem Z. O ponto representa vazio. A fonte total é dividida pelas células A. Para uma montagem só com B, use potência zero.
2. Informe condutividade, capacidade térmica por volume e convecção. O estado inicial uniform usa a temperatura ambiente. Mova o quadro e o corte Z para inspecionar o campo térmico. Os vazios aparecem à temperatura ambiente. **Continuar deste quadro** preenche o formulário para uma nova execução. Para usar um arquivo, exporte HDF5 e, em Projetos, importe a série, escolha **Visualizar série**, ajuste o quadro e use **Retomar quadro térmico**. O tempo e os contadores de energia recomeçam em zero. O original é preservado.
3. Em **Transiente com diodos**, execute o circuito padrão e compare o resultado após retirar a linha D1. O primeiro valor da sonda corresponde ao fim do primeiro passo. O parâmetro nVT controla a escala exponencial. Faça o refinamento aumentando o número de passos. A rede aceita resistores, capacitores, diodos e fontes independentes em degrau CC. O analisador CA anterior continua disponível para indutores e fasores.
4. Em **Histerese escalar**, compare amplitudes 10, 60 e 200 A/m com os demais parâmetros padrão. Verifique a remanência e a dissipação. A energia inclui todas as inversões após a preparação. ΔM diferente de zero indica um percurso aberto.
5. Em **PIC de duas espécies**, ajuste a dispersão de velocidade de cada população. Zere ambas e use amplitude 0,001 para examinar o limite frio. Compare energia, momento e campo ao variar o passo. A interface avisa quando a deriva supera 2%. Uma deriva baixa por si só não garante precisão da distribuição.
6. Os quatro estudos oferecem histórico, comparação, parâmetros JSON, CSV, HDF5 e relatório. Em **Grades de parâmetros**, use uma execução anterior e confira o objetivo e o diagnóstico antes de escolher um intervalo. Há 16 modelos de grade.

## Grade em pasta compartilhada

Selecione um plano confiável no controlador. Todos os participantes devem usar a mesma versão. A senha opcional de grupo tem pelo menos 12 caracteres. Uma senha em branco seleciona uma pasta aberta separada. O controlador confere a autenticação de partes e agregado. Em caso de divergência, preserve os arquivos para análise e use outra pasta para refazer a execução.

O grupo compartilha a mesma chave. A verificação não identifica pessoas, não cifra arquivos e não autentica o plano escolhido. A importação manual no navegador não verifica a senha. Ao importar global.json, use **Conferir por recálculo local**. A pasta deve oferecer bloqueio de arquivos e renomeação atômica.

## Evidências locais

- 130 testes Python e 12 testes Vitest aprovados. A conversão da cena foi exercitada com translação, rotação, ocultação e sobreposição. A retomada reproduziu o quadro esperado na tolerância definida. A concorrência foi exercitada com dois processos no mesmo Windows, com e sem senha. Os testes rejeitaram senha errada e adulteração de partes e do agregado.
- 37 fluxos Chromium e 14 Firefox aprovados. O percurso por teclado cobre 17 formulários. A inspeção do mapa térmico revelou que extremos próximos podiam receber o mesmo rótulo. A legenda e o nível da superfície passaram a adaptar a precisão ao intervalo.
- 72 comparações numéricas em seis relatórios reproduzidos localmente. Em MULTIPHYSICS.md, o balanço A/B teve resíduo máximo de 1,31 × 10⁻¹² J. O PIC com dispersão térmica teve deriva de energia de 0,0167% no exemplo. O erro absoluto do RC em uma constante de tempo com 500 passos foi de 0,000368 V. A perda de um ciclo saturado foi de 30,1593 J/m³.
- Ruff, mypy, ESLint, compilação TypeScript e Vite passaram. npm audit e pip-audit não indicaram vulnerabilidades conhecidas nos pacotes consultados. A consulta não cobre todos os componentes nativos, o sistema operacional ou o navegador.
- O teste do pacote extraído usa um perfil isolado, com requisições do navegador restritas à origem local. Exercita a bancada, os 17 estudos e relatórios, a rejeição de origem externa e o recálculo de uma grade. O PyInstaller avisou sobre ausência de tzdata, scipy.special._cdflib, pysqlite2, MySQLdb e psycopg2. A aplicação usa sqlite3.

## Limites remanescentes

- A malha aceita duas propriedades de material por região, constantes, e até 512 células. A representação é aproximada e pode perder detalhes e contatos. A geometria não define automaticamente um circuito elétrico. Os modelos de relés e de diodos são idealizados. A histerese não está acoplada à dinâmica do motor.
- O PIC com dispersão térmica é eletrostático 1D e periódico. O PIC eletromagnético continua restrito à validação fria de baixa amplitude. Cinética reativa, seções de choque inferidas e previsão de ignição, produção ou ganho nuclear ficam fora do domínio verificado. Dados experimentais de transporte devem ser fornecidos com procedência.
- Apenas a malha A/B retoma um quadro HDF5 como estado inicial. Nos demais estudos, a reprodução recalcula entradas compatíveis. Os pontos de recuperação internos da fila seguem independentes.
- Não houve segunda máquina, assinatura digital, execução remota de CI ou certificação formal de acessibilidade. Não havia remoto Git configurado nem certificado de assinatura de código no repositório pessoal consultado.

Para repetir as verificações, consulte TESTING.md, SCIENTIFIC_VALIDATION.md e API_REFERENCE.md.