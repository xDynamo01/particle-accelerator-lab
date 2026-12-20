# Limites do laboratório
Aplicação local de desenvolvimento para desktop. Sem instalador ou garantia para montagem e operação de dispositivos físicos.

## M3
Nove espécies tabeladas, 14 famílias de materiais, oito densidades nominais e Cp(T) documentado para cobre. Propriedades desconhecidas não são inferidas. Editor de perfis hipotéticos com Cp linear em intervalo limitado. Não há modelo de magnetização ou transporte em materiais. Nenhuma hipótese sobre estabilidade de espécies novas.

## M4
Uma partícula clássica independente, v < 0,01 c. Campos externos uniformes constantes. Sem relatividade, colisões, carga espacial ou fronteiras físicas. O marcador 3D e a duração de reprodução são ilustrativos. A referência analítica vale para o problema uniforme.

## M5
Até 24 componentes com corrente prescrita, vácuo, geometrias fixas de filamentos, sem núcleo magnético ou retorno elétrico. O solenoide é uma soma de anéis discretos. Espessura aparente define a máscara de exclusão. A aproximação piora perto do condutor e a precisão relativa pode cair para cancelamentos e pontos muito distantes. A verificação da máscara ocorre nos pontos de cálculo e não detecta interseções contínuas rasantes. Nenhuma simulação de aquecimento, plasma ou confinamento. A sonda mede apenas as bobinas. A trajetória soma também o campo externo. A máscara invalida uma sonda interna e omite amostras inválidas da grade. Os parâmetros numéricos são restrições computacionais, não limites operacionais de equipamentos.

## M6 a M8
Os modelos são educativos e substituem montagem e entradas ao carregar. A inversão da velocidade de um elétron é um resultado de tempo finito. A malha espacial de 32 segmentos por volta tem erro geométrico que não desaparece ao reduzir o passo temporal. O traçado usa somente as bobinas. Não há validação de confinamento nem simulação de plasma. As câmaras não definem fronteiras de colisão.

O histórico mostra as últimas 100 execuções e armazena as demais localmente sem exclusão automática. Não há fila de processos, cancelamento ou coleta automática de arquivos antigos. A execução inicial limita-se a 3000 passos e o refinamento usa até quatro vezes esse número. A estimativa de Richardson só é apresentada perto da ordem dois. O JSON da montagem contém entradas. O HDF5 exportado contém resultados e entradas, sem importador HDF5 no editor. A sonda, a semente e a câmera são temporárias. Os perfis atribuídos acompanham o arquivo. M9 a M15 não foram implementados.
