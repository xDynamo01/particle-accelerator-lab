import { create } from "zustand";
import { useState } from "react";
import { Route, Orbit } from "lucide-react";
import {
  make,
  validShape,
  useScene,
  type Shape,
  type Vec,
  type Part,
} from "./model";
import { sources, useField } from "./Fields";
import { useLab } from "./Lab";

type Path = { points: Vec[]; stops: string[] };
type TraceStore = {
  path?: Path;
  busy: boolean;
  error: string;
  seed: Vec;
  step: number;
};
export const useTrace = create<TraceStore>(() => ({
  busy: false,
  error: "",
  seed: [1.2, 0, 0],
  step: 0.015,
}));
let sequence = 0;
const set = useTrace.setState;
function invalidate() {
  sequence++;
  set({ path: undefined, busy: false, error: "" });
}
useScene.subscribe((s, p) => {
  if (
    s.parts !== p.parts &&
    JSON.stringify(sources(s.parts)) !== JSON.stringify(sources(p.parts))
  )
    invalidate();
});
async function follow() {
  invalidate();
  const id = sequence;
  const { seed, step } = useTrace.getState();
  const coils = sources(useScene.getState().parts);
  if (!coils.length)
    return set({ error: "Defina uma corrente em uma bobina." });
  if (
    !seed.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e4) ||
    !(step >= 0.001 && step <= 0.02)
  )
    return set({ error: "Use coordenadas válidas e passo de 0,001 a 0,02 m." });
  set({ busy: true });
  try {
    const response = await fetch("/api/v1/trace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ coils, probe: seed, steps: 320, step }),
    });
    const result = await response.json();
    if (!response.ok)
      throw Error(
        typeof result.detail === "string"
          ? result.detail
          : "Fontes ou passo inválidos",
      );
    if (id === sequence) set({ path: result });
  } catch (e) {
    if (id === sequence) set({ error: String(e) });
  } finally {
    if (id === sequence) set({ busy: false });
  }
}

export function GeometryPanel({ reset }: { reset: () => void }) {
  const { path, seed, busy, error, step } = useTrace();
  const [choice, choose] = useState("torus");
  const [rev, update] = useState(0);
  function apply() {
    const helix = make("helix", 0);
    helix.current = 1;
    const chamber = make("torus", 0);
    let parts = [chamber, helix];
    if (choice === "arc") parts = [make("arc", 0)];
    if (choice === "double") {
      const other = make("helix", 0);
      other.current = 1;
      other.a[1] = Math.PI / 12;
      parts.push(other);
    }
    useScene
      .getState()
      .commit(parts, choice === "arc" ? parts[0].id : helix.id);
    const lab = useLab.getState();
    useLab.setState({
      config: {
        ...lab.config,
        name:
          choice === "arc"
            ? "Câmara curva"
            : choice === "double"
              ? "Dupla hélice"
              : "Toro helicoidal",
      },
      result: undefined,
      playing: false,
    });
    useField.setState({ show: false });
    reset();
    invalidate();
    set({ seed: [1.2, 0, 0], step: 0.015 });
    update(rev + 1);
    if (choice !== "arc") void follow();
  }
  return (
    <section className="presets geometry">
      <div>
        <select
          aria-label="Modelo geométrico"
          value={choice}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="torus">Toro helicoidal</option>
          <option value="double">Dupla hélice toroidal</option>
          <option value="arc">Câmara curva</option>
        </select>
        <button className="primary" onClick={apply}>
          <Orbit />
          Criar nova cena
        </button>
        <small>Substitui a montagem. Mantém os parâmetros da partícula.</small>
      </div>
      <div>
        <strong>Linha de campo · somente bobinas</strong>
        <div className="flex gap-1" key={rev}>
          {[...seed, step].map((n, i) => (
            <label className="num" key={i}>
              {i < 3 ? "XYZ"[i] + " · m" : "Δs · m"}
              <input
                type="number"
                aria-label={i < 3 ? "Semente " + "XYZ"[i] : "Passo da linha"}
                step="any"
                defaultValue={Number.isFinite(n) ? n : ""}
                onChange={(e) => {
                  invalidate();
                  if (i === 3) set({ step: e.target.valueAsNumber });
                  else {
                    const point: Vec = [...seed];
                    point[i] = e.target.valueAsNumber;
                    set({ seed: point });
                  }
                }}
              />
            </label>
          ))}
        </div>
        <div className="flex gap-2">
          <button disabled={busy} onClick={follow}>
            <Route />
            {busy ? "Traçando…" : "Traçar linha"}
          </button>
          {path && <button onClick={invalidate}>Limpar linha</button>}
        </div>
        {error && <small role="alert">{error}</small>}
        {path && (
          <small data-testid="path">
            {path.points.length} pontos · RK4 · {path.stops.join(" / ")}
          </small>
        )}
      </div>
      <div>
        <strong>Modelo geométrico</strong>
        <small>
          A curva ciano segue B a partir da semente amarela. Uma linha de campo
          não demonstra confinamento de plasma.
        </small>
      </div>
    </section>
  );
}
export function ShapeEdit({ part }: { part: Part }) {
  const { parts, commit } = useScene();
  const g = part.shape!;
  const [warning, warn] = useState("");
  const fields: (keyof Shape)[] = ["major", "minor"];
  if (part.kind === "helix") fields.push("turns");
  if (part.kind === "arc") fields.push("arc");
  const labels = {
    major: "Raio maior · m",
    minor: "Raio menor · m",
    turns: "Voltas",
    arc: "Arco · °",
  };
  return (
    <div className="profile">
      <h3>Geometria</h3>
      {fields.map((k) => (
        <label key={k}>
          {labels[k]}
          <input
            type="number"
            step={k === "turns" ? 1 : 0.01}
            key={part.id + k + g[k]}
            aria-label={labels[k]}
            defaultValue={g[k]}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const shape = { ...g, [k]: e.target.valueAsNumber };
              if (!validShape(part.kind, shape)) {
                warn(
                  "R de 0,5 a 3 m. r entre 0,08 e 1 m, até 65% de R. Use 3–20 voltas inteiras e 15–360°.",
                );
                e.target.value = String(g[k]);
                return;
              }
              warn("");
              if (shape[k] !== g[k])
                commit(
                  parts.map((p) => (p.id === part.id ? { ...part, shape } : p)),
                );
            }}
          />
        </label>
      ))}
      {warning && <small role="alert">{warning}</small>}
      <small>
        {part.kind === "helix"
          ? g.turns * 32 + " segmentos · corrente prescrita"
          : "Câmara ilustrativa · sem colisões"}
      </small>
    </div>
  );
}
