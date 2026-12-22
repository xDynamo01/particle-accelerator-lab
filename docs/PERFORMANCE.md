# Desempenho
Medir instalação fria e execução aquecida separadamente. Limitar tamanho das séries antes de ampliar o domínio. Nenhum resultado de desempenho em hardware alvo confirmado.
O pacote 3D carregado sob demanda excede o aviso de 500 kB do Vite. A cena usa renderização sob demanda, exceto durante interação e reprodução. Sem benchmark de GPU física.

M5 mantém o limite por execução em 3000 passos e 24 bobinas. O mapa usa 209 posições em lote. O pacote principal do build local ficou em cerca de 1045 kB antes da compressão, 287 kB gzip, além do módulo de cena. O aviso de tamanho do Vite permanece.

M8. A API limita o problema a 2048 segmentos helicoidais energizados. O campo é avaliado em lotes de até 16 pontos. O traçado da interface usa até 320 passos por sentido. O refinamento pode executar até 12000 passos no nível fino. O pacote principal ficou em 1055 kB antes de compressão e 291 kB gzip. O aviso do Vite permanece. Os módulos 3D e de análise são carregados sob demanda.

M9 usa NumPy vetorizado e opcionalmente uma thread por espécie. O sorteio precede o paralelismo e as reduções seguem ordem fixa. Limites de 32.768 partículas, 1.000 passos e 12 milhões de pares partícula-passo. Reproduzir com uv run python benchmarks/ensembles.py.

O M10 limita o problema a 64 × 256 células, 960 passos e 25 quadros da distribuição. O M11 calcula 301 instantes e os eventos do armazenamento. O pacote principal na versão 0.11.0 tem 1056 kB (292 kB gzip). O aviso de tamanho do Vite permanece.

Na 1.0.1, a interface usa o serviço de fila para estudos M9 a M13. Ver ADR/002-jobs.md. O tempo apresentado refere-se ao cálculo. A inicialização do processo e a persistência podem dominar a duração de execuções curtas. O canvas permanece sob demanda, exceto durante a gravação. O conteúdo de até um minuto de WebM fica em memória até o download.


Na 1.1.0 o Vite separa o núcleo do Three.js e o renderizador. O maior arquivo JavaScript mediu 422 kB minificado nesta compilação. A divisão reduz o tamanho do arquivo principal e mantém o custo de carregar o renderizador quando a cena é aberta. O monitor mostra o pico de memória amostrado no filho e os contadores da GPU do sistema disponíveis no Windows. Os valores de GPU incluem outros aplicativos.


Na 1.3.0 a regressão de desempenho foi repetida em diretório separado, em paralelo com testes de interface. As medianas de uma e duas threads em ms foram 79,68 e 77,37 para 256 partículas, 93,76 e 192,22 para 2.048 e 426,56 e 498,65 para 16.384. Os resultados numéricos foram iguais. Os tempos do painel são os da compilação de referência anterior. A carga concorrente impede comparar essas medições como ganho ou regressão de desempenho.
