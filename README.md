# A.R.K. Research Studio

## Versão 1.4.0

Em Ambiente, escolha Malha térmica A/B para converter a bancada e continuar a partir de uma temperatura salva. Explore também Histerese escalar, Transiente com diodos e PIC de duas espécies. Os quatro têm histórico, exportação e grades. O controlador oferece senha opcional de grupo para conferir os resultados na pasta compartilhada. Veja [o roteiro de uso e os limites](docs/REVISAO-1.4.0.md).

## Versão 1.3.0

Em Ambiente, abra Redes de circuitos CA para editar as ligações, Motor CC para estudar a saturação e Condução 3D para inspecionar o interior de um bloco. O PIC eletromagnético calcula a evolução acoplada das partículas e dos campos. O estudo de perda em materiais exige uma tabela de origem conhecida. A reprodução de arquivos HDF5 cria uma execução nova e preserva o original. Veja [a revisão, o roteiro de uso e as limitações](docs/REVISAO-1.3.0.md).

## Versão 1.2.0

Abra Circuito CA e calor para explorar um ramo RLC e o perfil térmico de uma barra. Use Onda eletromagnética para comparar o modo transversal com a relação de dispersão. Plasma 3D oferece cargas positivas fixas, prótons ou pósitrons. Em Projetos, importe HDF5 para recuperar séries, planos de corte e entradas compatíveis. O controlador permite participar de grades por pasta compartilhada. Consulte o [roteiro da versão](docs/REVISAO-1.2.0.md).

## Novidades da versão 1.1.0

Na bancada, habilite os nós nas propriedades dos componentes e use a aba Rede para calcular o aquecimento. Em Ambiente, use Projetos para reunir experimentos, Console para acompanhar a fila e Validação científica para inspecionar os resultados de referência. O plasma 3D tem domínio periódico próprio. Grades de parâmetros parte de um estudo salvo e aceita dividir a execução entre perfis por arquivos JSON. Veja [a revisão e os limites dos modelos](docs/REVISAO-1.1.0.md).

## Versão portátil 1.4.0 para Windows x64
Extraia todo o ZIP e abra ARK.exe. Mantenha a janela de controle aberta. O navegador padrão precisa de WebGL 2. Consulte LEIA-ME.txt e docs/DESKTOP.md para dados, atualização e reconstrução. Na versão portátil, pule as instruções de desenvolvimento e use a bancada já aberta.

## Desenvolvimento
Na raiz, use Node 24, Python 3.11 e uv. Execute `uv sync --locked --python 3.11`, `npm ci` e `npm run dev`. Abra http://127.0.0.1:5179 e encerre com Ctrl+C. Após instalação o laboratório funciona localmente. Veja docs/DEVELOPMENT_PLAN.md e docs/TESTING.md.
## Primeiro experimento
Execute Iniciar.cmd na raiz e abra o endereço acima. O exemplo inicial é uma linha de feixe geométrica. Clique na biblioteca ou arraste uma peça para a cena. Selecione pela cena ou pela lista inferior. Edite os eixos no inspetor e pressione Enter. Para alinhar as extremidades, escolha a peça anterior em Entrada axial. Mover uma peça pode desfazer o encaixe. O histórico abrange as peças.

Em Partícula e telemetria, clique em Simular. O exemplo inicia com um elétron em campo magnético uniforme ao longo de X. A linha ciano representa as posições calculadas, o ponto amarelo indica a amostra corrente. Expanda a aba pela borda superior se necessário. Para uma trajetória circular, zere a velocidade X mantendo os outros dados. Para movimento livre, zere ambos os campos. Espiras e solenoides começam com corrente zero. Com corrente diferente de zero, seu campo é somado ao B externo.

Salvar baixa o JSON com geometria, materiais, parâmetros e identificação do solver. Abra pela pasta na barra superior e simule novamente para regenerar as amostras. O rascunho fica no navegador. Nova montagem limpa as peças e mantém os controles da partícula.

Veja docs/BENCHMARKS.md, docs/KNOWN_LIMITATIONS.md e docs/CHANGELOG.md. A especificação de longo prazo está em docs/SPEC.md.

## Catálogos e campos
- Selecione uma peça e escolha Material. Para cobre, altere a temperatura e saia do campo. Para material hipotético, dê um nome, escolha a unidade de densidade e opcionalmente informe dois pontos de calor específico antes de aplicar. Repita o nome para atualizar a biblioteca. Em Partícula e telemetria, selecione uma espécie tabelada ou guarde um perfil hipotético.
- Em Campo magnético, escolha Nova cena Helmholtz. A ação substitui as peças, pode ser desfeita e mantém os parâmetros da partícula. A sonda inicia na origem. O centro deve indicar cerca de 1,52145 µT. O marcador âmbar indica a sonda e o plano XY passa por ela. Edite XYZ e clique em Medir campo.
- Selecione uma das espiras e altere Corrente para −1 A. Confirme com Enter. Meça novamente para observar cancelamento no centro. Ocultar peças não desliga correntes. Alterações de fontes descartam mapas e trajetórias anteriores.
- Para uma trajetória só com bobinas, zere o B uniforme na aba da partícula antes de simular. Em caso de aviso de resolução temporal, reduza Δt. Ver docs/MAGNETICS.md e docs/FIELD_BENCHMARKS.md.

Na aba Experimentos, selecione um dos cinco modelos e clique em Carregar modelo. A montagem e as condições iniciais são substituídas. Ajuste os valores na aba Partícula e telemetria e clique em Simular.

Em Análise, selecione A e outra execução B para comparar gráficos em tempo físico. Testar convergência repete A com metade e um quarto do passo. Restaurar A recupera montagem, entradas e trajetória. CSV, HDF5 e Relatório incluem as execuções selecionadas. O histórico pessoal fica em experiments/runs.sqlite3 e a lista exibe as 100 execuções mais recentes.

## Geometria e traçado
Em Geometria escolha Toro helicoidal, Dupla hélice toroidal ou Câmara curva e clique em Criar nova cena. A aba mantém os parâmetros da partícula, substitui as peças e traça a partir de (1,2 m, 0, 0) nas opções magnéticas. Para alterar uma dimensão, confirme com Enter no inspetor e clique em Traçar linha. O traçador considera só as bobinas e pode sair da câmara. Um enrolamento fechado não demonstra confinamento. Abra docs/GEOMETRY_BENCHMARKS.md para consultar os erros espaciais do modelo padrão.

## Novos ambientes
No seletor superior, troque Bancada 3D por Conjunto de partículas, Plasma eletrostático ou Energia e calor. Cada ambiente tem entradas próprias. Escolha Executar estudo e depois abra o histórico para repetir a configuração, acessar o CSV, exportar o HDF5 completo ou gerar um relatório.

- Conjunto de partículas. Reproduza a projeção XY e consulte as perdas finais por face abaixo do gráfico. Altere a fração B, mantendo a semente fixa.
- Plasma eletrostático. O caso padrão é o amortecimento de Landau para kλD igual a 0,5. Alterne para 0,4 e compare a taxa de amortecimento. O marcador no gráfico acompanha o quadro do espaço de fases.
- Energia e calor. Os valores iniciais são hipotéticos. Observe os avisos térmico e elétrico e o balanço em joules abaixo dos gráficos. A transição comanda a passagem de carga para descarga.

Estudos separados da montagem. Consulte docs/PLASMA.md, docs/THERMAL.md e docs/KNOWN_LIMITATIONS.md.

Em Ambiente, A.R.K. conceitual compara hélices, calcula um balanço a partir de calor fornecido e mostra o efeito da incerteza. Varredura e otimização avalia uma grade de correntes e duas geometrias. Consulte docs/CONCEPT.md. O exemplo hipotético não demonstra fusão.

## Recursos da revisão 1.0.1

Use o campo no cabeçalho para nomear o experimento. Em Partícula e telemetria escolha Boris ou RK4 uniforme e ajuste a velocidade da reprodução após simular. A barra da cena alterna a câmera, abre Inspecionar montagem, salva a cena PNG, grava até 60 segundos em WebM e mostra os vetores normalizados. A gravação usa apenas o canvas e depende do suporte do navegador. Os eixos de deslocamento local ou global ficam em Propriedades. As medidas entre origens usam as coordenadas físicas mesmo em vista explodida.

Nos estudos, use os ícones na barra Parâmetros para salvar e abrir arquivos de entrada JSON no mesmo ambiente. Confira os valores e execute para validar os limites do modelo. Use Cancelar estudo antes da gravação ou abra Comparar com outro estudo para conferir indicadores e diferenças de parâmetros. Consulte docs/REVISAO-1.0.1.md.
