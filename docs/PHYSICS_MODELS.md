# Boris clássico v1
Uma partícula pontual, sem retroação, em E e B constantes e uniformes externos. Em SI, dx/dt = v e m dv/dt = q(E + v × B). No modo uniforme todas as correntes são nulas. Para correntes ativas, consulte MAGNETICS.md. O movimento é exibido como sobreposição através das superfícies. O tamanho do marcador e o tempo de reprodução são ilustrativos.

Para h = q Δt/(2m), t = h B e s = 2t/(1+t·t), aplicar u = v + hE, u' = u + u × t e v₁ = u + u' × s + hE. Atualizar x₁ = x + Δt (v + v₁)/2. Esta forma simétrica mantém posição e velocidade sincronizadas para campos uniformes. Ver [rotação de Boris](https://www.particleincell.com/2011/vxb-rotation/).

K = mv²/2. Resíduo máximo em joules é max |Kᵢ − K₀ − q E·(xᵢ − x₀)|. Não mede erro de fase. Para B isolado, raio = m v⊥/|qB| e frequência angular = |qB|/m. Comparar com BENCHMARKS.md. O código rejeita velocidades ≥ 0,01 c e |qBΔt/m| > 0,05. O segundo limite reduz erro angular por passo mas não garante precisão em tempos longos. Sem relatividade, fronteiras, colisões ou forças coletivas.
## Referência analítica de cada execução uniforme · M4
Para E e B estáticos, a₀ = q(E + v₀ × B)/m. A aceleração satisfaz da/dt = (q/m) a × B. Portanto, sua componente paralela permanece constante e a transversal gira no plano normal ao campo. Integrar duas vezes fornece as posições de referência. Para θ = q|B|t/m, o termo transversal no deslocamento além de v₀t é t² vezes [(1−cos θ) a⊥ + (θ−sen θ)(a⊥ × b)]/θ² com b unitário em B. Usar limites contínuos e série perto de zero. Exibir máximos das normas euclidianas dos erros em m e m/s sobre todas as amostras. Não aplicar a campos não uniformes. Ver tests/test_reference.py para comparação independente por exponencial de matriz, cargas com sinais opostos e zero.

Para calor específico e sua validade, veja MATERIAL_DATA_SOURCES.md.
