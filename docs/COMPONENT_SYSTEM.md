# Registro
Cada tipo define nome, categoria, representação, dimensões e portas compatíveis. Uma conexão geométrica não implica interação eletromagnética.
M2 usa catálogo em apps/frontend/src/model.ts e transforma eixos locais por Euler XYZ. Portas de saída +X e entrada -X coincidentes a menos de 1e-7 m e alinhadas são conectadas por geometria. Espiras isoladas não recebem portas. O encaixe move apenas a peça selecionada, uma edição pode desfazer o vínculo. A grade quantiza coordenadas editadas. O arraste adiciona em uma posição automática, sem raycast de colocação. Até 100 instâncias e 50 passos de histórico. Sem teste de colisões ou verificação de diâmetros.

Em M5, loop e coil aceitam current opcional em A. O campo usa as dimensões fixas do registro e o eixo X transformado por Euler XYZ. Cor, material e visibilidade não mudam as fontes. A montagem de Helmholtz é formada por duas instâncias independentes de loop. Ver MAGNETICS.md.
