# M5 · modelo filaments/1

## Equações e domínio
Usar Biot–Savart no vácuo com corrente I estática em fio circular ideal de raio a. B = μ₀ I/(4π) ∮ dl × (x−x′)/|x−x′|³. SI, μ₀ de scipy.constants. A normal positiva é o eixo X local transformado pela rotação Euler intrínseca XYZ da peça. A corrente positiva segue a regra da mão direita. Ver [NASA, Simple Analytic Expressions for the Magnetic Field of a Circular Current Loop](https://ntrs.nasa.gov/citations/20010038494).

Na base cilíndrica da espira, z é a distância axial assinada e ρ a distância ao eixo. Definir D = (a−ρ)²+z², L = √((a+ρ)²+z²), m = 4aρ/L² e C = μ₀I/(2πL). K e E são integrais elípticas completas com [parâmetro m do SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.ellipk.html).

- B axial = C [K(m) + (a²−ρ²−z²) E(m)/D].
- B radial = C z/ρ [−K(m) + (a²+ρ²+z²) E(m)/D].
- Para ρ/a < 10⁻⁵, usar o termo linear B radial ≈ 3μ₀ I a² zρ / [4(a²+z²)^(5/2)]. No eixo, B axial = μ₀ I a² / [2(a²+z²)^(3/2)].

Superpor vetores em coordenadas globais. Espira de raio 0,591 m, excluir D ≤ (0,060 m)². Solenoide com 14 anéis de raio 0,501 m, centros de −0,572 a +0,572 m em passo de 0,088 m, excluir D ≤ (0,043 m)². Esses parâmetros correspondem ao centro das geometrias toroidais. Helmholtz usa duas espiras coaxiais separadas por um raio. B central = μ₀ I (4/5)^(3/2)/a.

## Partícula
boris-filaments/1 aplica meio deslocamento com v inicial, calcula B total no ponto médio, executa o passo de velocidade de Boris e completa o deslocamento com v final. O limite angular local continua em 0,05 rad e cada velocidade de extremidade deve satisfazer |v|Δt ≤ 0,02 m. Não há solução uniforme usada como referência nesta modalidade. O resíduo de trabalho e energia continua válido, pois a força magnética é perpendicular à velocidade. A convergência de segunda ordem é verificada por refinamento em uma trajetória de teste.

## Validação
Veja FIELD_BENCHMARKS.md, gerado por uv run python benchmarks/fields.py. O teste fora do eixo usa quadratura vetorial independente e os testes axiais usam expressões elementares. tests/test_magnetics.py também cobre corrente invertida, rotação, máscara, superposição e amostras de sonda. Os limites de erro referem-se à aproximação matemática e não à construção física.
