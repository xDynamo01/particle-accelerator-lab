# 003 · Coordenação de grades por arquivo

## Contexto

A bancada trabalha offline. A distribuição de um cálculo entre computadores deve preservar o isolamento da API local e permitir repetir os pontos de uma grade com os mesmos parâmetros.

## Decisão

Cada participante seleciona um plano JSON de até 2 MB no controlador. O serviço valida o modelo e os parâmetros. A identidade do plano inclui todos os campos exceto o índice da parte, e a pasta inclui a versão do programa. O controlador tenta obter um bloqueio exclusivo por parte. No Windows, usa o primeiro byte do arquivo de controle. A existência do arquivo de controle por si só não impede a execução. Uma parte ocupada é pulada. Cada tarefa aceita entra na fila normal da máquina e o resultado é publicado por troca atômica de arquivo no mesmo diretório.

O último participante reúne as partes disponíveis, valida os índices, compara os planos e recalcula as posições. global.json representa uma grade de uma parte para que o leitor existente consiga abri-la. Ao repetir o mesmo plano na mesma pasta, resultados completos são reaproveitados. Use outra pasta para repetir o cálculo integral. Em caso de falha, selecione o plano novamente para preencher partes ausentes.

## Consequências

A pasta precisa oferecer bloqueio exclusivo entre máquinas e renomeação atômica. Evite sincronizadores que mantêm cópias independentes. A pasta é uma fronteira de confiança. A identificação pelo conteúdo separa planos, sem autenticar participantes ou certificar as pontuações. O usuário escolhe cada plano explicitamente. Não há execução de scripts vindos da pasta, varredura permanente de diretórios nem abertura de portas externas. O teste local força duas aquisições simultâneas e compara o resultado reunido com o cálculo integral.
