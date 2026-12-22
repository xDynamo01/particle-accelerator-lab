# Contrato v1
GET /api/v1/health retorna status ok, schema_version inteiro 1 e version textual. Alterações incompatíveis exigem nova versão. OpenAPI local em /docs na porta 8019. Erros de validação usam 422.

GET /api/v1/catalog fornece catálogos v1. POST /api/v1/density aceita value positivo e unit em kg/m^3 ou g/cm^3. Retorna kg/m³. POST /api/v1/run recebe mass (kg), charge (C), position (m), velocity (m/s), electric (V/m), magnetic (T), dt (s) e steps (1–3000). Vetores XYZ. Retorna model, max_residual_J e samples nas colunas t, x, y, z, vx, vy, vz, K em SI. Ver modelos Pydantic e /docs para limites. Sem estado no servidor.

Arquivo schema 1 inclui parts, solver, catalog e config. Arquivos antigos somente com parts assumem configuração inicial. Versão incompatível do solver é rejeitada. O catálogo embarcado é referência para espécies conhecidas.

Catálogo v2 com nove espécies e materiais nominais. GET /api/v1/copper?temperature_K=300 devolve cp_J_kgK do cobre sólido e rejeita extrapolação com 422.

M4 adiciona reference com max_position_error_m, max_velocity_error_m_s e initial_force_N para campos uniformes. As coordenadas em samples são as mesmas consumidas pelo marcador e pela polilinha.

## Extensão M5
POST /api/v1/field recebe probe [x,y,z] em m e coils, lista de até 24 fontes. Cada fonte contém kind (loop ou coil), p (m), a (Euler XYZ em radianos) e current (A). A resposta inclui model, probe_T, magnitude_T, min_T, max_T, masked e samples [x,y,z,Bx,By,Bz] em SI. A grade XY tem 19 × 11 pontos centrados na sonda com espaçamento de 0,2 m. A sonda não inclui campos externos.

POST /api/v1/run aceita a mesma lista coils opcional. Com fontes ativas retorna boris-filaments/1 e reference nulo. Sem correntes preserva boris-classical/1. Arquivos anteriores continuam válidos sem current. Valores incompatíveis de catálogo ou solver são rejeitados.

## M7 · histórico
A interface envia experiment como texto JSON com POST /api/v1/run para registrar a execução e receber id. Sem esse campo o cálculo é efêmero. GET /api/v1/runs lista as 100 mais recentes. GET /api/v1/runs/{id} abre uma execução. POST /api/v1/runs/{id}/convergence calcula e armazena o refinamento. GET /api/v1/runs/{id}/export/{csv|h5|md} aceita ?other={id} para incluir B. CSV usa SI e uma coluna de identificação. HDF5 ark-runs/1 tem um grupo por id com samples float64, atributo columns e metadata JSON contendo montagem, parâmetros, versões e diagnósticos. A série de B usa seus próprios tempos, sem extrapolar o fim.

## M8 · geometria
Em coils, kind helix requer shape com major, minor em metros, turns inteiro e arc igual a 360 graus. POST /api/v1/trace aceita coils, probe em m, step em m de 0,001 a 0,02 e steps de 1 a 600 por sentido. Retorna points em m e stops para cada sentido. Não inclui B externo. Entrada ou semente inválida retorna 422. Limite de 64 voltas helicoidais ativas somadas. Modelos antigos de espira e solenoide não requerem shape.

## Estudos v1
POST /api/v1/studies/ensemble, /api/v1/studies/plasma e /api/v1/studies/energy recebem JSON estrito. Consultar parâmetros e limites no OpenAPI da porta 8019. Retornam id, created em UTC, mode, model, inputs, columns, samples e diagnósticos. GET /api/v1/studies?mode=ensemble lista as últimas 100 execuções desse modo. Substitua por plasma ou energy. GET /api/v1/studies/{id} restaura uma execução. GET /api/v1/studies/{id}/export/{fmt} aceita csv, h5 ou md.

O CSV segue as colunas de samples com unidades no cabeçalho. O HDF5 ark-study/1 contém metadata JSON, samples em float64 e os conjuntos adicionais aplicáveis. density[quadro,y,x] em m⁻² para M9. phase[quadro,v,x] é o desvio normalizado da Maxwelliana e field[quadro,x] em V/m para M10. indices em metadata relaciona os quadros às linhas de samples. M11 guarda séries de potências em W, temperatura em K e energias em J.

## M12 a M15
POST /api/v1/studies/concept recebe pelo menos {"heat":40000}. O campo source registra uma hipótese ou referência. O retorno inclui as hélices, amostras de campo em T, diferença de malha, consumo e saldo em W, fração recirculada ou null e os indicadores over e weak. POST /api/v1/studies/sweep recebe por exemplo {"heat":40000,"start":0,"stop":2000,"steps":11,"budget":22}. Uma grade fora do orçamento retorna 422. A posição 0 na coluna rank representa exclusão. Os dois modos usam as mesmas rotas de histórico e exportação. Um HDF5 truncado retorna 409. A porta inicial da distribuição portátil é 8764.

## 1.0.1
POST /api/v1/run admite method igual a boris ou rk4. O padrão continua boris. runtime_s registra tempo do solver. POST /api/v1/jobs/{mode} aceita os parâmetros do estudo e devolve 202 com id. GET /api/v1/jobs/{id} retorna state, peak_mb em MiB e, se aplicável, result com o identificador do estudo ou error. Estados possíveis são queued, running, saving, done, failed e cancelled. DELETE na mesma URL cancela antes de saving. Consulte o estado retornado. Respostas 422 indicam formato ou limites inválidos, 429 indica oito tarefas ativas e 404 indica identificador expirado ou desconhecido. O último histórico de tarefas retém até cem entradas em memória. A coleção de resultados continua no SQLite.

A varredura ark-grid/2 aceita parameter igual a Corrente · A ou Calor · W. No segundo caso current especifica a corrente fixa e a primeira coluna se chama heat_W. heat permanece uma entrada de referência que será substituída pela grade. O leitor mantém compatibilidade com ark-grid/1.


## 1.1.0
GET /api/v1/jobs lista o uso de memória e os estados, inclusive paused durante o encerramento. POST /api/v1/jobs/{mode} também recebe run (inclua experiment), refine (key), network, pic ou grid. Consulte result em runs para run e refine ou studies para os demais. GET /api/v1/gpu consulta o Windows sob demanda.

GET /api/v1/projects retorna id, name e modified. GET /api/v1/projects/{id} devolve o documento. POST /api/v1/projects aceita {"version":2,"name":"Laboratório","entries":[]}. Para atualizar, informe key e revision com o modified recebido. Em caso de 409 recarregue o projeto. POST /api/v1/projects/import/h5 recebe o conteúdo binário e devolve entradas de série sem gravá-las. Limites de 32 MB no arquivo e 16 MB no documento salvo.

POST /api/v1/grid/check valida um plano como {"mode":"concept","base":{"heat":40000},"axis":"current","start":0,"stop":1000,"points":4,"budget":8,"part":1,"parts":2}. Envie cada parte a /api/v1/jobs/grid. POST /api/v1/grid/merge aceita um vetor de objetos com inputs e samples, exige todas as partes distintas e recalcula a classificação. A posição zero indica exclusão. A reunião não verifica a autoria dos resultados.


## 1.2.0
POST /api/v1/jobs/ac aceita os valores padrão com {}. Os campos incluem rms (V), frequency (Hz), resistance (Ω), inductance (H), permeability (relativa), capacitance (F), length (m), area (m²), conductivity (W/m/K), volumetric (J/m³/K), ambient (K), duration (s) e cells. samples registra a série térmica, ac registra tempo, tensão, corrente e potência instantânea. phase_deg é o argumento de Z.

POST /api/v1/jobs/em aceita density (m⁻³), ratio (ck/ωp), amplitude (V/m) e step (ω Δt). omega e reference são normalizadas por wp em rad/s. O modo pic acrescenta ions com Fixos, Prótons ou Pósitrons. O modo ensemble admite pairs em s⁻¹ com padrão zero. A grade ac maximiza o fator de potência, a em maximiza o negativo do erro relativo de frequência. O retorno do importador HDF5 inclui volumes no objeto de série e, quando reconhecida, uma entrada de parâmetros ou montagem. O histórico é preservado.


## 1.3.0
Os modos adicionais aceitam POST /api/v1/jobs/{mode} e usam as rotas de estudos para consulta e exportação.

- mesh recebe netlist, probe, frequency e span. Cada linha contém identificador iniciado por R, L, C, V ou I, nó de origem, nó de destino e valor positivo em SI. Fontes admitem um quinto campo de fase em graus. O nó 0 é referência. Limites de 64 ramos e nós de 0 a 64. A primeira coluna é frequência em Hz.
- motor recebe voltage, resistance, leakage, magnetic, knee, constant, inertia, friction, load e duration, todos em SI.
- box recebe cells, length, width, height, conductivity, volumetric, ambient, initial, power e duration. thermal contém 21 volumes de temperatura em K.
- empic recebe cells, density, ratio, amplitude, step e wave. magnetic contém 17 volumes do módulo de B em T. indices associa volumes e amostras.
- csda requer material, particle, source, upper, lower e values. Cada linha da tabela contém dois números separados por espaço. Limite de 500 pontos em ordem crescente e 16.000 caracteres.

O importador de projetos preserva o objeto metadata das imagens válidas e identifica o formato em format. A reprodução cria uma tarefa a partir das entradas e mantém os dados originais. O recálculo de grades reunidas usa parts = part = 1.


## 1.4.0
POST /api/v1/jobs/{mode} aceita composite, transient, relay e pair. O corpo {} usa os exemplos. Consulte os esquemas estritos em services/simulation-api/extensions.py. A fila devolve 202 e um identificador. Consulte GET /api/v1/jobs/{id} até obter result e GET /api/v1/studies/{result} para recuperar entradas, modelo e séries. A validação dos limites escalares antecede a fila. Erros de topologia e convergência aparecem na tarefa.

- composite aceita mask, initial, pitch, ka, kb, ca, cb, power, ambient, film e duration. Para continuar, copie as entradas e substitua initial pelos valores de thermal[i] separados por espaços em ordem C. Grade em power, film ou kb.
- transient aceita netlist, probe, scale, duration e steps. Grade em duration ou scale. Até 20 nós livres, terra 0 e 64 ramos.
- relay aceita amplitude, coercivity, saturation, bias e cycles. Grade em amplitude ou coercivity.
- pair aceita ratio, electron, ion, amplitude, step, steps e cells. Grade em ratio, electron ou ion.
- A senha da grade pertence ao controlador desktop. O navegador e a API de união manual não autenticam o grupo.

## 1.5.0

As rotas continuam as mesmas. Os novos campos possuem padrões para entradas anteriores.

- composite aceita letras A, B, C e ponto, lado de 2 a 16. kc e cc definem o material C. contact define a resistência superficial entre materiais diferentes. initial admite até 110000 caracteres.
- box.frame aceita profile ou (cells + 1)³ valores em K separados por espaço, com Z variando mais rápido. Máximo de 400000 caracteres.
- motor.memory, threshold e relaxation representam Lh, Ic e τ. motor.start é rest ou três valores em A, rad/s e Wb espira. O modelo motor-memory/1 adiciona memory_Wb_turn e hysteresis_J ao fim da série.
- transient.state aceita zero ou tensões dos nós livres em ordem crescente. A série conserva as quatro colunas originais e acrescenta node_N_V para cada nó livre. O formato anterior não permite retomar as tensões.
- empic.spread vai de 0 a 0,003 em unidades de c por eixo. offset indica quantos passos anteriores devem ser reconstruídos em empic (até 1200) e pair (até 10000). O contador de tempo exibido inicia em zero. O modelo com dispersão é em-beams/1.
- As grades de composite aceitam kc e contact. motor admite memory e threshold. empic admite spread.