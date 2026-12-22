# Revisão do Particle Accelerator Lab 1.2.0

Esta revisão acompanha os itens de REVISAO-1.1.0.md. Os estudos têm domínios de validade próprios. Consulte PHYSICS_MODELS.md para equações e hipóteses e ADVANCED.md para medições.

## O que mudou e como conferir

| Área | Como usar | Evidência |
|---|---|---|
| Circuito CA | Na bancada, inclua uma Fonte CA, um Resistor, um Indutor e um Capacitor. Ajuste os valores nas propriedades. Em Circuito CA e calor escolha Usar ramo em série da bancada e execute. | A montagem conserva os parâmetros ao salvar e reabrir. A transferência recusa componentes ausentes ou ambíguos. A corrente eficaz ficou em 1 A no teste de ressonância. |
| Condução | Mova o controle de tempo para comparar o perfil ao longo da barra e a energia removida nas extremidades. | O perfil estacionário coincidiu com a solução parabólica. O centro atingiu 312,5 K no teste. O resíduo de balanço ficou abaixo de 10⁻⁶ J. |
| Partículas | Em Conjunto de partículas, experimente Reflexão com campos uniformes e uma taxa de colisões entre pares. | A integração verifica o limite clássico e o passo. Os testes conferem a conservação do momento e da energia em colisões e o trabalho com impactos nas paredes. |
| Plasma 3D | Escolha cargas positivas fixas, prótons ou pósitrons. Compare o modo X em 12 e 16 células por eixo. | Em 12 células a deriva superou a tolerância de 2% para espécies móveis. Em 16 ficou abaixo de 1,6% nos casos de referência. A interface indica resolução insuficiente quando os critérios falham. |
| Onda transversal | Abra Onda eletromagnética. Compare os campos, a densidade de corrente, a frequência e a energia. | A frequência foi medida por cruzamentos de zero para três números de onda. O erro caiu com o refinamento temporal. |
| Projetos | Importe um HDF5 do Particle Accelerator Lab Visualize a série e as camadas disponíveis. Reabra separadamente a montagem ou as entradas reconhecidas. | Foi usada uma cópia de um banco de teste da 1.1.0. Uma trajetória retornou a montagem e seis estudos retornaram entradas e séries. Foram lidos potencial 3D, densidade, campo e espaço de fase. Os seis estudos geraram CSV, HDF5 e Markdown. |
| Recuperação | A fila retoma estudos pendentes ao reiniciar o serviço. | O conjunto inclui estados dos geradores aleatórios por espécie. As amostras retomadas coincidiram com as originais para conjunto, plasma 1D e PIC. |
| Grades | Escolha um dos oito modelos, salve um plano com várias partes em pasta confiável e use Participar de grade compartilhada no controlador de cada participante. Abra global.json em Unir resultados. | Duas threads e, em outro teste, dois processos independentes dividiram as partes em uma máquina. A classificação reunida foi igual à integral. Veja ADR/003-shared.md. |

## Validação

A suíte cobre 89 testes Python, nove testes Vitest e 27 fluxos Chromium. Os três fluxos novos também foram executados no Firefox. O painel agrega 48 comparações numéricas, incluindo os 12 casos novos. O benchmark de desempenho compara uma e duas threads. Os comandos estão em TESTING.md.

O teste inicial de gravação do circuito revelou conflito entre o ângulo da impedância e o nome da matriz de espaço de fase. O campo escalar passou a usar phase_deg. O teste de regressão grava e reabre o HDF5 e verifica as quatro colunas da série elétrica.

## O que permanece limitado

- O circuito é um ramo RLC ideal em série. A direção dos encaixes não determina a topologia. A permeabilidade é um multiplicador constante e a condução é axial. Não há solução universal de circuitos arbitrários, magnetização não linear, motores ou propagação de calor tridimensional nas geometrias. Componentes sem modelo dedicado continuam ilustrativos ou usam nós térmicos e cargas CC.
- A mistura de pares é aleatória e homogênea dentro de cada espécie. Não fornece seções de choque reais, poder de frenagem material ou reações. O detector ainda interpola o segmento do passo. PIC é periódico e eletrostático. A onda de Maxwell é um estudo linear separado, não um PIC eletromagnético completo. O calor no ambiente conceitual continua prescrito. Não há estimativa de produção nuclear, ignição ou validação de confinamento.
- A migração reconhece formatos específicos. A leitura de HDF5 não substitui o histórico nem restaura todos os metadados e estados de execução. Importe arquivos confiáveis. Os estudos rápidos sem ponto intermediário repetem o cálculo desde o início.
- A pasta de grades requer bloqueio de arquivos compartilhado entre os participantes. Não foi exercitada em um segundo computador. Não há servidor público, autenticação de terceiros ou certificação de resultados externos.
- A distribuição Windows x64 é local e sem assinatura digital. Não havia certificado de assinatura no repositório pessoal consultado ou remoto Git configurado. A integração contínua foi atualizada, sem execução remota. O ensaio de teclado e foco não constitui certificação de acessibilidade. A revisão de dependências não cobre o sistema operacional e todos os binários nativos.
- O PyInstaller apontou módulos opcionais ausentes, incluindo tzdata, scipy.special._cdflib, pysqlite2, MySQLdb e psycopg2. A aplicação usa sqlite3. Os testes do pacote cobrem os fluxos indicados em TESTING.md.
