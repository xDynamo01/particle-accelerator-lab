/// <reference types="vite/client" />
import { useState, useEffect } from "react";
import { useScene, parse } from "./model";
import { useLab, loadExperiment, saveExperiment } from "./Lab";
import { task } from "./tasks";
import { Heat, Plot, Branch } from "./Studies";
import multiphysics from "../../../docs/MULTIPHYSICS.md?raw";
import advanced from "../../../docs/ADVANCED.md?raw";
import boris from "../../../docs/BENCHMARKS.md?raw";
import field from "../../../docs/FIELD_BENCHMARKS.md?raw";
import geometry from "../../../docs/GEOMETRY_BENCHMARKS.md?raw";
import landau from "../../../docs/LANDAU.md?raw";
import speed from "../../../docs/ENSEMBLE_BENCHMARKS.md?raw";
type Job = {
  id: string;
  mode: string;
  peak_mb: number;
  state: string;
  solver_s?: number;
  elapsed_s?: number;
  error?: string;
  resumed?: boolean;
};
const status: Record<string, string> = {
  queued: "Na fila",
  running: "Calculando",
  saving: "Gravando",
  done: "Concluído",
  failed: "Falhou",
  cancelled: "Cancelado",
  paused: "Pausado",
};
function Console() {
  const [adapters, snapshot] = useState<
    {
      adapter: string;
      dedicated: number;
      shared: number;
      peak: number | null;
    }[]
  >();
  const [busy, wait] = useState(false);
  const [info, show] = useState<{ rss_mb: number; jobs: Job[] }>();
  const [error, warn] = useState("");
  const [gpu, device] = useState("Não disponível");
  useEffect(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      device(
        ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER),
      );
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    let active = true;
    async function update() {
      try {
        const r = await fetch("/api/v1/jobs");
        if (!r.ok) throw Error("Fila indisponível");
        const data = await r.json();
        if (active) {
          show(data);
          warn("");
        }
      } catch (e) {
        warn(String(e));
      }
    }
    void update();
    const timer = setInterval(update, 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <>
      <h1>Console e desempenho</h1>
      <p>
        Serviço · {info?.rss_mb} MiB · WebGL 2 · {gpu}
      </p>
      <small>
        Memória residente do processo filho por amostragem. Tempo total da
        execução inclui inicialização. A GPU renderiza a cena, o cálculo usa
        CPU.
      </small>
      {error && <div role="alert">{error}</div>}
      <button
        disabled={busy}
        onClick={async () => {
          wait(true);
          try {
            const response = await fetch("/api/v1/gpu");
            snapshot(await response.json());
          } catch {
            snapshot([]);
          } finally {
            wait(false);
          }
        }}
      >
        Medir GPU do computador
      </button>
      {adapters?.length === 0 && <small>Contadores WDDM indisponíveis.</small>}
      {adapters?.map((a, i) => (
        <p key={a.adapter}>
          GPU {i + 1} · dedicada {a.dedicated} MiB · compartilhada {a.shared}{" "}
          MiB · motor mais ocupado{" "}
          {a.peak === null ? "indisponível" : a.peak + "%"}
        </p>
      ))}
      <table>
        <thead>
          <tr>
            {[
              "Tarefa",
              "Modelo",
              "Etapa",
              "Pico · MiB",
              "Solver · s",
              "Total · s",
              "Ação / diagnóstico",
            ].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {info?.jobs.map((j) => (
            <tr key={j.id}>
              <td>{j.id.slice(0, 8)}</td>
              <td>{j.mode}</td>
              <td>
                {status[j.state]} {j.resumed && "· retomada"}
              </td>
              <td>{j.peak_mb}</td>
              <td>{j.solver_s?.toFixed(4) ?? "—"}</td>
              <td>{j.elapsed_s ?? "—"}</td>
              <td>
                {["running", "queued"].includes(j.state) ? (
                  <button
                    onClick={() =>
                      fetch("/api/v1/jobs/" + j.id, { method: "DELETE" }).catch(
                        (e) => warn(String(e)),
                      )
                    }
                  >
                    Cancelar
                  </button>
                ) : (
                  j.error
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
function Validation() {
  return (
    <>
      <h1>Validação científica</h1>
      <small>
        Relatórios da compilação local. Confira tolerâncias e modelos no
        diretório docs.
      </small>
      {[boris, field, geometry, landau, advanced, multiphysics, speed].map(
        (md, i) => {
          const rows = md
            .split("\n")
            .filter(
              (row) =>
                row.startsWith("|") &&
                !row.startsWith("|-") &&
                !row.startsWith("|:"),
            )
            .map((row) =>
              row
                .trim()
                .slice(1, -1)
                .split("|")
                .map((x) => x.trim()),
            );
          return (
            <details key={i} open={i === 0}>
              <summary>
                {md.split("\n")[0].replace(/^# /, "")} · {rows.length - 1} casos
              </summary>
              <small>{md.split("\n")[2]}</small>
              <table>
                <tbody>
                  {rows.map((row, k) => (
                    <tr key={k}>
                      {row.map((v, j) =>
                        k ? (
                          <td
                            key={j}
                            style={{
                              color:
                                v === "Passou"
                                  ? "#55c9a5"
                                  : v.includes("Falh")
                                    ? "#ff8066"
                                    : undefined,
                            }}
                          >
                            {v}
                          </td>
                        ) : (
                          <th key={j}>{v}</th>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          );
        },
      )}
    </>
  );
}
type Row = { id: string; name: string; modified: string };
type Entry = { name: string; mode: string; payload: Record<string, unknown> };
type Project = { version: number; name: string; entries: Entry[] };
const base = "/api/v1/projects";
async function request(path: string, init?: RequestInit) {
  const res = await fetch(base + path, init),
    data = await res.json();
  if (!res.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Arquivo incompatível ou parâmetros inválidos.",
    );
  return data;
}
function Layers({
  entry,
  resume,
}: {
  entry: Entry;
  resume: (mode: string, payload: Entry["payload"]) => void;
}) {
  const metadata = entry.payload.metadata as
    | {
        mode?: string;
        indices?: number[];
        inputs?: Record<string, string | number>;
      }
    | undefined;
  const [i, frame] = useState(0),
    [z, plane] = useState(0);
  const layers = entry.payload.volumes as
    | {
        potential?: number[][][][];
        thermal?: number[][][][];
        magnetic?: number[][][][];
        phase?: number[][][];
        density?: number[][][];
        field?: number[][];
        ac?: number[][];
      }
    | undefined;
  if (
    metadata?.mode &&
    metadata.inputs &&
    ["motor", "pair", "transient"].includes(metadata.mode)
  )
    return (
      <Branch
        mode={metadata.mode}
        rows={entry.payload.samples as number[][]}
        inputs={metadata.inputs}
        resume={(data) => resume(metadata.mode!, data)}
      />
    );
  if (!layers) return null;
  if (layers.ac)
    return (
      <Plot title="Corrente importada · A" column={2} series={layers.ac} />
    );
  const cubes = layers.potential ?? layers.thermal ?? layers.magnetic;
  const data = cubes ?? layers.density ?? layers.phase;
  if (!data) return null;
  const step = Math.min(i, data.length - 1);
  const volume = cubes?.[step];
  const index = volume ? Math.min(z, volume[0][0].length - 1) : 0;
  const matrix = volume
    ? volume[0].map((_, j) => volume.map((slice) => slice[j][index]))
    : (layers.phase ?? layers.density)![step];
  let max = 0;
  for (const row of matrix)
    for (const value of row) max = Math.max(max, Math.abs(value));
  return (
    <div style={{ maxWidth: 540 }}>
      <h3>
        {layers.thermal
          ? "Temperatura"
          : layers.magnetic
            ? "Campo magnético"
            : volume
              ? "Potencial"
              : layers.phase
                ? "Espaço de fase"
                : "Densidade"}{" "}
        · HDF5
      </h3>
      <label>
        Quadro importado {step + 1}/{data.length}
        <input
          type="range"
          min={0}
          max={data.length - 1}
          value={step}
          onChange={(e) => frame(e.target.valueAsNumber)}
        />
      </label>
      {volume &&
        (layers.thermal || layers.magnetic) &&
        metadata?.mode &&
        ["composite", "box", "empic"].includes(metadata.mode) &&
        metadata.inputs &&
        volume.length <= 25 &&
        volume.flat(2).length <= 15625 && (
          <button
            onClick={() =>
              resume(metadata.mode!, {
                ...metadata.inputs,
                ...(metadata.mode === "empic"
                  ? {
                      offset:
                        Number(metadata.inputs?.offset ?? 0) +
                        (metadata.indices?.[step] ?? step),
                    }
                  : {
                      [metadata.mode === "box" ? "frame" : "initial"]: volume
                        .flat(2)
                        .join(" "),
                    }),
              })
            }
          >
            {metadata.mode === "empic"
              ? "Reconstruir até este quadro"
              : "Retomar quadro térmico"}
          </button>
        )}
      {volume && (
        <label>
          Plano Z · {index}
          <input
            type="range"
            min={0}
            max={volume[0][0].length - 1}
            value={index}
            onChange={(e) => plane(e.target.valueAsNumber)}
          />
        </label>
      )}
      <Heat
        matrix={matrix}
        peak={max}
        min={layers.density || layers.magnetic || layers.thermal ? 0 : -max}
        x="X"
        y={layers.phase ? "Velocidade" : "Y"}
        unit={
          layers.thermal
            ? "K"
            : layers.magnetic
              ? "T"
              : volume
                ? "V"
                : layers.phase
                  ? "δf"
                  : "partículas/m²"
        }
      />
      {layers.field?.[step] && (
        <Plot
          series={layers.field[step].map((v, k) => [k, v])}
          title="Campo · V/m"
          time="Célula"
          column={1}
        />
      )}
    </div>
  );
}
function Replay({ entry }: { entry: Entry }) {
  const [message, notify] = useState(""),
    [running, wait] = useState(false);
  const meta = entry.payload.metadata as Record<string, unknown> | undefined;
  if (!meta) return null;
  const mode =
    entry.payload.format === "ark-runs/1" ? "run" : String(meta.mode);
  const valid = [
    "run",
    "network",
    "grid",
    "ac",
    "em",
    "mesh",
    "motor",
    "box",
    "empic",
    "composite",
    "relay",
    "transient",
    "pair",
    "csda",
    "plasma",
    "ensemble",
    "energy",
    "sweep",
    "concept",
    "pic",
  ].includes(mode);
  async function repeat() {
    wait(true);
    notify("Calculando…");
    try {
      const payload =
        mode === "run"
          ? {
              ...(meta!.inputs as object),
              experiment: JSON.stringify(meta!.experiment),
            }
          : meta!.inputs;
      const result = await task(mode, payload);
      const originalColumns = entry.payload.columns as string[];
      const legacy =
        mode === "transient" &&
        originalColumns.length === 4 &&
        originalColumns.every((c, i) => result.columns[i] === c) &&
        result.columns.length > 4;
      const compared = legacy
        ? result.samples.map((row: number[]) => row.slice(0, 4))
        : result.samples;
      const same =
        JSON.stringify(compared) === JSON.stringify(entry.payload.samples) &&
        Object.entries(entry.payload.volumes ?? {}).every(
          ([key, value]) =>
            JSON.stringify(result[key]) === JSON.stringify(value),
        );
      notify(
        (same
          ? legacy
            ? "As quatro colunas originais coincidem. A nova execução inclui as tensões nodais."
            : "Amostras e camadas coincidem"
          : "Foram encontradas diferenças") +
          " · nova execução " +
          result.id.slice(0, 8),
      );
    } catch (e) {
      notify(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <details>
        <summary>Metadados do HDF5</summary>
        <pre style={{ maxHeight: 230, overflow: "auto" }}>
          {JSON.stringify(meta, null, 2)}
        </pre>
      </details>
      {valid && (
        <button disabled={running} onClick={repeat}>
          Reproduzir no histórico
        </button>
      )}
      <p role="status">{message}</p>
    </>
  );
}
function Projects({ open }: { open: (s: string) => void }) {
  const [list, rows] = useState<Row[]>([]),
    [selected, pick] = useState<Row>();
  const [project, set] = useState<Project>(),
    [name, rename] = useState("Meu projeto");
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [series, plot] = useState<Entry>(),
    [column, choose] = useState(1);
  const modes = [
    "ensemble",
    "plasma",
    "energy",
    "concept",
    "sweep",
    "pic",
    "ac",
    "em",
    "mesh",
    "motor",
    "box",
    "empic",
    "composite",
    "relay",
    "transient",
    "pair",
    "csda",
  ];
  const [mode, change] = useState("energy");
  useEffect(() => {
    request("")
      .then(rows)
      .catch((e) => warn(String(e)));
  }, []);
  async function act(fn: () => Promise<void>) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  async function load(row: Row) {
    const data = await request("/" + row.id);
    set(data);
    pick(row);
    rename(row.name);
    plot(undefined);
  }
  async function save(doc: Project, create = false) {
    const row = await request(
      !create && selected
        ? "?key=" +
            selected.id +
            "&revision=" +
            encodeURIComponent(selected.modified)
        : "",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(doc),
      },
    );
    rows(await request(""));
    await load(row);
  }
  async function add(entries: Entry[]) {
    if (project)
      await save({ ...project, entries: [...project.entries, ...entries] });
  }
  async function restore(e: Entry) {
    if (e.mode === "network") {
      const result = await task("network", e.payload);
      plot({
        mode: "series",
        name: e.name,
        payload: { columns: result.columns, samples: result.samples },
      });
      choose(1);
      return;
    }
    if (e.mode === "series") {
      plot(e);
      choose(1);
      return;
    }
    if (e.mode === "studio") {
      const raw = JSON.stringify(e.payload);
      const data = parse(raw);
      loadExperiment(raw);
      useScene.getState().commit(data, data[0]?.id ?? "");
    } else
      localStorage.setItem(
        "ark.study.inputs." + e.mode,
        JSON.stringify(e.payload),
      );
    open(e.mode);
  }
  return (
    <>
      <h1>Projetos e experimentos</h1>
      <small>
        O projeto reúne cópias das entradas e séries importadas. Cada inclusão é
        salva no SQLite. Abrir substitui o rascunho do ambiente.
      </small>
      <fieldset disabled={busy}>
        <input
          aria-label="Nome do projeto"
          value={name}
          maxLength={80}
          onChange={(e) => rename(e.target.value)}
        />
        <button
          className="primary"
          onClick={() =>
            act(() => save({ name, version: 2, entries: [] }, true))
          }
        >
          Criar projeto
        </button>
        <select
          aria-label="Projeto salvo"
          value={selected?.id ?? ""}
          onChange={(e) =>
            act(() => load(list.find((r) => r.id === e.target.value)!))
          }
        >
          <option disabled value="">
            Escolher projeto
          </option>
          {list.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.id.slice(0, 5)}
            </option>
          ))}
        </select>
        <label>
          Importar projeto JSON
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f)
                void act(async () => {
                  if (f.size > 16000000) throw Error("Máximo 16 MB");
                  await save(JSON.parse(await f.text()), true);
                });
            }}
          />
        </label>
      </fieldset>
      {error && <div role="alert">{error}</div>}
      {project && (
        <>
          <h2>
            {project.name} · {project.entries.length} / 100
          </h2>
          <fieldset disabled={busy}>
            <button onClick={() => act(() => save({ ...project, name }))}>
              Renomear
            </button>
            <button
              onClick={() =>
                act(() =>
                  save(
                    { ...project, name: name.slice(0, 70) + " · cópia" },
                    true,
                  ),
                )
              }
            >
              Duplicar projeto
            </button>
            <a href={base + "/" + selected?.id} download="projeto.ark.json">
              Exportar projeto
            </a>
            <button
              onClick={() =>
                act(async () => {
                  const raw = saveExperiment(useScene.getState().parts);
                  if (!raw) throw Error("Revise a montagem");
                  await add([
                    {
                      name: useLab.getState().config.name || "Bancada 3D",
                      mode: "studio",
                      payload: JSON.parse(raw),
                    },
                  ]);
                })
              }
            >
              Incluir bancada
            </button>
            <select
              aria-label="Ambiente do rascunho"
              value={mode}
              onChange={(e) => change(e.target.value)}
            >
              {modes.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <button
              onClick={() =>
                act(async () => {
                  const raw = localStorage.getItem("ark.study.inputs." + mode);
                  if (!raw)
                    throw Error("Abra e edite o estudo antes de incluí-lo.");
                  await add([
                    {
                      mode,
                      name: mode + " · " + (project.entries.length + 1),
                      payload: JSON.parse(raw),
                    },
                  ]);
                })
              }
            >
              Incluir rascunho
            </button>
            <button
              onClick={() =>
                act(async () => {
                  const response = await fetch("/api/v1/studies?mode=network");
                  if (!response.ok) throw Error("Histórico indisponível.");
                  const [row] = await response.json();
                  if (!row)
                    throw Error("Calcule uma rede na bancada primeiro.");
                  const record = await fetch("/api/v1/studies/" + row.id);
                  if (!record.ok) throw Error("Rede indisponível.");
                  await add([
                    {
                      mode: "network",
                      name: "Rede · " + row.created,
                      payload: (await record.json()).inputs,
                    },
                  ]);
                })
              }
            >
              Incluir última rede calculada
            </button>
            <label>
              Importar série HDF5
              <input
                type="file"
                accept=".h5,.hdf5"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f)
                    void act(
                      async () =>
                        await add(
                          await request("/import/h5", {
                            method: "POST",
                            body: f,
                          }),
                        ),
                    );
                }}
              />
            </label>
          </fieldset>
          <small>
            Importe somente arquivos Particle Accelerator Lab de origem confiável. São importadas
            as séries, as camadas disponíveis e as entradas compatíveis. O
            histórico permanece intacto.
          </small>
          <table>
            <tbody>
              {project.entries.map((entry, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{entry.name}</td>
                  <td>{entry.mode}</td>
                  <td>
                    <button
                      disabled={busy}
                      onClick={() => act(async () => restore(entry))}
                    >
                      {entry.mode === "network"
                        ? "Recalcular rede"
                        : entry.mode === "series"
                          ? "Visualizar série"
                          : "Abrir experimento"}
                    </button>
                  </td>
                  <td>
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(() =>
                          add([
                            {
                              ...entry,
                              name: entry.name.slice(0, 90) + " · cópia",
                            },
                          ]),
                        )
                      }
                    >
                      Criar cópia
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {series && (
            <>
              <Replay key={project.entries.indexOf(series)} entry={series} />
              <Layers
                key={project.entries.indexOf(series)}
                entry={series}
                resume={(mode, payload) => {
                  localStorage.setItem(
                    "ark.study.inputs." + mode,
                    JSON.stringify(payload),
                  );
                  open(mode);
                }}
              />
              <select
                aria-label="Coluna importada"
                value={column}
                onChange={(e) => choose(Number(e.target.value))}
              >
                {(series.payload.columns as string[]).map(
                  (k, i) =>
                    i > 0 && (
                      <option key={i} value={i}>
                        {k}
                      </option>
                    ),
                )}
              </select>
              <Plot
                series={series.payload.samples as number[][]}
                title={(series.payload.columns as string[])[column]}
                time={(series.payload.columns as string[])[0]}
                column={column}
              />
            </>
          )}
        </>
      )}
    </>
  );
}
export default function Workspace({
  mode,
  open,
}: {
  mode: string;
  open: (s: string) => void;
}) {
  return (
    <section className="study hub">
      {mode === "projects" ? (
        <Projects open={open} />
      ) : mode === "console" ? (
        <Console />
      ) : (
        <Validation />
      )}
    </section>
  );
}
