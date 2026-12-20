# Limites do laboratório
Aplicação local de desenvolvimento para desktop. Sem instalador ou garantia para montagem e operação de dispositivos físicos.

## M3
Nove espécies tabeladas, 14 famílias de materiais, oito densidades nominais e Cp(T) documentado para cobre. Propriedades desconhecidas não são inferidas. Editor de perfis hipotéticos com Cp linear em intervalo limitado. Não há modelo de magnetização ou transporte em materiais. Nenhuma hipótese sobre estabilidade de espécies novas.

## M4
Uma partícula clássica independente, v < 0,01 c. Campos externos uniformes constantes. Sem relatividade, colisões, carga espacial ou fronteiras físicas. O marcador 3D e a duração de reprodução são ilustrativos. A referência analítica vale para o problema uniforme.

## M5
Até 24 componentes com corrente prescrita, vácuo, geometrias fixas de filamentos, sem núcleo magnético ou retorno elétrico. O solenoide é uma soma de anéis discretos. Espessura aparente define a máscara de exclusão. A aproximação piora perto do condutor e a precisão relativa pode cair para cancelamentos e pontos muito distantes. A verificação da máscara ocorre nos pontos de cálculo e não detecta interseções contínuas rasantes. Nenhuma simulação de aquecimento, plasma ou confinamento. A sonda mede apenas as bobinas. A trajetória soma também o campo externo. A máscara invalida uma sonda interna e omite amostras inválidas da grade. Os parâmetros numéricos são restrições computacionais, não limites operacionais de equipamentos.

## Persistência e próximas etapas
Máximo de 3000 passos síncronos. Arquivos guardam entradas para regenerar resultados, sem séries HDF5, fila ou histórico SQLite. A sonda e a câmera são controles de visualização temporários. Desfazer abrange a montagem, materiais e correntes. A biblioteca local de perfis é específica do navegador. Os dados dos perfis atribuídos viajam com a montagem. M6 a M15 permanecem fora desta entrega.