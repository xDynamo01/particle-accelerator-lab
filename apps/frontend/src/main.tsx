import { Inspection, useInspection } from "./Inspection";
import { Capture } from "./Capture";
import { MoveUpRight } from "lucide-react";
import { Presets } from "./Presets";
import { useLab } from "./Lab";
import { BookOpen } from "lucide-react";
import { GeometryPanel, ShapeEdit } from "./Geometry";
import { Spline, Torus } from "lucide-react";
import { createRoot } from "react-dom/client";
import { useState, useEffect, type PointerEvent } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import {
  Orbit,
  Search,
  Grid3X3,
  Focus,
  Box,
  Layers,
  SlidersHorizontal,
  Mouse,
  Activity,
  Cylinder,
  CircleDot,
  Magnet,
  ScanLine,
  Radio,
} from "lucide-react";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./style.css";
import { Playback, Experiment, Material, loadCatalog } from "./Lab";
import { Current, FieldPanel } from "./Fields";
import { Status } from "./Status";
import { lazy, Suspense } from "react";
const Grid = lazy(() => import("./Grid"));
const Workspace = lazy(() => import("./Workspace"));
const Studies = lazy(() => import("./Studies"));
const Analysis = lazy(() => import("./Analysis"));
const Preview = lazy(() =>
  import("./Scene").then((m) => ({ default: m.Preview })),
);
const Scene = lazy(() => import("./Scene").then((m) => ({ default: m.Scene })));
import { ModuleEditor, Network, Hierarchy } from "./Network";
import { Tools, Edit, add } from "./Editor";
import { catalog, useScene, serialize, type Kind } from "./model";
const icons: Partial<Record<Kind, typeof Box>> = {
  arc: Spline,
  torus: Torus,
  helix: Orbit,
  tube: Cylinder,
  chamber: Box,
  coil: Magnet,
  loop: CircleDot,
  source: Radio,
  detector: ScanLine,
};
const kinds = Object.keys(catalog) as Kind[];
function Legend() {
  const { config, result, index } = useLab();
  const velocity = result?.samples[index]?.slice(4, 7) ?? config.velocity;
  return (
    <small className="vector-key">
      Direções normalizadas ·{" "}
      <span style={{ color: "#ffbd60" }}>
        |v| {Math.hypot(...velocity).toExponential(3)} m/s
      </span>{" "}
      ·{" "}
      <span style={{ color: "#b29cff" }}>
        |E| {Math.hypot(...config.electric).toExponential(3)} V/m
      </span>
    </small>
  );
}
function App() {
  const [mode, switchMode] = useState("studio");
  const [tab, changeTab] = useState("scene");
  const name = useLab((s) => s.config.name);
  const { parts, selected, select } = useScene();
  useEffect(() => localStorage.setItem("ark.draft", serialize(parts)), [parts]);
  useEffect(loadCatalog, []);
  const active = parts.find((p) => p.id === selected);
  const [preview, previewKind] = useState<Kind>();
  const [showPreview, togglePreview] = useState(false);
  const [query, search] = useState("");
  const inspecting = useInspection((s) => s.open);
  const spread = useInspection((s) => s.spread);
  const [ortho, project] = useState(false);
  const [vectors, toggleVectors] = useState(false);
  const [recording, record] = useState(false);
  const [reset, home] = useState(0);
  const [layout, resize] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ark.layout") || "null");
      if (
        saved &&
        typeof saved.grid === "boolean" &&
        [saved.left, saved.right, saved.bottom].every(Number.isFinite)
      )
        return {
          left: Math.max(205, Math.min(saved.left, innerWidth * 0.32)),
          right: Math.max(205, Math.min(saved.right, innerWidth * 0.32)),
          bottom: Math.max(105, Math.min(saved.bottom, innerHeight * 0.45)),
          grid: saved.grid as boolean,
        };
    } catch {
      /* reset damaged preferences only */
    }
    return { left: 245, right: 278, bottom: 190, grid: true };
  });
  useEffect(
    () => localStorage.setItem("ark.layout", JSON.stringify(layout)),
    [layout],
  );
  function drag(axis: string, e: PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const node = e.currentTarget as HTMLElement;
    node.onpointermove = (m) => {
      if (!node.hasPointerCapture(m.pointerId)) return;
      const value =
        axis === "left"
          ? m.clientX
          : axis === "right"
            ? innerWidth - m.clientX
            : innerHeight - m.clientY - 26;
      resize({
        ...layout,
        [axis]: Math.max(
          axis === "bottom" ? 105 : 205,
          Math.min(
            value,
            axis === "bottom" ? innerHeight * 0.45 : innerWidth * 0.32,
          ),
        ),
      });
    };
  }
  return (
    <main
      style={{
        gridTemplateColumns:
          "min(" +
          layout.left +
          "px,29vw) 5px 1fr 5px min(" +
          layout.right +
          "px,30vw)",
        gridTemplateRows: "58px 1fr 5px min(" + layout.bottom + "px,42vh) 27px",
      }}
    >
      <Playback />
      <header>
        <Orbit size={29} color="#41d6e6" />
        <strong>Particle Accelerator Lab</strong>
        <span>Research Studio</span>
        <i />
        <select
          disabled={recording}
          className="mode"
          aria-label="Ambiente"
          value={mode}
          onChange={(e) => {
            switchMode(e.target.value);
            useLab.setState({ playing: false });
          }}
        >
          <option value="studio">Bancada 3D</option>
          <option value="ensemble">Conjunto de partículas</option>
          <option value="plasma">Plasma eletrostático</option>
          <option value="energy">Energia e calor</option>
          <option value="concept">Particle Accelerator Lab conceitual</option>
          <option value="grid">Grades de parâmetros</option>
          <option value="ac">Circuito CA e calor</option>
          <option value="composite">Malha térmica A/B/C</option>
          <option value="relay">Histerese escalar</option>
          <option value="transient">Transiente com diodos</option>
          <option value="pair">PIC de duas espécies</option>
          <option value="csda">Perda em materiais</option>
          <option value="mesh">Redes de circuitos CA</option>
          <option value="motor">Motor CC</option>
          <option value="box">Condução 3D</option>
          <option value="empic">PIC eletromagnético</option>
          <option value="em">Onda eletromagnética</option>
          <option value="pic">Plasma 3D · PIC</option>
          <option value="projects">Projetos</option>
          <option value="console">Console e desempenho</option>
          <option value="validation">Validação científica</option>
          <option value="sweep">Varredura e otimização</option>
        </select>
        <div className="grow" />
        {mode === "studio" && (
          <input
            className="project-name"
            aria-label="Nome do experimento"
            placeholder="Nome do experimento"
            maxLength={40}
            key={name}
            defaultValue={name ?? ""}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const value = e.currentTarget.value.trim() || undefined;
              if (value !== name)
                useLab.setState((s) => ({
                  config: { ...s.config, name: value },
                }));
            }}
          />
        )}
        {mode === "studio" && <Tools />}
        <Status />
      </header>
      {mode !== "studio" ? (
        <Suspense fallback={<div>Carregando…</div>}>
          {mode === "grid" ? (
            <Grid />
          ) : ["projects", "console", "validation"].includes(mode) ? (
            <Workspace mode={mode} open={switchMode} key={mode} />
          ) : (
            <Studies
              studio={() => switchMode("studio")}
              mode={mode}
              key={mode}
            />
          )}
        </Suspense>
      ) : (
        <>
          <aside>
            <h2>
              <Layers />
              Biblioteca
            </h2>
            <label className="search">
              <Search />
              <input
                placeholder="Buscar componente"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <details
              className="jog"
              onToggle={(e) => togglePreview(e.currentTarget.open)}
            >
              <summary>Prévia 3D · arraste para girar</summary>
              {showPreview && (
                <>
                  <div style={{ height: 135 }}>
                    <Suspense>
                      <Preview kind={preview ?? active?.kind ?? "coil"} />
                    </Suspense>
                  </div>
                  <small>
                    {catalog[preview ?? active?.kind ?? "coil"].name}
                  </small>
                </>
              )}
            </details>
            {Array.from(new Set(kinds.map((k) => catalog[k].group))).map(
              (group) => {
                const list = kinds.filter(
                  (k) =>
                    catalog[k].group === group &&
                    catalog[k].name.toLowerCase().includes(query.toLowerCase()),
                );
                return (
                  list.length > 0 && (
                    <section key={group}>
                      <h3>{group}</h3>
                      {list.map((k) => {
                        const Icon = icons[k] ?? Box,
                          item = catalog[k];
                        return (
                          <button
                            className="item"
                            key={k}
                            title={"Adicionar " + item.name}
                            onMouseEnter={() => previewKind(k)}
                            onFocus={() => previewKind(k)}
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData("ark", k)
                            }
                            onClick={() => add(k)}
                          >
                            <Icon color={item.color} />
                            <div>
                              {item.name}
                              <small>
                                {item.length
                                  ? item.length + " m"
                                  : "Paramétrica"}
                              </small>
                            </div>
                          </button>
                        );
                      })}
                    </section>
                  )
                );
              },
            )}
          </aside>
          <div className="handle" onPointerDown={(e) => drag("left", e)} />
          <article>
            <nav>
              <Box />
              <button
                title="Alternar projeção"
                disabled={recording}
                aria-pressed={ortho}
                onClick={() => project(!ortho)}
              >
                {ortho ? "Ortográfica" : "Perspectiva"}
              </button>
              <button
                title="Inspecionar montagem"
                aria-expanded={inspecting}
                onClick={() => useInspection.setState({ open: !inspecting })}
              >
                <SlidersHorizontal />
              </button>
              <Capture recording={recording} onRecord={record} />
              <button
                title="Vetores de velocidade e campo elétrico"
                aria-pressed={vectors}
                onClick={() => toggleVectors(!vectors)}
              >
                <MoveUpRight />
              </button>
              <div className="grow" />
              <button
                title="Grade"
                aria-pressed={layout.grid}
                onClick={() => resize({ ...layout, grid: !layout.grid })}
              >
                <Grid3X3 />
              </button>
              <button
                disabled={recording}
                title="Restaurar câmera"
                onClick={() => {
                  useInspection.setState({
                    camera: "Oblíqua",
                    cut: "",
                    spread: 0,
                    opacity: 1,
                  });
                  home(reset + 1);
                }}
              >
                <Focus />
              </button>
            </nav>
            <div
              className="view"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const k = e.dataTransfer.getData("ark") as Kind;
                if (kinds.includes(k)) add(k);
              }}
            >
              <Suspense fallback={<section>Carregando cena…</section>}>
                <Scene
                  recording={recording}
                  vectors={vectors}
                  ortho={ortho}
                  grid={layout.grid}
                  reset={reset}
                />
                {vectors && !spread && <Legend />}
                <Inspection recording={recording} />
              </Suspense>
              <small className="hint">
                <Mouse />
                Orbitar · Arraste direito para mover · Roda para zoom
              </small>
            </div>
          </article>
          <div className="handle" onPointerDown={(e) => drag("right", e)} />
          <aside>
            <h2>
              <SlidersHorizontal />
              Propriedades
            </h2>
            {active ? (
              <section>
                <h1>{catalog[active.kind].name}</h1>
                <small>{catalog[active.kind].group}</small>
                {(active.kind === "helix" ||
                  active.kind === "coil" ||
                  active.kind === "loop") && (
                  <Current key={"current-" + active.id} part={active} />
                )}
                {active.shape && <ShapeEdit part={active} key={active.id} />}
                <Edit part={active} />
                <ModuleEditor part={active} key={"node" + active.id} />
                <Material key={active.id} part={active} />
                {!active.shape && (
                  <>
                    <h3>Dimensões</h3>
                    <p>
                      Comprimento <b>{catalog[active.kind].length} m</b>
                    </p>
                    <p>
                      Raio <b>{catalog[active.kind].r} m</b>
                    </p>
                  </>
                )}
                <h3>Modelo físico</h3>
                <p>
                  {active.current
                    ? "Filamentos no vácuo"
                    : active.node
                      ? "Nó térmico · carga CC opcional"
                      : "Apenas geometria"}
                </p>
              </section>
            ) : (
              <section>Selecione uma peça na cena.</section>
            )}
          </aside>
          <div
            className="handle horizontal"
            onPointerDown={(e) => drag("bottom", e)}
          />
          <Tabs.Root
            value={tab}
            onValueChange={(t) => {
              changeTab(t);
              if (
                (t === "analysis" || t === "data" || t === "network") &&
                layout.bottom < 255
              )
                resize({ ...layout, bottom: 255 });
            }}
          >
            <Tabs.List>
              <Tabs.Trigger value="scene">
                <Layers />
                Cena ({parts.length})
              </Tabs.Trigger>
              <Tabs.Trigger value="data">
                <Activity />
                Partícula e telemetria
              </Tabs.Trigger>
              <Tabs.Trigger value="fields">
                <Magnet />
                Campo magnético
              </Tabs.Trigger>
              <Tabs.Trigger value="presets">
                <BookOpen />
                Experimentos
              </Tabs.Trigger>
              <Tabs.Trigger value="analysis">
                <Activity />
                Análise
              </Tabs.Trigger>
              <Tabs.Trigger value="network">Rede</Tabs.Trigger>
              <Tabs.Trigger value="geometry">
                <Torus />
                Geometria
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="network">
              <Network />
            </Tabs.Content>
            <Tabs.Content value="geometry">
              <GeometryPanel reset={() => home(reset + 1)} />
            </Tabs.Content>
            <Tabs.Content value="analysis">
              <Suspense fallback="Abrindo histórico…">
                <Analysis restore={() => changeTab("data")} />
              </Suspense>
            </Tabs.Content>
            <Tabs.Content value="presets">
              <Presets
                open={() => {
                  home(reset + 1);
                  if (layout.bottom < 255) resize({ ...layout, bottom: 255 });
                  changeTab("data");
                }}
              />
            </Tabs.Content>
            <Tabs.Content value="fields">
              <FieldPanel />
            </Tabs.Content>
            <Tabs.Content value="scene">
              <Hierarchy />
              {parts.map((p, i) => (
                <button
                  className="row"
                  key={p.id}
                  aria-pressed={p.id === selected}
                  onClick={() => select(p.id)}
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {catalog[p.kind].name}
                  <span>{catalog[p.kind].group}</span>
                  {p.p.map((n) => +n.toFixed(5)).join(" / ")} m
                </button>
              ))}
            </Tabs.Content>
            <Tabs.Content value="data">
              <Experiment />
            </Tabs.Content>
          </Tabs.Root>
          <footer>
            Montagem 3D <i />
            {parts.length} componentes
            <div className="grow" />
            SI · m, rad {layout.grid && " | Grade 0,25 m"}
          </footer>
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
