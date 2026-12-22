# Registro
Cada tipo define nome, categoria, representação, dimensões e portas compatíveis. Uma conexão geométrica não implica interação eletromagnética.
M2 usa catálogo em apps/frontend/src/model.ts e transforma eixos locais por Euler XYZ. Portas de saída +X e entrada -X coincidentes a menos de 1e-7 m e alinhadas são conectadas por geometria. Espiras isoladas não recebem portas. O encaixe move apenas a peça selecionada, uma edição pode desfazer o vínculo. A grade quantiza coordenadas editadas. O arraste adiciona em uma posição automática, sem raycast de colocação. Até 100 instâncias e 50 passos de histórico. Sem teste de colisões ou verificação de diâmetros.

Em M5, loop e coil aceitam current opcional em A. O campo usa as dimensões fixas do registro e o eixo X transformado por Euler XYZ. Cor, material e visibilidade não mudam as fontes. A montagem de Helmholtz é formada por duas instâncias independentes de loop. Ver MAGNETICS.md.

## M8
arc e torus são câmaras geométricas e helix é uma fonte fechada. Os três tipos são posicionados e rotacionados livremente e não usam o encaixe axial reto. R entre 0,5 e 3 m, r entre 0,08 e 1 m e no máximo 65% de R. O arco aceita 15–360°. A hélice aceita 3–20 voltas. São domínios do editor, não especificações físicas. O perfil duplo gira a segunda hélice em π/12 em torno de Y. Todas as peças são editáveis separadamente.


## Ampliação 1.1.0
A biblioteca contém 50 definições adicionais em modules.json. A prévia individual usa a geometria da cena. A hierarquia por pai organiza os itens sem mudar suas coordenadas globais. Uma porta opcional habilita um nó térmico e uma carga resistiva independente. Cada nó pode iniciar um contato bidirecional com outro. Os nomes dos dispositivos não implicam uma função física especializada. Confira as hipóteses em PHYSICS_MODELS.md.


## Transferência CA em 1.2.0
A propriedade opcional circuit da peça conserva a tensão e a frequência da fonte, a indutância de referência e a permeabilidade do indutor ou a capacitância do capacitor. O resistor usa a resistência da porta térmica. A transferência explícita copia um componente por tipo em série e mantém os parâmetros independentes da barra. Alterações posteriores na bancada exigem nova transferência. O modelo CC continua separado.


## Modelos de 1.3.0
A topologia do novo estudo de redes vem dos terminais escritos em cada linha. Não se deduz a conectividade pelo encaixe das geometrias. Os modelos de motor e de bloco térmico têm parâmetros independentes da cena e podem ser gravados em Projetos. Uma peça de nome semelhante não aciona implicitamente esses cálculos.
