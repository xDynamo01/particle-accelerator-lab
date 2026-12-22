# Particle Accelerator Lab

Um laboratório computacional para montar experimentos virtuais com aceleradores de partículas, explorar campos eletromagnéticos e analisar trajetórias e modelos físicos. O projeto também inclui estudos térmicos, circuitos e modelos de plasma para pesquisa e ensino.

![Bancada 3D da aplicação](docs/images/workbench.png)

## Recursos

- Montagem 3D com componentes, campos e configurações de partículas.
- Simulação de trajetórias, diagnóstico e comparação de experimentos.
- Estudos de circuitos, calor, histerese e plasma com modelos documentados.
- Histórico local, exportação CSV e HDF5 e grades de parâmetros.

![Estudo térmico tridimensional](docs/images/thermal.png)
![Estudo de histerese](docs/images/hysteresis.png)

As imagens são capturas de versões anteriores da aplicação e podem apresentar o nome anterior A.R.K. A documentação técnica conserva esse nome em registros históricos.

## Windows

Baixe o pacote portátil na página de releases, extraia todos os arquivos e execute o aplicativo. Na pasta de desenvolvimento, `Particle Accelerator Lab.exe` precisa da pasta `_internal` ao lado. O aplicativo abre no navegador e requer WebGL 2. Mantenha o controlador aberto durante o uso.

## Desenvolvimento

Requisitos incluem Python 3.11, Node.js, npm e uv. Na raiz do repositório execute `uv sync --locked`, `npm ci` e `npm run dev`. Para validar, execute `uv run pytest`, `npm test` e `npm run build`. A documentação dos modelos está em [docs/PHYSICS_MODELS.md](docs/PHYSICS_MODELS.md) e os limites estão em [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).

Os modelos são simplificações numéricas. Os resultados devem ser interpretados dentro das hipóteses e dos casos de validação documentados. O aplicativo não prevê ignição ou ganho nuclear.
