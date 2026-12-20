# A.R.K. Research Studio
Na raiz, use Node 24, Python 3.11 e uv. Execute `uv sync --locked --python 3.11`, `npm ci` e `npm run dev`. Abra http://127.0.0.1:5179 e encerre com Ctrl+C. Após instalação o laboratório funciona localmente. Veja docs/DEVELOPMENT_PLAN.md e docs/TESTING.md.
## Primeiro experimento
Execute Iniciar.cmd na raiz e abra o endereço acima. O exemplo inicial é uma linha de feixe geométrica. Clique na biblioteca ou arraste uma peça para a cena. Selecione pela cena ou pela lista inferior. Edite os eixos no inspetor e pressione Enter. Para alinhar as extremidades, escolha a peça anterior em Entrada axial. Mover uma peça pode desfazer o encaixe. O histórico abrange as peças.

Em Partícula e telemetria, clique em Simular. O exemplo inicia com um elétron em campo magnético uniforme ao longo de X. A linha ciano representa as posições calculadas, o ponto amarelo indica a amostra corrente. Expanda a aba pela borda superior se necessário. Para uma trajetória circular, zere a velocidade X mantendo os outros dados. Para movimento livre, zere ambos os campos. As peças não geram campos nesta versão.

Salvar baixa o JSON com geometria, materiais, parâmetros e identificação do solver. Abra pela pasta na barra superior e simule novamente para regenerar as amostras. O rascunho fica no navegador. Nova montagem limpa as peças e mantém os controles da partícula.

Veja docs/BENCHMARKS.md, docs/KNOWN_LIMITATIONS.md e docs/CHANGELOG.md. A especificação de longo prazo está em docs/SPEC.md.
