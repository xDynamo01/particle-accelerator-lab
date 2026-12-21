import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { Download, RefreshCw } from "lucide-react";
import { parse, useScene } from "./model";
import { loadExperiment, useLab, type Result } from "./Lab";
import { task } from "./tasks";
type Row = { id: string; label: string; created: string };
type Check = {
  steps: number[];
  differences_m: number[];
  order: number | null;
  fine_error_m: number | null;
};
type RecordData = Row &
  Result & {
    runtime_s?: number;
    experiment: unknown;
    convergence: Check | null;
    inputs: {
      steps: number;
      dt: number;
      mass: number;
      charge: number;
      magnetic: number[];
      electric: number[];
      velocity: number[];
    };
  };
const units = [
  "Tempo · s",
  "X · m",
  "Y · m",
  "Z · m",
  "Vx · m/s",
  "Vy · m/s",
  "Vz · m/s",
  "Energia · J",
];
const exp = (n: number) => n.toExponential(3);
const base = "/api/v1/runs";
async function request(path: string, post = false) {
  const response = await fetch(base + path, { method: post ? "POST" : "GET" });
  if (!response.ok)
    throw Error(
      (await response.json()).detail || "Falha ao abrir o histórico.",
    );
  return response.json();
}
function Stats({ data, name }: { data: RecordData; name: string }) {
  const end = data.samples.at(-1)!;
  const { velocity: v, magnetic: b, electric, mass, charge } = data.inputs;
  const B = Math.hypot(...b);
  const radius =
    data.reference && charge && B && electric.every((x) => x === 0)
      ? (mass *
          Math.hypot(
            v[1] * b[2] - v[2] * b[1],
            v[2] * b[0] - v[0] * b[2],
            v[0] * b[1] - v[1] * b[0],
          )) /
        (Math.abs(charge) * B * B)
      : null;
  return (
    <div>
      <strong>
        {name} · {data.label}
      </strong>
      <small>
        {data.inputs.steps} passos · Δt {exp(data.inputs.dt)} s
      </small>
      <small>
        Final {exp(end[0])} s · K {exp(end[7])} J
      </small>
      <small>
        {data.model} ·{" "}
        {data.runtime_s === undefined
          ? "tempo indisponível"
          : exp(data.runtime_s) + " s de cálculo"}
      </small>
      <small>
        |B externo| {exp(B)} T
        {radius !== null && Number.isFinite(radius)
          ? " · raio de Larmor " + exp(radius) + " m"
          : ""}
      </small>
      <small>Resíduo máx. {exp(data.max_residual_J)} J</small>
      <small>
        {data.reference
          ? "Erro máx. " + exp(data.reference.max_position_error_m) + " m"
          : "Campo não uniforme · sem solução exata"}
      </small>
    </div>
  );
}
export default function Analysis({ restore }: { restore: () => void }) {
  const last = useLab((s) => s.result?.id);
  const busy = useLab((s) => s.busy);
  const [rows, list] = useState<Row[]>([]);
  const [first, choose] = useState("");
  const [second, compare] = useState("");
  const [pair, show] = useState<RecordData[]>([]);
  const [column, plot] = useState(1);
  const [error, fail] = useState("");
  const [checking, wait] = useState(false);
  const [a, b] = pair;
  useEffect(() => {
    let active = true;
    request("")
      .then((items: Row[]) => {
        if (active) {
          list(items);
          choose(items.find((r) => r.id === last)?.id ?? items[0]?.id ?? "");
          compare("");
        }
      })
      .catch((e) => fail(String(e)));
    return () => {
      active = false;
    };
  }, [last]);
  useEffect(() => {
    let active = true;
    show([]);
    fail("");
    if (first)
      Promise.all(
        [first, second].filter(Boolean).map((key) => request("/" + key)),
      )
        .then((values) => {
          if (active) show(values);
        })
        .catch((e) => fail(String(e)));
    return () => {
      active = false;
    };
  }, [first, second]);
  async function refine() {
    wait(true);
    fail("");
    try {
      const cv = (await task("refine", { key: a.id })).convergence;
      show((current) =>
        current.map((r) => (r.id === a.id ? { ...r, convergence: cv } : r)),
      );
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  function reopen() {
    try {
      const raw = JSON.stringify(a.experiment);
      const parts = parse(raw);
      loadExperiment(raw);
      useScene.getState().commit(parts, parts[0]?.id ?? "");
      useLab.setState({
        result: a,
        index: a.samples.length - 1,
        playing: false,
      });
      restore();
    } catch {
      fail("A montagem arquivada é incompatível.");
    }
  }
  const options = (skip = "") =>
    rows
      .filter((r) => r.id !== skip)
      .map((r) => (
        <option key={r.id} value={r.id}>
          {r.label} · {new Date(r.created).toLocaleString("pt-BR")} ·{" "}
          {r.id.slice(0, 5)}
        </option>
      ));
  const check = a?.convergence;
  return (
    <section className="analysis">
      <div className="filters">
        <label>
          Execução A
          <select
            aria-label="Execução A"
            disabled={checking}
            value={first}
            onChange={(e) => {
              choose(e.target.value);
              if (e.target.value === second) compare("");
            }}
          >
            {options()}
          </select>
        </label>
        <label>
          Comparar B
          <select
            aria-label="Comparar B"
            disabled={checking}
            value={second}
            onChange={(e) => compare(e.target.value)}
          >
            <option value="">Sem comparação</option>
            {options(first)}
          </select>
        </label>
        <label>
          Grandeza
          <select
            aria-label="Grandeza"
            value={column}
            onChange={(e) => plot(+e.target.value)}
          >
            {units.slice(1).map((u, i) => (
              <option value={i + 1} key={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
        {a && (
          <>
            <button disabled={busy || checking} onClick={reopen}>
              <RefreshCw />
              Restaurar A
            </button>
            {["csv", "h5", "md"].map((fmt, i) => (
              <a
                key={fmt}
                download
                href={
                  base +
                  "/" +
                  a.id +
                  "/export/" +
                  fmt +
                  (b ? "?other=" + b.id : "")
                }
              >
                <Download />
                {["CSV", "HDF5", "Relatório"][i]}
              </a>
            ))}
          </>
        )}
      </div>
      {error && <div role="alert">{error}</div>}
      {!rows.length && !error && (
        <small>Simule uma partícula para registrar a primeira execução.</small>
      )}
      {a && (
        <div className="plots">
          <div style={{ minWidth: 0 }}>
            <ResponsiveContainer width="100%" height={155}>
              <LineChart margin={{ left: 5, right: 22, top: 9, bottom: 3 }}>
                <CartesianGrid stroke="#243a50" strokeDasharray="3 4" />
                <XAxis
                  type="number"
                  dataKey="t"
                  domain={[0, "dataMax"]}
                  tickFormatter={exp}
                  tick={{ fontSize: 10 }}
                  stroke="#91a9bf"
                />
                <YAxis
                  width={75}
                  domain={["auto", "auto"]}
                  tickFormatter={exp}
                  tick={{ fontSize: 10 }}
                  stroke="#91a9bf"
                />
                <Tooltip
                  contentStyle={{
                    background: "#091525",
                    borderColor: "#26394e",
                  }}
                  formatter={(n) => exp(Number(n))}
                  labelFormatter={(n) => "t = " + exp(Number(n)) + " s"}
                />
                {pair.map((r, i) => (
                  <Line
                    key={r.id}
                    name={(i ? "B" : "A") + " · " + units[column]}
                    data={r.samples.map((row) => ({
                      t: row[0],
                      value: row[column],
                    }))}
                    dataKey="value"
                    isAnimationActive={false}
                    dot={false}
                    strokeWidth={1.7}
                    stroke={i ? "#ffbd60" : "#41d6e6"}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
            <small className="text-center">Tempo · s</small>
          </div>
          <div className="diagnostics">
            <Stats data={a} name="A" />
            {b && <Stats data={b} name="B" />}
          </div>
          <div>
            <button disabled={checking} onClick={refine}>
              {checking ? "Refinando…" : "Testar convergência de A"}
            </button>
            {check ? (
              <div data-testid="convergence">
                <small>Passos {check.steps.join(" / ")}</small>
                <small>
                  Diferenças máximas {check.differences_m.map(exp).join(" / ")}{" "}
                  m
                </small>
                <small>
                  Ordem {check.order?.toFixed(3) ?? "indeterminada"}
                </small>
                <small>
                  {check.fine_error_m == null
                    ? "Sem estimativa confiável"
                    : "Erro estimado no passo fino " +
                      exp(check.fine_error_m) +
                      " m"}
                </small>
              </div>
            ) : (
              <small>
                Repete a mesma duração com Δt/2 e Δt/4. Compara posições nos
                tempos comuns.
              </small>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
