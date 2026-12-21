# M11 · corpo isotérmico, rede e armazenamento

## Fronteira
Hipóteses declaradas pelo usuário. Uma carga constante P transforma ηP em trabalho exportado e (1−η)P em calor no corpo. A bomba consome potência constante exportada para fora do corpo. A condutância G é prescrita separadamente. Não existe curva de bomba, material automático, geração nuclear, controle de proteção ou previsão certificada de operação. As eficiências de carga e descarga são do caminho elétrico e não constituem rendimento de uma máquina térmica.

## Corpo
C = massa × Cp constante em J/K. A equação C dT/dt = (1−η)P − G(T−Ta) assume ambiente fixo e temperatura uniforme. G em W/K reúne a transferência para o ambiente. Para G > 0, τ = C/G, ΔT(t) = τ T′(0) [1−exp(−t/τ)]. Com G nulo usar ΔT = T′(0)t. A integral de G(T−Ta) representa calor retirado, negativo quando o ambiente aquece o corpo. O fluxo é computado com expm1 e série para intervalos muito curtos. O instante de cruzamento é obtido da inversa da solução. Atingir assintoticamente um limite não constitui cruzamento em tempo finito. Consulte [notas de transferência de calor, capacidade concentrada](https://web.eng.fiu.edu/LEVY/images/Stanford-ME%20Courses/Summary%20notes%20Heat%20Transfer.pdf#page=2). A aproximação precisa de variação interna pequena, hipótese a verificar externamente. Sem condução espacial, radiação, mudança de fase ou Cp variável.

## Energia
Antes da transição, a rede alimenta P e a bomba e fornece potência extra ao carregador até a saturação. Depois, a bateria alimenta a demanda até esgotar a reserva. A rede cobre qualquer tempo restante. Não há autodescarga ou limite químico. O cálculo insere os instantes de saturação, transição e esgotamento na série. A potência é constante por intervalo, lida pela esquerda do intervalo no arquivo. A amostra terminal repete a última potência. A ação de limites é somente emitir avisos. O cálculo continua para análise.

Para energia de carga A e energia entregue B, S = S₀ + ηᵢ A − B/ηₒ. Perdas externas da bateria são (1−ηᵢ) A + (1/ηₒ−1) B. O resíduo em J compara energia da rede mais S₀−S com trabalho útil, consumo auxiliar, perdas, variação de energia térmica e calor integrado ao ambiente. A capacidade pode ser zero. O editor exige frações entre zero e um, com mínimo de 0,01 para as duas eficiências de armazenamento.

## Verificação
tests/test_energy.py compara temperatura e cruzamento com integração independente por solve_ivp (erros absolutos máximos de 10⁻⁷ K e 10⁻⁶ s), integra os patamares de potência, verifica limites e testa casos adiabático, resfriamento, bateria isolada, equilíbrio assintótico e grande condutância. No caso padrão o resíduo máximo deve ficar abaixo de 10⁻⁸ J. A precisão não representa a incerteza dos parâmetros hipotéticos.
