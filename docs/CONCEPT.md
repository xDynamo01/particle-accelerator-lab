# Particle Accelerator Lab conceitual

Em Ambiente escolha Particle Accelerator Lab conceitual. Os valores iniciais ilustram uma hipótese. Para avaliar uma potência térmica de um modelo externo, informe o valor em W, sua referência, revisão e condições no campo Fonte e uma incerteza relativa entre 0 e 1. Sem referência verificável trate tudo como hipótese. Não se calcula taxa de reação, ignição ou ganho nuclear. A API exige calor explícito, inclusive para zero.

## Campo

O integrador de M8 superpõe segmentos retilíneos em vácuo. A segunda hélice gira π/N sobre Y para N voltas. Amostram-se 96 pontos equidistantes do círculo central e repete-se o primeiro para fechar a curva. A diferença máxima em módulo entre 32 e 64 segmentos por volta mede sensibilidade à resolução. Não é limite rigoroso de erro. O mínimo de 64 segmentos serve ao filtro do estudo e pode omitir extremos entre amostras. O comando 3D substitui a montagem, permite desfazer e transfere somente geometria e corrente. A bancada usa 32 segmentos por volta.

## Balanço estacionário

Para potência de entrada Q, captura c e eficiência η, a saída bruta G = Qcη. A parte não convertida Q − G inclui calor não captado. A conversão respeita [o limite ideal de Carnot](https://energyeducation.ca/encyclopedia/Carnot_efficiency) de 1 − Tfria/Tquente em kelvin. A carga L soma nI²R, criogenia e auxiliares elétricos prescritos. R é a resistência total de cada hélice, independente da geometria por hipótese. A fração L/G fica indefinida quando G é zero. Os extremos G(1 ± u) − L variam apenas Q pela incerteza u. O saldo não inclui transientes, interações com plasma ou perdas omitidas pelo usuário. Verifique a procedência no relatório.

## Varredura e otimização

Em Ambiente escolha Varredura e otimização. Selecione corrente por hélice em A ou potência térmica em W. O campo marcado como grade é substituído pelos valores varridos. Defina os extremos, de 2 a 200 pontos igualmente espaçados e até 400 avaliações. Cada ponto compara uma e duas hélices. O orçamento deve cobrir toda a grade. Pela linearidade do campo no vácuo, o lote reutiliza os campos de 1 A escalados por |I|. A posição zero no CSV identifica uma exclusão por campo baixo ou consumo alto. O objetivo maximiza o saldo inferior ou o mínimo de campo amostrado. Desempates favorecem menor carga, menor valor do eixo e menos hélices. O ótimo vale apenas para a grade estudada. A incerteza do campo aparece separadamente da restrição nominal. O histórico armazena o lote completo, e o relatório Markdown lista todos os candidatos em ordem de classificação.
