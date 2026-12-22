# Plano inicial
Comparar movimento livre e aceleração constante com soluções exatas (erro relativo 1e-10), raio e frequência com erro relativo < 0,001 para |qBdt/m| ≤ 0,05. Em hélice conservar velocidade paralela e energia a 1e-10. Ao dividir dt por dois esperar redução do erro global próxima de quatro. Testar rejeição dimensional e superposição de campos com fontes independentes antes de habilitar bobinas.

Resultados de referência em BENCHMARKS.md. Gerar com uv run python benchmarks/validate.py. A rotina sai com erro se qualquer comparação falhar. A superposição foi verificada em M5.

M5 passou nos testes de superposição, rotação, inversão e exclusão de condutor. FIELD_BENCHMARKS.md registra os valores, erros e tolerâncias das oito comparações magnéticas. Os modelos estão em MAGNETICS.md.

M6 usa apps/frontend/src/presets.json como entrada comum a tests/test_presets.py e ao editor. Verifica resíduo energético relativo abaixo de 1e-10, aceleração, raio, velocidade paralela e mudança de sinal de vₓ. A reflexão de uma partícula em tempo finito não valida confinamento.

## M7 e M8
Em tests/test_analysis.py, a leitura do banco e a reexecução com os parâmetros arquivados preservam as amostras. Os testes reabrem o HDF5 e comparam todos os valores das duas séries, verificam a estrutura CSV e o fim da série, o relatório, o caso de arredondamento e a convergência do círculo. A comparação helicoidal independente usa quadratura adaptativa sobre o fio contínuo, em benchmarks/geometry.py. Os testes em tests/test_geometry.py verificam também máscara, fechamento e traçado em campos conhecidos. Os limites escolhidos não valem automaticamente para outras geometrias ou regiões próximas ao fio.

M9 verifica determinismo com a mesma semente, histograma integrado, perdas por face e trajetória contra o integrador escalar. M10 compara 18 casos contra referências de frequência e amortecimento em LANDAU.md e verifica Gauss em três quadros, mudança de escala SI e deriva energética. M11 integra a EDO por um segundo método e compara o balanço em cada amostra. Ver THERMAL.md.

## Revisão 1.0.1
O teste test_rk4_order_and_compatibility usa o modelo de órbita circular do catálogo de experimentos. Exige erro máximo de posição abaixo de 10⁻⁶ m, ordem entre 3,9 e 4,1 no refinamento e rejeição de bobinas com corrente. O teste test_heat_axis verifica a saída líquida com Q em três pontos, captura 0,8, conversão 0,3 e 500 W de consumo por enrolamento, mais 3.000 W de cargas externas. O teste de ranking compara o mínimo amostrado ao caso independente de grade. Não se infere produção nuclear. Os limites estão em KNOWN_LIMITATIONS.md.


## Versão 1.1.0
A solução manufaturada de Poisson verifica o potencial e as três derivadas com tolerância absoluta de 10⁻¹² no teste. Para os modos X e XYZ o erro de frequência decresce de 8 a 12 e a 16 células por eixo. Na grade fina o teste exige erro abaixo de 2% em X e 5,5% em XYZ, deriva de energia abaixo de 2% e defeito de carga abaixo de 10⁻¹². No caso XYZ em 16 células ω/ωp medido foi aproximadamente 0,94982 e a deriva foi de 1,43%. A aproximação mais grosseira não satisfaz esses limites.

Na rede de dois nós de 100 J/K a 300 K, uma carga de 2 Ω a 10 V fornece 50 W. Em 10 s sem resfriamento externo a soma das temperaturas chega a 605 K, com resíduo máximo inferior a 10⁻⁷ J. O caso de espalhamento preserva energia cinética com tolerância relativa de 10⁻¹² na ausência de campos e perdas.


## 1.2.0
Execute uv run python benchmarks/advanced.py para gerar ADVANCED.md. Há doze comparações adicionais. A frequência do modo transversal é medida na trajetória para três números de onda, com redução do erro em três tamanhos de passo verificada por test_waves.py. No PIC com cargas móveis, 12 células por eixo deram deriva entre 2,4% e 2,6% no modo X. As 16 células reduziram a deriva a menos de 1,6% nos dois casos e o erro de frequência caiu. Os testes mantêm o limite de 2% para a deriva na grade fina. O teste térmico compara todo o perfil estacionário à solução parabólica e confere a potência média das amostras senoidais. test_ensemble.py verifica momento, energia, trabalho e repetibilidade após retorno do ponto de recuperação.


## Versão 1.3.0
MULTIPHYSICS.md apresenta 12 comparações adicionais de tensão, potência, velocidade, energia, temperatura, frequência e lei de Gauss. O refinamento de 8 para 16 intervalos reduz por fator maior que 3,8 o erro central da difusão sem fonte. No PIC eletromagnético verificamos a redução do erro de frequência nas grades 8, 12 e 16 por eixo nos modos X e XYZ. O retorno do estado intermediário deve reproduzir as amostras e os volumes. O detector é verificado contra movimento circular e retorno sob aceleração constante. O modelo de perda é verificado com funções constante e linear, cujas integrais são conhecidas. Essa verificação não atribui propriedades experimentais a um material.


## 1.4.0
MULTIPHYSICS.md inclui 12 verificações adicionais. A célula A isolada de 2 J/K recebe 10 J. No bloco misto mede-se o maior resíduo de energia. No banco de relés compara-se uma oscilação saturada à área analítica e à magnetização remanente. O circuito RC é amostrado em uma constante de tempo com 500 passos e o diodo é conferido pela inversão analítica da corrente. O PIC frio usa amplitude 0,001 e razão de massas 25. O desvio é o máximo em 311 amostras, normalizado pela amplitude. No caso térmico verificam-se momento, deriva e as duas energias iniciais. Os critérios são numéricos e não substituem calibração experimental.