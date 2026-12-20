# Desempenho
Medir instalação fria e execução aquecida separadamente. Limitar tamanho das séries antes de ampliar o domínio. Nenhum resultado de desempenho em hardware alvo confirmado.
O pacote 3D carregado sob demanda excede o aviso de 500 kB do Vite. A cena usa renderização sob demanda, exceto durante interação e reprodução. Sem benchmark de GPU física.

M5 mantém o limite por execução em 3000 passos e 24 bobinas. O mapa usa 209 posições em lote. O pacote principal do build local ficou em cerca de 1045 kB antes da compressão, 287 kB gzip, além do módulo de cena. O aviso de tamanho do Vite permanece.
