import { useState } from "react";
import "./studies.css";
import { task } from "./tasks";
const modes = {
  composite: [
    "Malha A/B/C",
    "−Pico (K) · resíduo (J).",
    "power",
    "film",
    "kb",
    "kc",
    "contact",
  ],
  relay: [
    "Histerese",
    "−Perda (J/m³) · desvio final de M (A/m). Exige ciclo fechado.",
    "amplitude",
    "coercivity",
  ],
  pair: [
    "PIC de duas espécies",
    "−Deriva de energia · momento final absoluto. Limite de 2%.",
    "ratio",
    "electron",
    "ion",
  ],
  transient: [
    "Transiente",
    "Tensão final (V) · resíduo nodal (A).",
    "duration",
    "scale",
  ],
  mesh: ["Rede CA", "−Perdas (W) · resíduo nodal (A).", "frequency", "span"],
  motor: [
    "Motor CC",
    "Rendimento integrado · resíduo (J).",
    "voltage",
    "load",
    "knee",
    "resistance",
    "memory",
    "threshold",
  ],
  box: [
    "Condução 3D",
    "−Pico (K) · resíduo (J).",
    "power",
    "duration",
    "conductivity",
  ],
  empic: [
    "PIC eletromagnético",
    "−Erro relativo de frequência · deriva máxima de 2%.",
    "ratio",
    "density",
    "step",
    "spread",
  ],
  concept: [
    "Particle Accelerator Lab conceitual",
    "Potência líquida inferior (W) · meia faixa (W). Exclui carga excessiva e campo insuficiente.",
    "current",
    "heat",
    "resistance",
    "efficiency",
  ],
  energy: [
    "Energia e calor",
    "−Pico (K) · resíduo (J). Exclui violações de temperatura ou potência.",
    "power",
    "conductance",
    "efficiency",
    "mass",
  ],
  plasma: [
    "Plasma 1D",
    "−Erro do ajuste · deriva relativa máxima de 1,2%.",
    "alpha",
    "temperature",
    "density",
  ],
  ac: [
    "RLC série",
    "Fator de potência · resíduo de energia (J).",
    "frequency",
    "resistance",
    "permeability",
    "capacitance",
  ],
  em: [
    "Onda transversal",
    "−Erro de frequência · deriva máxima de 2%.",
    "ratio",
    "density",
    "step",
  ],
  pic: [
    "Plasma 3D",
    "−Erro relativo de frequência · deriva de energia máxima de 2%.",
    "amplitude",
    "length",
    "density",
  ],
  ensemble: [
    "Partículas",
    "Sobreviventes · erro de trabalho (J).",
    "speed",
    "electric",
    "magnetic",
    "spread",
  ],
  network: [
    "Rede",
    "−Pico de temperatura (K) · resíduo (J).",
    "voltage",
    "ambient",
    "duration",
  ],
};
type Mode = keyof typeof modes;
const labels = {
  start: "Início",
  stop: "Fim",
  points: "Pontos",
  budget: "Orçamento",
  parts: "Partes",
  part: "Executar parte",
};
type Plan = Record<keyof typeof labels, number> & {
  mode: Mode;
  axis: string;
  base: Record<string, unknown>;
};
type Result = { inputs: Plan; samples: number[][]; id?: string };
function download(data: unknown, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function request(url: string, body?: unknown) {
  const r = await fetch(
    "/api/v1/" + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const value = await r.json();
  if (!r.ok)
    throw Error(
      typeof value.detail === "string"
        ? value.detail
        : (value.detail?.[0]?.msg ?? "Dados incompatíveis"),
    );
  return value;
}
export default function Grid() {
  const [mode, select] = useState<Mode>("concept"),
    [p, set] = useState<Plan>(),
    [result, show] = useState<Result>(),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  const [verified, verify] = useState("");
  async function act(fn: () => Promise<void>) {
    lock(true);
    warn("");
    verify("");
    show(undefined);
    try {
      await fn();
    } catch (e) {
      warn(String(e));
    } finally {
      lock(false);
    }
  }
  async function latest(key: string) {
    const list = await request("studies?mode=" + key);
    if (!list.length) throw Error("Execute primeiro um estudo nesse ambiente.");
    return request("studies/" + list[0].id);
  }
  async function read(file: File) {
    if (file.size > 2000000) throw Error("Limite de 2 MB por arquivo.");
    return JSON.parse(await file.text());
  }
  return (
    <section className="study hub">
      <h1>Grades de parâmetros</h1>
      <p>
        Parta de uma execução salva. Varie um parâmetro nas unidades do estudo e
        maximize a pontuação em até 24 pontos. Para dividir o trabalho, salve o
        plano JSON e use Participar de grade compartilhada no controlador de
        cada computador. Selecione o mesmo arquivo na pasta compartilhada.
        Importe global.json em Unir resultados ou escolha partes manualmente.
      </p>
      <fieldset disabled={busy}>
        <select
          aria-label="Estudo base"
          value={mode}
          onChange={(e) => {
            select(e.target.value as Mode);
            set(undefined);
            show(undefined);
          }}
        >
          {Object.entries(modes).map(([k, v]) => (
            <option key={k} value={k}>
              {v[0]}
            </option>
          ))}
        </select>
        <button
          onClick={() =>
            act(async () => {
              const base = (await latest(mode)).inputs,
                axis = modes[mode][2],
                x = base[axis];
              set({
                base,
                mode,
                axis,
                start: x,
                stop: x + Math.abs(x) * 0.1 || 1,
                points: 4,
                budget: 8,
                parts: 1,
                part: 1,
              });
            })
          }
        >
          Usar última execução
        </button>
        <button
          onClick={() =>
            act(async () => {
              const r = await latest("grid");
              set(r.inputs);
              select(r.inputs.mode);
              show(r);
            })
          }
        >
          Reabrir última grade
        </button>
        <label>
          Importar plano
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                act(async () => {
                  const plan = await request("grid/check", await read(file));
                  select(plan.mode);
                  set(plan);
                });
            }}
          />
        </label>
      </fieldset>
      {p && (
        <>
          <details>
            <summary>Condições fixas</summary>
            <pre>{JSON.stringify(p.base, null, 2)}</pre>
          </details>
          <fieldset disabled={busy}>
            <label>
              Parâmetro
              <select
                value={p.axis}
                onChange={(e) => {
                  const axis = e.target.value,
                    x = Number(p.base[axis]);
                  set({
                    ...p,
                    axis,
                    start: x,
                    stop: x + Math.abs(x) * 0.1 || 1,
                  });
                  show(undefined);
                }}
              >
                {modes[p.mode].slice(2).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
              <label key={k}>
                {labels[k]}
                <input
                  type="number"
                  step="any"
                  value={Number.isFinite(p[k]) ? p[k] : ""}
                  onChange={(e) => {
                    set({ ...p, [k]: e.target.valueAsNumber });
                    show(undefined);
                  }}
                />
              </label>
            ))}
            <button
              onClick={() =>
                act(async () =>
                  download(await request("grid/check", p), "plano"),
                )
              }
            >
              Salvar plano
            </button>
            <button
              className="primary"
              onClick={() => act(async () => show(await task("grid", p)))}
            >
              Executar grade
            </button>
          </fieldset>
        </>
      )}
      <label>
        Unir resultados JSON de origem confiável{" "}
        <input
          disabled={busy}
          type="file"
          multiple
          accept=".json"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length)
              act(async () => {
                if (files.length > 8) throw Error("Máximo de oito partes.");
                const data = await Promise.all(files.map(read));
                const samples = await request("grid/merge", data);
                set(undefined);
                show({ inputs: data[0].inputs, samples });
              });
          }}
        />
      </label>
      {busy && <p role="status">Processando…</p>}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <h2>
            {modes[result.inputs.mode][0]} ·{" "}
            {result.id
              ? "Parte " + result.inputs.part + " de " + result.inputs.parts
              : "Classificação global"}
          </h2>
          <p>
            Pontuação e diagnóstico em ordem de coluna ·{" "}
            {modes[result.inputs.mode][1]}
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Ponto",
                  result.inputs.axis,
                  "Pontuação",
                  "Diagnóstico",
                  "Elegível",
                  "Posição",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.samples.map((row) => (
                <tr key={row[0]}>
                  {row.map((x, i) => (
                    <td key={i}>
                      {i === 4
                        ? x
                          ? "Sim"
                          : "Não"
                        : i === 5 && !x
                          ? "—"
                          : Number(x.toPrecision(7))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button
            onClick={() =>
              download(
                {
                  inputs: result.id
                    ? result.inputs
                    : { ...result.inputs, parts: 1, part: 1 },
                  samples: result.samples,
                },
                result.id ? "parte-" + result.inputs.part : "classificacao",
              )
            }
          >
            Salvar resultado JSON
          </button>
          {!result.id && (
            <>
              <button
                disabled={busy}
                onClick={async () => {
                  lock(true);
                  verify("Recalculando…");
                  try {
                    const local = await task("grid", {
                      ...result.inputs,
                      parts: 1,
                      part: 1,
                    });
                    verify(
                      JSON.stringify(local.samples) ===
                        JSON.stringify(result.samples)
                        ? "Todos os pontos coincidem com o cálculo local."
                        : "Há diferenças em relação ao cálculo local. Confira as partes.",
                    );
                  } catch (e) {
                    verify(String(e));
                  } finally {
                    lock(false);
                  }
                }}
              >
                Conferir por recálculo local
              </button>
              <p role="status">{verified}</p>
            </>
          )}
          {result.id &&
            ["csv", "h5", "md"].map((fmt) => (
              <a
                key={fmt}
                href={"/api/v1/studies/" + result.id + "/export/" + fmt}
                download
              >
                {" "}
                · {fmt.toUpperCase()}
              </a>
            ))}
        </>
      )}
    </section>
  );
}
