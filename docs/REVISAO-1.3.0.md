# Particle Accelerator Lab 1.3.0

A revisão aborda as limitações registradas em REVISAO-1.2.0.md. O programa é um laboratório numérico local. Os ensaios verificam os modelos dentro das hipóteses de PHYSICS_MODELS.md e não validam equipamentos reais.

## Roteiro de avaliação

1. Faça uma cópia da pasta de dados da versão anterior. Extraia o novo ZIP em outra pasta, abra Particle Accelerator Lab.exe e mantenha a janela do controlador aberta. O navegador precisa de WebGL 2.
2. Em Redes de circuitos CA, execute o exemplo e confira a tabela central. Cada linha da entrada descreve um ramo. Use a primeira letra R, L, C, V ou I seguida de um identificador, dois nós e um valor positivo em SI. Fontes aceitam também a fase em graus. Reserve o nó 0 para referência. O ambiente aceita até 64 ramos. Circuito CA e calor continua disponível para o estudo em série ligado à bancada.
3. Em Motor CC, altere a escala de saturação e compare corrente de partida, fluxo, velocidade, perdas e trabalho útil. A saturação reversível representa uma hipótese de fluxo da armadura. A carga é viscosa.
4. Em Condução 3D, avance no tempo e mova o plano Z e a superfície de nível. O modelo resolve as três dimensões de um bloco homogêneo com seis faces à temperatura especificada. O pico inicial é um excesso sobre a temperatura das faces. A potência adicional é distribuída na região central.
5. Em PIC eletromagnético, compare os modos X e XYZ com 8, 12 e 16 células por eixo. Confira erro de frequência, deriva de energia e lei de Gauss. A tela mostra cortes e superfícies do módulo do campo magnético em tesla. O estado intermediário é gravado a cada 80 passos.
6. Em Conjunto de partículas, selecione Detector. O tempo de chegada usa o voo analítico entre os eventos. Em Perda em materiais, forneça material, espécie, fonte e pares de energia e poder de frenagem mássico total. A tabela deve ser crescente e cobrir o intervalo. O programa não preenche dados desconhecidos.
7. Em Projetos, importe um HDF5 confiável e selecione Visualizar série. Abra os metadados e use Reproduzir no histórico para calcular uma cópia com o solver atual. A interface compara amostras e camadas numéricas com igualdade estrita. Uma diferença pode refletir versão, ambiente ou alteração do modelo. A operação não substitui o registro anterior.
8. Em Grades de parâmetros, escolha uma execução anterior. Doze modelos aceitam varredura. Após unir partes ou abrir global.json, use Conferir por recálculo local para comparar os pontos. O recálculo é independente de quem forneceu os arquivos.

## Evidências e critérios

| Área | Resultado local |
|---|---|
| Rede em ponte | Sonda a 8 V, perda de 36 W e corrente nula no ramo equilibrado. Rejeição de sistema singular. |
| Motor | Velocidade final de 75 rad/s no caso de referência. Resíduo máximo inferior a 10⁻⁸ J. |
| Difusão | Centro a 303,460311 K diante de 303,451646 K da solução contínua. Erro inferior a 0,009 K. |
| PIC eletromagnético | Com 16 células por eixo e ck/ωp = 1, o erro relativo de frequência foi de 0,94% em X e 2,77% em XYZ. A deriva ficou abaixo de 0,13% nos dois casos. |
| Detector | Comparação com arco circular e com trajetória que atinge uma face e volta ao interior no mesmo passo. |
| Perda em materiais | Integrais constante e logarítmica, rejeição de dados inválidos e de extrapolação. |
| Compatibilidade | Uma cópia de teste da 1.2.0 forneceu uma montagem e oito tipos de estudos. A reprodução dos oito preservou as amostras. Foram verificados os três formatos de exportação dos cinco novos estudos. |
| Regressão | 106 testes Python, nove Vitest, 32 fluxos Chromium e três fluxos adicionais no Firefox. Os seis relatórios com 60 comparações coincidiram byte a byte com as referências. Uma e duas threads produziram os mesmos resultados nos três tamanhos de conjunto. |

Consulte MULTIPHYSICS.md, TESTING.md e SCIENTIFIC_VALIDATION.md para repetir os testes. As auditorias npm e pip-audit do ambiente de distribuição não indicaram vulnerabilidades conhecidas na consulta. Não abrangem todos os componentes nativos, o navegador e o sistema operacional. O PyInstaller informou ausência de tzdata, scipy.special._cdflib, pysqlite2, MySQLdb e psycopg2. O banco local usa sqlite3.

## Limitações que permanecem

- Os estudos novos são especializados. A geometria não gera automaticamente circuitos, volumes térmicos e materiais reais. A análise nodal é linear e senoidal. A lei de fluxo não modela histerese geral. O bloco não resolve geometrias livres ou interfaces de múltiplos materiais. Peças sem equações próprias continuam ilustrativas ou associadas a nós térmicos.
- O PIC eletromagnético foi validado para ondas frias de baixa amplitude, domínio periódico e fundo positivo imóvel. Não é um solver cinético geral de plasma quente ou reativo. Os estudos de colisões e frenagem não determinam seções de choque reais. Não há previsão de produção nuclear, ignição, confinamento ou ganho de fusão.
- A recuperação HDF5 cobre arquivos Particle Accelerator Lab compatíveis, sujeitos a limites de tamanho. A reprodução inicia com os parâmetros salvos, sem retomar um instante arbitrário do arquivo. Os pontos de recuperação internos da fila são separados. Os estudos de cálculo curto reiniciam a partir das entradas.
- Os trabalhadores de grade foram verificados em processos no mesmo computador. Não houve segunda máquina. O recálculo confere resultados, sem autenticar participantes. A pasta deve ser confiável e oferecer bloqueio de arquivos e renomeação atômica.
- A validação foi local no Windows x64. Não havia remoto Git nem certificado de assinatura no repositório pessoal consultado. A versão portátil não tem assinatura digital. CI remota e certificação formal de acessibilidade permanecem externas à verificação local.
