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
const Studies = lazy(() => import("./Studies"));
const Analysis = lazy(() => import("./Analysis"));
const Scene = lazy(() => import("./Scene").then((m) => ({ default: m.Scene })));
import { Tools, Edit, add } from "./Editor";
import { catalog, useScene, serialize, type Kind } from "./model";
const icons = {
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
function App() {
  const [mode, switchMode] = useState("studio");
  const [tab, changeTab] = useState("scene");
  const name = useLab((s) => s.config.name);
  const { parts, selected, select } = useScene();
  useEffect(() => localStorage.setItem("ark.draft", serialize(parts)), [parts]);
  useEffect(loadCatalog, []);
  const active = parts.find((p) => p.id === selected);
  const [query, search] = useState("");
  const [reset, home] = useState(0);
  const [layout, resize] = useState(
    () =>
      JSON.parse(localStorage.getItem("ark.layout") || "null") ?? {
        left: 245,
        right: 278,
        bottom: 190,
        grid: true,
      },
  );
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
        <strong>A.R.K.</strong>
        <span>Research Studio</span>
        <i />
        <select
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
          <option value="concept">A.R.K. conceitual</option>
          <option value="sweep">Varredura e otimização</option>
        </select>
        <div className="grow" />
        {mode === "studio" && <span title={name}>{name}</span>}
        {mode === "studio" && <Tools />}
        <Status />
      </header>
      {mode !== "studio" ? (
        <Suspense fallback={<div>Carregando…</div>}>
          <Studies studio={() => switchMode("studio")} mode={mode} key={mode} />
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
                        const Icon = icons[k],
                          item = catalog[k];
                        return (
                          <button
                            className="item"
                            key={k}
                            title={"Adicionar " + item.name}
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
              Perspectiva
              <div className="grow" />
              <button
                title="Grade"
                aria-pressed={layout.grid}
                onClick={() => resize({ ...layout, grid: !layout.grid })}
              >
                <Grid3X3 />
              </button>
              <button title="Restaurar câmera" onClick={() => home(reset + 1)}>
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
                <Scene grid={layout.grid} reset={reset} />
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
                  {active.current ? "Filamentos no vácuo" : "Apenas geometria"}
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
              if (t === "analysis" && layout.bottom < 255)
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
              <Tabs.Trigger value="geometry">
                <Torus />
                Geometria
              </Tabs.Trigger>
            </Tabs.List>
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
                  changeTab("data");
                }}
              />
            </Tabs.Content>
            <Tabs.Content value="fields">
              <FieldPanel />
            </Tabs.Content>
            <Tabs.Content value="scene">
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
