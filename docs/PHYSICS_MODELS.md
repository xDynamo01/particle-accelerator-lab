# Boris clássico v1
Uma partícula pontual, sem retroação, em E e B constantes e uniformes externos. Em SI, dx/dt = v e m dv/dt = q(E + v × B). No modo uniforme todas as correntes são nulas. Para correntes ativas, consulte MAGNETICS.md. O movimento é exibido como sobreposição através das superfícies. O tamanho do marcador e o tempo de reprodução são ilustrativos.

Para h = q Δt/(2m), t = h B e s = 2t/(1+t·t), aplicar u = v + hE, u' = u + u × t e v₁ = u + u' × s + hE. Atualizar x₁ = x + Δt (v + v₁)/2. Esta forma simétrica mantém posição e velocidade sincronizadas para campos uniformes. Ver [rotação de Boris](https://www.particleincell.com/2011/vxb-rotation/).

K = mv²/2. Resíduo máximo em joules é max |Kᵢ − K₀ − q E·(xᵢ − x₀)|. Não mede erro de fase. Para B isolado, raio = m v⊥/|qB| e frequência angular = |qB|/m. Comparar com BENCHMARKS.md. O código rejeita velocidades ≥ 0,01 c e |qBΔt/m| > 0,05. O segundo limite reduz erro angular por passo mas não garante precisão em tempos longos. Sem relatividade, fronteiras, colisões ou forças coletivas.
## Referência analítica de cada execução uniforme · M4
Para E e B estáticos, a₀ = q(E + v₀ × B)/m. A aceleração satisfaz da/dt = (q/m) a × B. Portanto, sua componente paralela permanece constante e a transversal gira no plano normal ao campo. Integrar duas vezes fornece as posições de referência. Para θ = q|B|t/m, o termo transversal no deslocamento além de v₀t é t² vezes [(1−cos θ) a⊥ + (θ−sen θ)(a⊥ × b)]/θ² com b unitário em B. Usar limites contínuos e série perto de zero. Exibir máximos das normas euclidianas dos erros em m e m/s sobre todas as amostras. Não aplicar a campos não uniformes. Ver tests/test_reference.py para comparação independente por exponencial de matriz, cargas com sinais opostos e zero.

Para calor específico e sua validade, veja MATERIAL_DATA_SOURCES.md.

## M7 · refinamento temporal
Comparar N, 2N e 4N passos com o mesmo tempo final. A cada par, extrair D como máximo da norma euclidiana da diferença de posições em todos os instantes da malha original. Ordem aparente p = log₂(D₁/D₂). Se alguma diferença for menor ou igual a 128 ε vezes o maior módulo de coordenada (mínimo 10⁻³⁰ m) vezes o número de amostras, declarar ordem indeterminada. Essa margem de arredondamento é heurística. Para p entre 1,8 e 2,2 estimar erro da solução fina nesses instantes como D₂/3, assumindo o termo dominante quadrático do Boris. Uma razão coerente não certifica precisão física, estabilidade global ou convergência espacial. Referência de método: [NASA, convergência e extrapolação de Richardson](https://www.grc.nasa.gov/www/wind/valid/tutorial/spatconv.html).

## M8 · hélice e linhas de campo
Parametrização local para t entre 0 e 2π, ρ = R + r cos(Nt), posição (ρ cos t, r sen(Nt), ρ sen t). O enrolamento fecha com N inteiro. O eixo local Y segue a mesma transformação Euler XYZ que a cena. Aproximar o condutor por 32 cordas por volta. Para cada segmento A→B, definir a = P−A, b = P−B e u e v seus módulos. O campo é μ₀ I (u+v) (a × b) / [4π u v (uv + a·b)], por integração de Biot–Savart no segmento reto. Excluir uma vizinhança de raio 0,022 m de cada segmento. Correntes prescritas, sem permeabilidade do meio, colisões ou retorno externo. O campo das cordas é somado ao de M5. A câmara é uma referência geométrica. A indicação de validade espacial se limita aos pontos testados em GEOMETRY_BENCHMARKS.md.

Traçar dx/ds = ±B/|B| por Runge–Kutta clássico de quarta ordem nos dois sentidos. Parar no limite de passos, no condutor ou ao detectar norma abaixo de 10⁻¹⁵ T. A linha não é fechada à força. Não se trata da trajetória de uma partícula. As câmaras não limitam o traçado. Uma linha, mesmo fechada, não prova a existência de superfícies de fluxo ou confinamento de plasma.

## M9 · conjunto independente
Campos prescritos Eₓ e Bz uniformes em SI. Até duas espécies do catálogo. PCG64 inicializa x e v gaussianos isotrópicos com larguras por coordenada, centro na origem e deriva em X. O número de B é arredondado ao inteiro mais próximo com empate para o par. Mesma espécie é agregada. A subetapa magnética de Boris aplica rotação com cosseno (1−t²)/(1+t²) e seno 2t/(1+t²), t=qBzΔt/(2m). A posição usa velocidade média. Os limites de giro e velocidade do M4 se aplicam.

Uma partícula sai quando a extremidade do passo alcança qualquer face da caixa. A primeira face é estimada pela intersecção da corda e pode perder cruzamentos tangenciais dentro do passo. Inicialização externa é rejeitada. O histograma XY (40×40) divide as contagens pela área física da célula. Cada amostra representa uma partícula, sem peso macroscópico. Centro e raio RMS são das sobreviventes. Quando a população zera, essas colunas são sentinelas zero e o raio aparece sem valor na interface. Não há colisões, carga espacial, plasma coletivo ou acoplamento às peças 3D. Até 41 quadros por execução. Comparação com o Boris escalar, perdas e determinismo em tests/test_ensemble.py.

As equações, janelas de validade, unidades e referências dos ambientes M10 e M11 estão em PLASMA.md e THERMAL.md, respectivamente.

## Integração selecionável em 1.0.1

A bancada usa Boris por padrão. A alternativa rk4-uniform/1 aplica [Runge–Kutta clássico de quarta ordem](https://fncbook.com/rk/) ao estado (x,v), com derivada (v, q(E + v × B)/m). A cada Δt em segundos, as quatro avaliações usam o início, dois estados intermediários a meio passo e o fim. Os pesos são 1, 2, 2 e 1 divididos por 6. O solver exige campos uniformes estáticos em V/m e T, velocidade amostrada abaixo de 0,01 c e |q| |B| Δt/m ≤ 0,05. Corrente ativa em bobina impede seu uso. Não preserva exatamente a energia em tempo longo. Compare o resíduo e o erro contra a solução uniforme.

O raio de Larmor exibido em Análise usa m |v₀ × B| / (|q| |B|²) em metros, somente para B uniforme não nulo, E zero e carga não nula. A estimativa de Richardson divide a diferença das duas malhas mais finas por 2ᵖ − 1, quando a ordem observada difere em até 0,2 da ordem esperada p (2 em Boris e 4 em RK4).


## Modelos adicionais da 1.1.0
Em coupled.py, cada nó obedece a Cᵢ dTᵢ/dt = Qᵢ + Pᵢ − gᵢ(Tᵢ − Tₐ) − Σ Gᵢⱼ(Tᵢ − Tⱼ). A matriz aumentada inclui a energia trocada com o ambiente e é propagada pela exponencial matricial. Para uma carga ativa P = V²/R conforme [potência elétrica](https://openstax.org/books/university-physics-volume-2/pages/9-5-electrical-energy-and-power). R = 0 desabilita a carga. A fonte CC é ideal e os ramos estão em paralelo. O mapa 3D representa temperaturas discretas. Não interpola uma solução contínua dentro dos sólidos.

Em ensemble.py, o sorteio por passo tem probabilidade 1 − exp(−ν Δt), com ν Δt ≤ 0,1. A nova direção é isotrópica com módulo preservado. O processo não usa seção de choque ou colisões entre pares. A divergência é a raiz da média dos quadrados de atan2(|v transversal|, |vx|) das partículas móveis ativas. A reflexão especular permite apenas voo livre entre eventos e menos de uma largura por eixo a cada passo. O detector absorve e registra até 128 cruzamentos por espécie na ordem de processamento, interpolando linearmente dentro do passo. A contagem total por face inclui todos os eventos.

Em pic.py, elétrons frios e um fundo iônico fixo ocupam uma caixa periódica. Uma macropartícula por célula, deposição e interpolação lineares CIC, Poisson espectral com média nula e avanço de Verlet. A referência é a frequência do plasma frio no limite de pequena amplitude. Veja [notas sobre PIC](https://www.app.physik.uni-potsdam.de/~jbenacek/ASPS/lecture05-slides.html) e [método eletrostático](https://www.particleincell.com/2010/es-pic-method/). Os 21 volumes de potencial em V permitem cortes e superfícies de nível. Não há evolução eletromagnética completa ou reações.
