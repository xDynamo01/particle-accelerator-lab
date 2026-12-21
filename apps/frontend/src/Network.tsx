import { task } from "./tasks";
import { useState } from "react";
import { create } from "zustand";
import {
  catalog,
  portDefaults,
  acParameters,
  validGroups,
  useScene,
  type Part,
  type Port,
} from "./model";
type RecordNet = {
  id: string;
  total_W: number;
  residual_J: number;
  samples: number[][];
  power: number[];
  currents: number[];
  inputs: {
    voltage: number;
    ambient: number;
    duration: number;
    nodes: { id: string; label: string }[];
  };
};
export const useNet = create<{
  record?: RecordNet;
  index: number;
  paint: boolean;
}>(() => ({ index: 100, paint: false }));
useScene.subscribe((n, o) => {
  if (n.parts !== o.parts) useNet.setState({ record: undefined, paint: false });
});
const fields: Record<Exclude<keyof Port, "link">, string> = {
  capacity: "Capacidade · J/K",
  mass: "Massa para Cp · kg",
  resistance: "Carga CC · Ω",
  heat: "Calor externo · W",
  cooling: "Ao ambiente · W/K",
  conductance: "Contato · W/K",
};
export function ModuleEditor({ part: p }: { part: Part }) {
  const { parts, commit } = useScene();
  function patch(delta: Partial<Part>) {
    const next = parts.map((q) => (q === p ? { ...p, ...delta } : q));
    if (validGroups(next)) commit(next);
    else alert("Referência circular ou nó ainda conectado.");
  }
  const node = p.node;
  const params = acParameters[p.kind as keyof typeof acParameters];
  const captions: Record<string, string> = {
    rms: "Tensão eficaz · V",
    frequency: "Frequência · Hz",
    inductance: "Indutância no vácuo · H",
    permeability: "Permeabilidade relativa",
    capacitance: "Capacitância · F",
  };
  return (
    <details className="jog" open={!!node}>
      <summary>Hierarquia e rede</summary>
      <label>
        Grupo pai
        <select
          value={p.parent ?? ""}
          onChange={(e) => patch({ parent: e.target.value || undefined })}
        >
          <option value="">Raiz</option>
          {parts.map(
            (q, i) =>
              q !== p && (
                <option key={q.id} value={q.id}>
                  {i + 1} · {catalog[q.kind].name}
                </option>
              ),
          )}
        </select>
      </label>
      {params && (
        <>
          <strong>Ramo CA em série</strong>
          {Object.entries(params).map(([k, v]) => (
            <label key={k}>
              {captions[k]}
              <input
                type="number"
                step="any"
                min={0}
                key={p.id + k + String(p.circuit?.[k])}
                defaultValue={p.circuit?.[k] ?? v}
                onBlur={(e) => {
                  const x = e.target.valueAsNumber;
                  if (Number.isFinite(x) && x >= 0)
                    patch({ circuit: { ...p.circuit, [k]: x } });
                  else e.target.value = String(p.circuit?.[k] ?? v);
                }}
              />
            </label>
          ))}
        </>
      )}
      <label>
        Nó térmico
        <input
          type="checkbox"
          checked={!!node}
          onChange={() =>
            patch({ node: node ? undefined : { ...portDefaults } })
          }
        />
      </label>
      {node && (
        <>
          <small>
            Modelo concentrado hipotético. R = 0 desconecta a carga. Massa
            positiva usa Cp do material em vez da capacidade manual.
          </small>
          <label>
            Contato com
            <select
              value={node.link}
              onChange={(e) =>
                patch({
                  node: {
                    ...node,
                    link: e.target.value,
                    conductance: e.target.value ? node.conductance || 1 : 0,
                  },
                })
              }
            >
              <option value="">Isolado</option>
              {parts.map(
                (q, i) =>
                  q !== p &&
                  q.node && (
                    <option key={q.id} value={q.id}>
                      {i + 1} · {catalog[q.kind].name}
                    </option>
                  ),
              )}
            </select>
          </label>
          {Object.entries(fields).map(([k, label]) => {
            const field = k as keyof typeof fields;
            return (
              <label key={k}>
                {label}
                <input
                  type="number"
                  min={0}
                  step="any"
                  disabled={
                    (field === "conductance" && !node.link) ||
                    (field === "capacity" && !!node.mass)
                  }
                  key={node[field]}
                  defaultValue={node[field]}
                  onBlur={(e) => {
                    const n = e.target.valueAsNumber;
                    if (Number.isFinite(n) && n >= 0)
                      patch({ node: { ...node, [k]: n } });
                    else e.target.value = String(node[field]);
                  }}
                />
              </label>
            );
          })}
          <small>
            T inicial {p.temperature ?? 300} K · configuração em Rede. Outros
            comportamentos da peça são ilustrativos.
          </small>
        </>
      )}
    </details>
  );
}
export function Hierarchy() {
  const { parts, select } = useScene();
  function group(parent?: string): React.ReactNode {
    return parts
      .filter((p) => p.parent === parent)
      .map((p) => (
        <div
          style={{ marginLeft: 14, borderLeft: "1px solid #28546c" }}
          key={p.id}
        >
          <button onClick={() => select(p.id)}>
            {parts.indexOf(p) + 1} · {catalog[p.kind].name}
          </button>
          {group(p.id)}
        </div>
      ));
  }
  return (
    <details className="jog">
      <summary>Árvore de componentes</summary>
      {group()}
    </details>
  );
}
export function heatColor(record: RecordNet, index: number, i: number) {
  const values = record.samples[index].slice(1, -2);
  const lo = Math.min(...values),
    hi = Math.max(...values);
  return (
    "hsl(" + (200 - (185 * (values[i] - lo)) / (hi - lo || 1)) + ",85%,60%)"
  );
}
export function Network() {
  const { parts, select } = useScene();
  const { record: r, index, paint } = useNet();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const nodes = parts.flatMap((p, i) =>
    p.node
      ? [
          {
            ...p.node,
            id: p.id,
            label: i + 1 + " · " + catalog[p.kind].name,
            temperature: p.temperature ?? 300,
            material: p.material ?? "",
          },
        ]
      : [],
  );
  return (
    <section className="network">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          wait(true);
          warn("");
          try {
            const d = await task("network", {
              nodes,
              voltage: Number(form.get("voltage")),
              duration: Number(form.get("duration")),
              ambient: Number(form.get("ambient")),
            });
            if (parts === useScene.getState().parts)
              useNet.setState({ record: d, index: 100, paint: true });
          } catch (e) {
            warn(String(e));
          } finally {
            wait(false);
          }
        }}
        onChange={() => useNet.setState({ record: undefined, paint: false })}
      >
        <fieldset disabled={busy}>
          <strong>Rede eletrotérmica · {nodes.length} nós</strong>
          <label>
            Barramento CC · V
            <input
              required
              type="number"
              step="any"
              name="voltage"
              defaultValue={r?.inputs.voltage ?? 10}
            />
          </label>
          <label>
            Ambiente · K
            <input
              required
              type="number"
              step="any"
              name="ambient"
              defaultValue={r?.inputs.ambient ?? 300}
            />
          </label>
          <label>
            Duração · s
            <input
              required
              type="number"
              step="any"
              name="duration"
              defaultValue={r?.inputs.duration ?? 10}
            />
          </label>
          <button className="primary" disabled={!nodes.length}>
            Calcular rede
          </button>
        </fieldset>
        {error && <div role="alert">{error}</div>}
      </form>
      {!r ? (
        <small>
          Em Propriedades, ative os nós térmicos e defina cada contato uma vez.
          As cargas resistivas estão em paralelo. Calor de Joule, condução e
          troca com o ambiente usam parâmetros prescritos. As funções
          específicas de motores, geradores e circuitos CA não são simuladas.
        </small>
      ) : (
        <div>
          <strong>
            Potência CC {r.total_W.toPrecision(5)} W · resíduo máximo{" "}
            {r.residual_J.toExponential(2)} J
          </strong>
          <label>
            {" "}
            Tempo {r.samples[index][0].toPrecision(4)} s{" "}
            <input
              aria-label="Tempo da rede"
              type="range"
              min="0"
              max="100"
              value={index}
              onChange={(e) =>
                useNet.setState({ index: e.target.valueAsNumber })
              }
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={paint}
              onChange={() => useNet.setState({ paint: !paint })}
            />{" "}
            Mapa 3D · azul mínimo a laranja máximo por nó
          </label>
          {["csv", "h5", "md"].map((k) => (
            <a
              key={k}
              download
              href={"/api/v1/studies/" + r.id + "/export/" + k}
            >
              {" "}
              ↓ {k.toUpperCase()}{" "}
            </a>
          ))}
          {r.inputs.nodes.map((n, i) => (
            <button key={n.id} onClick={() => select(n.id)}>
              <span style={{ color: heatColor(r, index, i) }}>●</span> {n.label}{" "}
              · {r.samples[index][i + 1].toFixed(4)} K ·{" "}
              {r.currents[i].toPrecision(4)} A · {r.power[i].toPrecision(4)} W
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
