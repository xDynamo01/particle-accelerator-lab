import {
  Capacity,
  Library,
  labelOK,
  recipeOK,
  remember,
  type Recipe,
} from "./Library";
import { sources } from "./Fields";
import { create } from "zustand";
import { useState, useEffect } from "react";
import { Play, Pause, Square } from "lucide-react";
import { useScene, type Part } from "./model";
type Particle = {
  mass: number;
  charge: number;
  source: string;
  Z: number;
  A: number;
};
type Data = {
  species: Record<string, Particle>;
  materials: Record<string, number | null>;
  source: string;
};
export type Result = {
  id: string;
  reference: {
    max_position_error_m: number;
    max_velocity_error_m_s: number;
    initial_force_N: number[];
  } | null;
  samples: number[][];
  max_residual_J: number;
  model: string;
};
type Config = {
  method?: "rk4" | "boris";
  name?: string;
  species: string;
  label?: string;
  mass: number;
  charge: number;
  position: number[];
  velocity: number[];
  electric: number[];
  magnetic: number[];
  dt: number;
  steps: number;
};
const defaults: Config = {
  species: "e−",
  mass: 1e-30,
  charge: -1e-19,
  position: [-1.6, 0.18, 0],
  velocity: [500000, 0, 300000],
  electric: [0, 0, 0],
  magnetic: [0.00001, 0, 0],
  dt: 1e-8,
  steps: 640,
};
type Lab = {
  revision: number;
  config: Config;
  data?: Data;
  result?: Result;
  index: number;
  playing: boolean;
  speed: number;
  error: string;
  busy: boolean;
};
export const useLab = create<Lab>(() => ({
  revision: 0,
  config: defaults,
  index: 0,
  playing: false,
  speed: 1,
  error: "",
  busy: false,
}));
const set = useLab.setState;
let generation = 0;
useScene.subscribe((s, prev) => {
  if (
    s.parts !== prev.parts &&
    JSON.stringify(sources(s.parts)) !== JSON.stringify(sources(prev.parts))
  ) {
    generation++;
    set({ playing: false, result: undefined, index: 0, error: "" });
  }
});
const keys = ["position", "velocity", "electric", "magnetic"] as const;
function valid(c: Config) {
  return (
    c &&
    (c.method === undefined || c.method === "boris" || c.method === "rk4") &&
    (c.name === undefined || labelOK(c.name)) &&
    typeof c.species === "string" &&
    [
      "custom",
      "e−",
      "p+ / H+",
      "n",
      "D+",
      "T+",
      "α / He²+",
      "⁴He⁺",
      "¹²C⁺",
      "¹⁶O⁺",
    ].includes(c.species) &&
    (c.label === undefined || labelOK(c.label)) &&
    keys.every(
      (k) =>
        Array.isArray(c[k]) &&
        c[k].length === 3 &&
        c[k].every((x) => Number.isFinite(x) && Math.abs(x) <= 1e12),
    ) &&
    Number.isFinite(c.mass) &&
    c.mass >= 1e-35 &&
    c.mass <= 1 &&
    Number.isFinite(c.charge) &&
    Math.abs(c.charge) <= 1e-10 &&
    Number.isInteger(c.steps) &&
    c.steps > 0 &&
    c.steps <= 3000 &&
    Number.isFinite(c.dt) &&
    c.dt >= 1e-20 &&
    c.dt <= 1
  );
}
export function loadExperiment(raw: string) {
  const doc = JSON.parse(raw);
  const config = doc.solver === undefined ? defaults : doc.config;
  if (
    doc.parts &&
    Boolean(sources(doc.parts).length) !== (doc.solver === "boris-filaments/1")
  )
    throw Error("Solver incompatível");
  if (doc.catalog !== undefined && ![1, 2].includes(doc.catalog))
    throw Error("Catálogo incompatível");
  if (
    (doc.solver !== undefined &&
      (!["boris-classical/1", "boris-filaments/1", "rk4-uniform/1"].includes(
        doc.solver,
      ) ||
        (config?.method === "rk4") !== (doc.solver === "rk4-uniform/1"))) ||
    !valid(config)
  )
    throw Error();
  set((s) => ({
    revision: s.revision + 1,
    config,
    playing: false,
    result: undefined,
    error: "",
    index: 0,
  }));
}
export function saveExperiment(parts: Part[]) {
  const { config, data } = useLab.getState();
  if (!valid(config) || (config.method === "rk4" && sources(parts).length))
    return null;
  const species = data?.species[config.species];
  return JSON.stringify(
    {
      schema: 1,
      parts,
      solver:
        config.method === "rk4"
          ? "rk4-uniform/1"
          : sources(parts).length
            ? "boris-filaments/1"
            : "boris-classical/1",
      catalog: 2,
      config: species
        ? { ...config, mass: species.mass, charge: species.charge }
        : config,
    },
    null,
    2,
  );
}
useLab.subscribe((s, prev) => {
  if (s.config !== prev.config && valid(s.config))
    localStorage.setItem(
      "ark.config",
      JSON.stringify({
        solver:
          s.config.method === "rk4" ? "rk4-uniform/1" : "boris-classical/1",
        config: s.config,
      }),
    );
});
try {
  loadExperiment(localStorage.getItem("ark.config") || "{}");
} catch {
  set({ error: "Configuração local inválida." });
}
export function loadCatalog() {
  fetch("/api/v1/catalog")
    .then((r) => r.json())
    .then((data) => set({ data }))
    .catch(() => set({ error: "Catálogo indisponível. Recarregue a página." }));
}
export function Material({ part }: { part: Part }) {
  const data = useLab((s) => s.data);
  const { parts, commit } = useScene();
  const [err, error] = useState("");
  if (!data) return <small>Catálogo indisponível</small>;
  const update = (material: string, density?: number, recipe?: Recipe) =>
    commit(
      parts.map((p) =>
        p.id === part.id ? { ...p, material, density, recipe } : p,
      ),
    );
  const name = part.material ?? "";
  const rho = name === "custom" ? part.density : data.materials[name];
  return (
    <>
      <h3>Material</h3>
      <select
        value={name}
        aria-label="Material"
        onChange={(e) => update(e.target.value)}
      >
        <option value="">Não definido</option>
        {Object.keys(data.materials).map((k) => (
          <option key={k}>{k}</option>
        ))}
        <option value="custom">Hipotético</option>
      </select>
      <Library
        kind="material"
        valid={recipeOK}
        apply={(r) => update("custom", r.density, r)}
      />
      {name === "custom" && (
        <form
          className="profile"
          key={JSON.stringify(part.recipe)}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              const r = await fetch("/api/v1/density", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  value: Number(f.get("value")),
                  unit: f.get("unit"),
                }),
              });
              if (!r.ok) throw Error();
              const density = await r.json();
              const label = String(f.get("label")).trim() || "Material local";
              const values = [0, 1, 2, 3].map((i) => Number(f.get("law" + i)));
              const recipe = {
                label,
                density,
                law: values.some(Boolean) ? values : undefined,
              };
              if (!recipeOK(recipe))
                return error(
                  "Confira os dois pontos de Cp. Exija 0 < T₁ < T₂ e Cp positivo.",
                );
              if (useScene.getState().parts === parts) {
                remember("material", recipe);
                update("custom", density, recipe);
              }
              error("");
            } catch {
              error("Verifique a densidade e a API.");
            }
          }}
        >
          <input
            name="label"
            aria-label="Nome do material"
            maxLength={40}
            placeholder="Nome do material"
            defaultValue={part.recipe?.label}
          />
          <input
            defaultValue={part.density}
            name="value"
            aria-label="Densidade"
            type="number"
            required
            step="any"
          />
          <select name="unit">
            <option>kg/m^3</option>
            <option>g/cm^3</option>
          </select>
          <details>
            <summary>Cp linear opcional</summary>
            {["T₁ · K", "Cp₁ · J/(kg·K)", "T₂ · K", "Cp₂ · J/(kg·K)"].map(
              (x, i) => (
                <label key={x}>
                  {x}
                  <input
                    type="number"
                    step="any"
                    min="0"
                    name={"law" + i}
                    defaultValue={part.recipe?.law?.[i]}
                  />
                </label>
              ),
            )}
          </details>
          <button>Aplicar</button>
        </form>
      )}
      <small>
        {err ||
          (!rho
            ? "Densidade desconhecida"
            : rho.toPrecision(6) +
              " kg/m³ · " +
              (name === "custom" ? "hipotético" : "NIST · tabela 1"))}
      </small>
      <Capacity
        part={part}
        change={(temperature) =>
          commit(
            parts.map((p) => (p.id === part.id ? { ...p, temperature } : p)),
          )
        }
      />
      <small>Limites térmicos desconhecidos</small>
    </>
  );
}
export async function run() {
  const id = generation;
  const coils = sources(useScene.getState().parts);
  if (coils.length && useLab.getState().config.method === "rk4") {
    set({
      error: "RK4 exige campos uniformes. Escolha Boris ou zere as correntes.",
    });
    return;
  }
  if (coils.length > 24) {
    set({ error: "Limite de 24 componentes com corrente." });
    return;
  }
  const { config: c, data } = useLab.getState();
  if (!valid(c)) {
    set({ error: "Verifique os números, a massa, Δt e os passos (1–3000)." });
    return;
  }
  const particle = data?.species[c.species] ?? c;
  const experiment = saveExperiment(useScene.getState().parts);
  set({ busy: true, playing: false, error: "", result: undefined });
  try {
    const { position, velocity, electric, magnetic, dt, steps } = c;
    const response = await fetch("/api/v1/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        position,
        velocity,
        electric,
        magnetic,
        dt,
        steps,
        coils,
        method: c.method,
        experiment,
        mass: particle.mass,
        charge: particle.charge,
      }),
    });
    const body = await response.json();
    if (!response.ok)
      throw Error(
        typeof body.detail === "string"
          ? body.detail
          : "Entradas inválidas. Confira valores, Δt e passos (1–3000).",
      );
    if (id === generation && useLab.getState().config === c)
      set({ result: body, index: 0, playing: true });
  } catch (e) {
    if (id === generation && useLab.getState().config === c)
      set({ error: String(e) });
  } finally {
    set({ busy: false });
  }
}
export function Playback() {
  const speed = useLab((s) => s.speed);
  const playing = useLab((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now(),
      { result, index } = useLab.getState();
    if (!result) return;
    const last = result.samples.length - 1;
    const timer = setInterval(() => {
      const i = Math.min(
        last,
        index + Math.floor(((performance.now() - start) * last * speed) / 6000),
      );
      set({ index: i, playing: i < last });
    }, 40);
    return () => clearInterval(timer);
  }, [playing, speed]);
  return null;
}
type Custom = { label: string; mass: number; charge: number };
function validParticle(p: Custom) {
  return !!p && labelOK(p.label) && valid({ ...defaults, ...p });
}
export function Experiment() {
  const count = useScene((s) => sources(s.parts).length);
  const {
    data,
    config: c,
    busy,
    error,
    result,
    playing,
    speed,
    index,
    revision,
  } = useLab();
  const patch = (p: Partial<Config>) =>
    set({
      config: { ...c, ...p },
      playing: false,
      result: undefined,
      error: "",
    });
  const point = result?.samples[index];
  const fields = {
    position: "Posição · m",
    velocity: "Velocidade · m/s",
    electric: "E · V/m",
    magnetic: "B · T",
  };
  const sp = data?.species[c.species];
  return (
    <section>
      <fieldset key={revision} disabled={busy} className="lab">
        <div>
          <label>
            Espécie
            <select
              aria-label="Espécie"
              value={c.species}
              onChange={(e) =>
                patch({
                  species: e.target.value,
                  mass: defaults.mass,
                  charge: defaults.charge,
                  label: undefined,
                })
              }
            >
              {Object.keys(data?.species ?? {}).map((k) => (
                <option key={k}>{k}</option>
              ))}
              <option value="custom">Hipotética</option>
            </select>
          </label>
          <Library
            kind="espécie"
            valid={validParticle}
            apply={(p) =>
              set({
                config: { ...c, ...p, species: "custom" },
                revision: revision + 1,
                playing: false,
                result: undefined,
                error: "",
              })
            }
          />
          {sp ? (
            <small>
              Z {sp.Z} · A {sp.A} · {sp.source}
              <br />
              {sp.mass.toExponential(5)} kg
              <br />
              {sp.charge.toExponential(5)} C
            </small>
          ) : (
            c.species === "custom" &&
            (["mass", "charge"] as const).map((k) => (
              <label key={k}>
                {k === "mass" ? "Massa · kg" : "Carga · C"}
                <input
                  type="number"
                  defaultValue={c[k]}
                  onChange={(e) => patch({ [k]: e.target.valueAsNumber })}
                />
              </label>
            ))
          )}
          {c.species === "custom" && (
            <>
              <input
                aria-label="Nome da espécie"
                placeholder="Nome hipotético"
                maxLength={40}
                defaultValue={c.label}
                onChange={(e) =>
                  patch({ label: e.target.value.trim() || undefined })
                }
              />
              <button
                disabled={!c.label || !valid(c)}
                onClick={() => {
                  const p = { label: c.label!, mass: c.mass, charge: c.charge };
                  remember("espécie", p);
                  patch(p);
                }}
              >
                Guardar espécie
              </button>
              <small>Hipotética · estabilidade desconhecida</small>
            </>
          )}
        </div>
        {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
          <div key={k}>
            {fields[k]}
            {c[k].map((v, i) => (
              <label key={i}>
                {"XYZ"[i]}
                <input
                  type="number"
                  step="any"
                  aria-label={k + i}
                  defaultValue={v}
                  onChange={(e) =>
                    patch({
                      [k]: c[k].map((n, j) =>
                        j === i ? e.target.valueAsNumber : n,
                      ),
                    })
                  }
                />
              </label>
            ))}
          </div>
        ))}
        <div>
          <label>
            Δt · s
            <input
              type="number"
              step="any"
              aria-label="Δt"
              defaultValue={c.dt}
              onChange={(e) => patch({ dt: e.target.valueAsNumber })}
            />
          </label>
          <label>
            Passos
            <input
              type="number"
              defaultValue={c.steps}
              onChange={(e) => patch({ steps: e.target.valueAsNumber })}
            />
          </label>
          <label>
            Solver
            <select
              aria-label="Solver"
              value={c.method ?? "boris"}
              onChange={(e) =>
                patch({ method: e.target.value === "rk4" ? "rk4" : "boris" })
              }
            >
              <option value="boris">Boris</option>
              <option value="rk4" disabled={!!count}>
                RK4 uniforme
              </option>
            </select>
          </label>
          <button className="run" disabled={!data} onClick={run}>
            <Play />
            {busy ? "Calculando…" : "Simular"}
          </button>
        </div>
      </fieldset>
      <small>
        {c.method === "rk4" ? "RK4 uniforme" : "Boris clássico"} ·{" "}
        {count
          ? count +
            " bobinas + campos externos · referência uniforme indisponível"
          : "Campos uniformes externos"}
        · SI
      </small>
      {result?.reference && (
        <small data-testid="accuracy">
          Solução exata · erro máximo em posição{" "}
          {result.reference.max_position_error_m.toExponential(3)} m ·
          velocidade {result.reference.max_velocity_error_m_s.toExponential(3)}{" "}
          m/s · F₀ (
          {result.reference.initial_force_N
            .map((n) => n.toExponential(2))
            .join(", ")}
          ) N
        </small>
      )}
      {error && <div role="alert">{error}</div>}
      {result && point && (
        <div className="flex items-center gap-2 actions">
          <button
            title="Reproduzir ou pausar"
            onClick={() =>
              set({ playing: !playing, index: index === c.steps ? 0 : index })
            }
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button
            title="Parar"
            onClick={() => set({ index: 0, playing: false })}
          >
            <Square />
          </button>
          <select
            aria-label="Velocidade da reprodução"
            value={speed}
            onChange={(e) => set({ speed: Number(e.target.value) })}
          >
            {[0.25, 0.5, 1, 2, 4].map((x) => (
              <option key={x} value={x}>
                {x}×
              </option>
            ))}
          </select>
          <input
            type="range"
            aria-label="Amostra"
            min={0}
            max={c.steps}
            value={index}
            onChange={(e) =>
              set({ playing: false, index: e.target.valueAsNumber })
            }
          />
          <span className="shrink-0">
            t = {point[0].toExponential(3)} s · K = {point[7].toExponential(5)}{" "}
            J · Resíduo máx. = {result.max_residual_J.toExponential(3)} J
          </span>
        </div>
      )}
    </section>
  );
}
