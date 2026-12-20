# Contrato v1
GET /api/v1/health retorna status ok, schema_version inteiro 1 e version textual. Alterações incompatíveis exigem nova versão. OpenAPI local em /docs na porta 8019. Erros de validação usam 422.

GET /api/v1/catalog fornece catálogos v1. POST /api/v1/density aceita value positivo e unit em kg/m^3 ou g/cm^3. Retorna kg/m³. POST /api/v1/run recebe mass (kg), charge (C), position (m), velocity (m/s), electric (V/m), magnetic (T), dt (s) e steps (1–3000). Vetores XYZ. Retorna model, max_residual_J e samples nas colunas t, x, y, z, vx, vy, vz, K em SI. Ver modelos Pydantic e /docs para limites. Sem estado no servidor.

Arquivo schema 1 inclui parts, solver, catalog e config. Arquivos antigos somente com parts assumem configuração inicial. Versão incompatível do solver é rejeitada. O catálogo embarcado é referência para espécies conhecidas.

Catálogo v2 com nove espécies e materiais nominais. GET /api/v1/copper?temperature_K=300 devolve cp_J_kgK do cobre sólido e rejeita extrapolação com 422.

M4 adiciona reference com max_position_error_m, max_velocity_error_m_s e initial_force_N para campos uniformes. As coordenadas em samples são as mesmas consumidas pelo marcador e pela polilinha.
