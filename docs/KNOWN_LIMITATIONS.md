# Limites do laboratório
Aplicação local com distribuição portátil para Windows x64. Os resultados dos modelos simplificados não validam dispositivos físicos.

## M3
Nove espécies tabeladas, 14 famílias de materiais, oito densidades nominais e Cp(T) documentado para cobre e, na rede térmica, também para alumínio, ferro, níquel e tungstênio. Propriedades desconhecidas não são inferidas. Editor de perfis hipotéticos com Cp linear em intervalo limitado. O circuito CA aceita permeabilidade relativa uniforme e prescrita. Não há modelo geral de magnetização, saturação nem transporte em estruturas heterogêneas. Nenhuma hipótese sobre estabilidade de espécies novas.

## M4
Uma partícula clássica independente, v < 0,01 c. Campos externos uniformes constantes. Sem relatividade, colisões, carga espacial ou fronteiras físicas. O marcador 3D e a duração de reprodução são ilustrativos. A referência analítica vale para o problema uniforme.

## M5
Até 24 componentes com corrente prescrita, vácuo, geometrias fixas de filamentos, sem núcleo magnético ou retorno elétrico. O solenoide é uma soma de anéis discretos. Espessura aparente define a máscara de exclusão. A aproximação piora perto do condutor e a precisão relativa pode cair para cancelamentos e pontos muito distantes. A verificação da máscara ocorre nos pontos de cálculo e não detecta interseções contínuas rasantes. A bancada de bobinas não simula aquecimento, plasma ou confinamento. A sonda mede apenas as bobinas. A trajetória soma também o campo externo. A máscara invalida uma sonda interna e omite amostras inválidas da grade. Os parâmetros numéricos são restrições computacionais, não limites operacionais de equipamentos.

## M6 a M8
Os modelos são educativos e substituem montagem e entradas ao carregar. A inversão da velocidade de um elétron é um resultado de tempo finito. A malha espacial de 32 segmentos por volta tem erro geométrico que não desaparece ao reduzir o passo temporal. O traçado usa somente as bobinas. A cena não simula plasma nem valida confinamento. As câmaras não definem fronteiras de colisão.

O histórico mostra as últimas 100 execuções e armazena as demais localmente sem exclusão automática. A bancada e o refinamento usam fila com pontos de recuperação. Não há coleta automática dos arquivos antigos. A execução inicial limita-se a 3000 passos e o refinamento usa até quatro vezes esse número. A estimativa de Richardson só é apresentada perto da ordem dois para Boris ou quatro para RK4. O JSON da montagem contém entradas. O HDF5 exportado contém resultados e entradas, com leitura de séries numéricas em Projetos. A sonda, a semente e a câmera são temporárias. Os perfis atribuídos acompanham o arquivo.

## M9 a M11
Ambientes independentes da montagem 3D, sem acoplamento implícito. O conjunto do M9 aceita uma ou duas espécies em Ex e Bz prescritos. Não há carga espacial. O M10 resolve o problema eletrostático coletivo em uma coordenada espacial e uma de velocidade, com elétrons sem colisões e íons imóveis. Os testes não validam plasma tridimensional, instabilidades gerais ou fusão. O M11 tem um único corpo de temperatura uniforme e rede elétrica ideal com armazenamento finito. Os limites são parâmetros do estudo, e não classificações de equipamentos. Consulte PLASMA.md, THERMAL.md e ENSEMBLE_BENCHMARKS.md.

Os estudos da interface usam fila local de até oito tarefas. Há um processo de cálculo por vez. As rotas diretas de estudo permanecem síncronas para compatibilidade. Trocar de ambiente durante uma execução não cancela o cálculo. Consulte o histórico após sua conclusão. O navegador guarda o último formulário válido por ambiente. Um rascunho pode ser rejeitado pela validação científica ao executar.

## M12 a M15
O calor externo é dado pelo usuário. Não há modelo de produção de energia nuclear. A varredura cobre corrente ou calor externo e número de hélices no modelo conceitual. O ambiente de grades abrange oito modelos em um eixo de cada vez. A distribuição usa partes manuais ou uma pasta compartilhada com bloqueio de arquivos. A união valida a estrutura e a cobertura, sem autenticar o autor nem repetir os cálculos. Limites de campo são amostrados no círculo central. A incerteza térmica não inclui a validade física da hipótese ou o erro geométrico.

A aplicação portátil foi verificada no Windows x64 local, com Chromium e WebGL de teste. Requer navegador compatível. Distribuição sem assinatura digital. O serviço aceita somente a máquina local e verifica origem no navegador. Outros processos locais têm acesso ao serviço. Use em conta confiável. O teste de retenção de memória cobre alocações Python no arquivo de estudos. Não cobre todas as bibliotecas nativas ou a memória da GPU. A revisão de teclado não é certificação de acessibilidade. O monitor da GPU consulta contadores do Windows sob demanda, sujeitos à disponibilidade no driver.


## Limites históricos da 1.2.0
A análise CA é de ramo único em série. A associação usa uma fonte, um resistor, um indutor e um capacitor selecionados por tipo, com transferência explícita do usuário. A posição das peças não determina a topologia. Os demais componentes ilustrativos permanecem identificados pelo modelo disponível. O perfil térmico calcula condução axial com propriedades constantes. O plasma 3D permanece eletrostático. O estudo transversal é um problema linear separado. A dispersão entre pares e a reflexão não fornecem poder de frenagem de materiais. A importação aceita formatos Particle Accelerator Lab conhecidos de fonte confiável e não recupera metadados arbitrários. A seleção de arquivos compartilhados requer confiança nos participantes. Veja REVISAO-1.2.0.md.


## Situação da 1.3.0
O estudo CA em série continua disponível. O novo ambiente de redes aceita componentes R, L, C e fontes independentes com topologia explícita, no regime senoidal. O motor calcula a saturação reversível da armadura, sem histerese geral. O modelo térmico 3D resolve blocos homogêneos de faces isotérmicas. O PIC eletromagnético foi exercitado com ondas transversais frias em caixa periódica. O detector usa o voo analítico entre eventos. A perda contínua só pode ser estimada com dados fornecidos e permanece separada da trajetória. O cálculo de ganho nuclear continua fora do domínio validado. A leitura HDF5 conserva metadados e permite repetir os estudos reconhecidos com a versão atual. Consulte REVISAO-1.3.0.md para restrições e critérios.


## Situação da 1.4.0

A conversão de geometria aceita envelopes cilíndricos retos. A malha de até 512 células aceita dois materiais constantes e vazios. A resolução pode ocultar peças finas. As propriedades, os circuitos e os contatos devem ser configurados pelo usuário. O transiente cobre RC e diodos ideais de Shockley sob degrau CC. O banco de relés é escalar e separado do motor. O PIC térmico é eletrostático 1D, periódico e sem reações. A versão eletromagnética permanece limitada aos casos frios verificados. Perfis reais de materiais e tabelas de transporte exigem fontes externas.

Somente a malha A/B permite usar um quadro importado como novo estado inicial. A senha opcional autentica os resultados no controlador para o grupo que conhece o segredo. O plano, a pasta e os arquivos importados manualmente precisam ser confiáveis. A verificação multiprocesso local não atesta a semântica de bloqueios de um servidor de arquivos específico. Distribuição local sem assinatura. Consulte REVISAO-1.4.0.md.

## Situação da 1.5.0

O conversor de geometria representa sólidos simplificados e duas famílias de câmaras curvas. As hélices finas e os componentes sem volume térmico conhecido permanecem fora da conversão. A ordem X para uma série CA é uma convenção explícita. Redes arbitrárias exigem ligações informadas. A malha é uniforme, com três materiais constantes. O modelo escalar do motor exige parâmetros fornecidos. O estudo de relés permanece independente. O PIC com dispersão usa seis feixes clássicos em domínio periódico. O escopo exclui previsões nucleares e reações. Arquivos sem estado suficiente continuam limitados à reprodução ou à visualização. A certificação formal, o uso de servidor de arquivos real entre computadores e a assinatura pública dependem de recursos externos. Ver REVISAO-1.5.1.md.
