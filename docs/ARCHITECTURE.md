# Monorepo
apps/frontend edita documentos JSON em SI. Registro de tipos em packages define geometria, portas locais e restrições. Instâncias guardam identificador, tipo, posição em m e rotação XYZ em radianos. Renderização deriva desses dados e nunca integra forças. Vite encaminha /api ao FastAPI de loopback. Pydantic valida as entradas e o núcleo Python recebe vetores NumPy sem depender de HTTP. SQLite para documentos, HDF5 para séries grandes quando necessárias. Separar trabalhos longos em processos antes de ampliar o limite de passos.

O núcleo Python local está em services/simulation-api/science.py e magnetics.py. Eles independem de FastAPI. O contrato HTTP fica em api.py. O frontend deriva a lista física de fontes em Fields.tsx, invalida resultados quando ela muda e mapeia amostras em VectorLayer.tsx e trajectory.ts. O armazenamento atual é JSON e localStorage. SQLite e HDF5 permanecem planejados.

## M6–M8
Os modelos em presets.json são compartilhados pelo editor e pelos testes. archive.py grava metadados e a imagem HDF5 em uma única transação SQLite. O gráfico em Analysis.tsx carrega no máximo duas séries de cada vez. O histórico usa experiments/runs.sqlite3 na raiz ou a variável ARK_DB. Os parâmetros helicoidais seguem da montagem para paths.py por meio do contrato M8. A cena usa centerline.ts nos mesmos pontos de discretização. O traçado é calculado na API e o frontend descarta resultados invalidados por mudanças de fontes.

## Estudos
Studies.tsx é carregado sob demanda pelo seletor de ambiente. studies.py valida as requisições com os modelos de entrada de ensemble.py, plasma.py e energy.py. As funções simulate são independentes de HTTP e de persistência. A tabela studies separa resultados com esquemas de colunas diferentes da tabela runs antiga. A imagem HDF5 é gravada em uma transação SQLite. Os estudos preservam entradas, identificador e versão do modelo, NumPy, SciPy e hora UTC. Não se misturam séries com semântica distinta no comparador do M7.

## Balanço e distribuição
concept.py usa o campo em segmentos de paths.py e um balanço estacionário separado do modelo transitório. sweep.py reusa o cálculo por unidade de corrente e classifica os candidatos sujeitos às restrições. O controlador em apps/desktop inicia a mesma aplicação ASGI com recursos estáticos e banco do perfil. Consulte CONCEPT.md e DESKTOP.md.


## 1.1.0
A montagem serializa a hierarquia lógica e portas térmicas com identificadores estáveis. Network converte nós ativos em uma entrada de coupled.py. A interface não deduz ligações elétricas pelos encaixes. A fila executa os cálculos em processos isolados e grava resultados em archive ou studies. journal persiste a fila e os pontos de recuperação. projects mantém documentos com controle de revisão. grid reparte os índices por resto da divisão e classifica os resultados localmente ou após a união dos arquivos. O servidor continua em loopback.


## 1.2.0
alternating.py e transverse.py usam o mesmo contrato de jobs e studies. O campo phase_deg é escalar e a matriz ac recebe as amostras periódicas do circuito. O leitor de projetos trata datasets numéricos e parâmetros como entradas separadas. O controlador delega a shared.py o bloqueio e a reunião de partes e à fila local o cálculo de cada parte. Consulte ADR/003-shared.md.


## 1.3.0
machines.py implementa os dois modelos elétricos. volumes.py resolve a difusão e o PIC eletromagnético, com armazenamento HDF5 específico para matrizes 4D. detector.py localiza impactos em campos constantes. stopping.py integra dados tabulares com proveniência declarada. Os modelos usam a fila e o histórico comuns. A reprodução de HDF5 envia somente as entradas dos modos reconhecidos para nova validação, sem injetar os metadados importados no banco de resultados.


## 1.4.0
voxel.ts converte a cena em texto e escala física antes do envio. extensions.py compartilha validação de ramos com machines.py e exporta quatro modelos registrados na fila e na grade. Uma continuação térmica cria outra tarefa com campo inicial completo. O formato ark-study/1 mantém o tensor thermal. Nenhuma migração do banco é necessária.

No controlador, a senha opcional deriva uma chave PBKDF2-HMAC-SHA256 com 600 mil iterações e sal baseado na versão e no plano. A pasta de grupo é separada da aberta. O campo hmac_sha256 cobre o objeto JSON sem o próprio campo, serializado com chaves ordenadas e separadores compactos. O controlador verifica as partes e o resultado global, inclusive quando já existem. A senha não é gravada. Consulte [HMAC](https://docs.python.org/3/library/hmac.html) e [derivação de chaves](https://docs.python.org/3/library/hashlib.html#key-derivation). O plano inicial precisa ser confiável. Qualquer membro com a senha pode produzir resultados. A proteção não oculta os dados nem impede substituição por um resultado antigo do mesmo plano.