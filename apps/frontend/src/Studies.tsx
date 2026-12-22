import { voxelize } from "./voxel";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  FolderOpen,
  Save,
  Download,
  Play,
  SlidersHorizontal,
  History,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { useLab } from "./Lab";
import "./studies.css";
import {
  make,
  seriesNetlist,
  seriesCircuit,
  useScene,
  type Part,
} from "./model";
type Option = string | number;
type Input = Record<string, Option>;
type Field = [string, string, Option, Option[]?];
type Row = { id: string; created: string };
type Data = Row & {
  model: string;
  inputs: Input;
  samples: number[][];
  columns: string[];
  runtime_s?: number;
};
type Spec = {
  title: string;
  blurb: string;
  fields: Field[];
  render: (d: Data) => ReactNode;
};
const base = "/api/v1/studies";
export const fmt = (n: number, digits = 3) =>
  n === 0
    ? "0"
    : Math.abs(n) >= 1e4 || Math.abs(n) < 0.001
      ? n.toExponential(digits)
      : Number(n.toPrecision(digits + 1)).toString();
export function Plot({
  series,
  column,
  title,
  color = "#41d6e6",
  time = "Tempo · s",
  cursor,
  limit,
  stair = false,
}: {
  series: number[][];
  column: number;
  title: string;
  color?: string;
  time?: string;
  cursor?: number;
  limit?: number;
  stair?: boolean;
}) {
  const points = series.map((r) => ({ t: r[0], y: r[column] }));
  return (
    <div className="plot">
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={166}>
        <LineChart
          data={points}
          margin={{ right: 25, left: 0, top: 6, bottom: 3 }}
        >
          <CartesianGrid stroke="#263b50" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(n) => fmt(n, 2)}
            fontSize={10}
            stroke="#91a9bf"
          />
          <YAxis
            width={87}
            domain={["auto", "auto"]}
            tickFormatter={(n) => fmt(n, 5)}
            fontSize={10}
            stroke="#91a9bf"
          />
          <Tooltip
            contentStyle={{ background: "#091525", borderColor: "#26394e" }}
            formatter={(n) => fmt(Number(n), 6)}
            labelFormatter={(n) => time + " · " + fmt(Number(n), 5)}
          />
          <Line
            type={stair ? "stepAfter" : "linear"}
            name={title}
            dataKey="y"
            stroke={color}
            strokeWidth={1.8}
            isAnimationActive={false}
            dot={false}
          />
          {cursor !== undefined && (
            <ReferenceLine x={cursor} stroke="#ffffff" strokeDasharray="4 4" />
          )}
          {limit !== undefined && (
            <ReferenceLine
              y={limit}
              stroke="#ff906e"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
            />
          )}
        </LineChart>
      </ResponsiveContainer>
      <small className="text-center">{time}</small>
    </div>
  );
}
function fieldValue(value: number, low: number, high: number) {
  if (low === high) return fmt(value, 6);
  const span = Math.abs(high - low);
  const magnitude = Math.max(Math.abs(low), Math.abs(high));
  const digits = Math.max(3, Math.ceil(Math.log10(magnitude / span)) + 2);
  return digits > 14 ? String(value) : fmt(value, digits);
}
export function Heat({
  matrix,
  peak,
  unit,
  x,
  y,
  min = 0,
}: {
  matrix: number[][];
  peak: number;
  unit: string;
  x: string;
  y: string;
  min?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    matrix.forEach((row, i) =>
      row.forEach((v, j) => {
        const s = Math.sqrt(Math.max(0, (v - min) / (peak - min || 1)));
        ctx.fillStyle =
          s < 0.7
            ? "rgb(" + [10 + s * 70, 25 + s * 266, 44 + s * 269].join(",") + ")"
            : "rgb(" +
              [
                59 + (s - 0.7) * 645,
                211 - (s - 0.7) * 70,
                232 - (s - 0.7) * 500,
              ].join(",") +
              ")";
        if (min < 0) {
          const intensity = Math.sqrt(Math.abs(v) / peak);
          const rgb = v < 0 ? [255, 181, 84] : [65, 214, 230];
          ctx.fillStyle =
            "rgb(" +
            rgb
              .map((n, q) => [9, 21, 36][q] * (1 - intensity) + n * intensity)
              .join(",") +
            ")";
        }
        ctx.fillRect(j, matrix.length - i - 1, 1, 1);
      }),
    );
  }, [matrix, peak, min]);
  return (
    <div className="heat">
      <small>{y} ↑</small>
      <canvas
        ref={ref}
        aria-label={unit}
        width={matrix[0].length}
        height={matrix.length}
      />
      <small>{x} →</small>
      <div
        className="ramp"
        style={
          min < 0
            ? { background: "linear-gradient(90deg,#ffb554,#091524,#41d6e6)" }
            : undefined
        }
      />
      <small>
        {fieldValue(min, min, peak)} a {fieldValue(peak, min, peak)} {unit} ·
        escala √
      </small>
    </div>
  );
}
export function Scrub({
  index,
  set,
  total,
}: {
  index: number;
  set: (v: number) => void;
  total: number;
}) {
  const [play, toggle] = useState(false);
  useEffect(() => {
    if (!play) return;
    const timer = setInterval(() => {
      if (index >= total) toggle(false);
      else set(index + 1);
    }, 120);
    return () => clearInterval(timer);
  }, [play, index, set, total]);
  return (
    <div className="scrub">
      <button
        onClick={() => {
          if (!play && index === total) set(0);
          toggle(!play);
        }}
      >
        {play ? "Pausar" : "Reproduzir"}
      </button>
      <input
        aria-label="Quadro"
        type="range"
        min={0}
        max={total}
        value={index}
        onChange={(e) => {
          toggle(false);
          set(e.target.valueAsNumber);
        }}
      />
      {index + 1}/{total + 1}
    </div>
  );
}
type Ensemble = Data & {
  cloud?: number[][][][];
  divergence_rad?: (number | null)[];
  density: number[][][];
  peak: number;
  species: {
    name: string;
    initial: number;
    remaining: number;
    faces: number[];
    detections?: number[][];
    scattered_steps?: number;
    collisions?: number;
    max_work_error_J: number;
  }[];
};
function Cloud({
  data,
  index,
  energy,
}: {
  data: Ensemble;
  index: number;
  energy: boolean;
}) {
  const groups = data.cloud!.map((g) => g[index] ?? []),
    peak = Math.max(0, ...groups.flat().map((p) => p[3])),
    h = Number(data.inputs.half);
  return (
    <div>
      <svg
        viewBox="-100 -100 200 200"
        style={{ width: "100%", height: 210, background: "#05121e" }}
        aria-label="Projeção XY"
      >
        <rect
          x="-100"
          y="-100"
          width="200"
          height="200"
          fill="none"
          stroke="#375977"
        />
        {groups.map((g, j) =>
          g.map(([x, y, , k], i) => (
            <circle
              key={j + "-" + i}
              cx={(100 * x) / h}
              cy={(-100 * y) / h}
              r="1.5"
              fill={
                energy
                  ? "hsl(" + (195 - (165 * k) / (peak || 1)) + " 85% 63%)"
                  : j
                    ? "#ffbd60"
                    : "#41d6e6"
              }
            />
          )),
        )}
      </svg>
      <small>
        XY ±{h} m · até 128 ativas por espécie ·{" "}
        {energy
          ? "azul 0 a laranja " + fmt(peak) + " J"
          : data.species
              .map((s, i) => (i ? "laranja " : "ciano ") + s.name)
              .join(" · ")}
      </small>
    </div>
  );
}
function EnsembleView({ result: r }: { result: Ensemble }) {
  const [index, frame] = useState(r.samples.length - 1);
  const [color, paint] = useState("Espécie");
  const row = r.samples[index],
    size = Number(r.inputs.half);
  return (
    <>
      <div className="metrics">
        <div>
          Tempo · s<b>{fmt(row[0])}</b>
        </div>
        <div>
          Ativas<b>{row[1]}</b>
        </div>
        <div>
          Perdidas<b>{row[2]}</b>
        </div>
        <div>
          Raio RMS · m<b>{row[1] ? fmt(row[7]) : "—"}</b>
        </div>
      </div>
      <div className="study-grid">
        <div>
          <h3>Densidade projetada · XY</h3>
          {r.cloud && (
            <>
              <label>
                Camada{" "}
                <select
                  aria-label="Camada de partículas"
                  value={color}
                  onChange={(e) => paint(e.target.value)}
                >
                  {["Espécie", "Energia", "Densidade"].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <small>
                Divergência RMS ±X ·{" "}
                {r.divergence_rad?.[index] == null
                  ? "indefinida"
                  : fmt(Number(r.divergence_rad[index])) + " rad"}
              </small>
            </>
          )}
          {r.cloud && color !== "Densidade" && (
            <Cloud data={r} index={index} energy={color === "Energia"} />
          )}
          <Heat
            matrix={r.density[index]}
            peak={r.peak}
            unit="partículas/m²"
            x={"X · ±" + size + " m"}
            y={"Y · ±" + size + " m"}
          />
          <Scrub index={index} set={frame} total={r.samples.length - 1} />
        </div>
        <div>
          <Plot
            title="Partículas ativas"
            column={1}
            cursor={row[0]}
            series={r.samples}
          />
          <Plot
            title="Energia cinética das ativas · J"
            color="#ffbd60"
            column={3}
            series={r.samples}
            cursor={row[0]}
          />
        </div>
      </div>
      <h3>
        Contagens por face · {r.inputs.boundary ?? "Absorção"} · quadro final
      </h3>
      <table>
        <thead>
          <tr>
            {[
              "Espécie",
              "Início",
              "Fim",
              "−X",
              "+X",
              "−Y",
              "+Y",
              "−Z",
              "+Z",
              "Resíduo máx. · J",
            ].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.species.map((g) => (
            <tr key={g.name}>
              <td>{g.name}</td>
              <td>{g.initial}</td>
              <td>{g.remaining}</td>
              {g.faces.map((n, i) => (
                <td key={i}>{n}</td>
              ))}
              <td>{fmt(g.max_work_error_J)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        Caixa centrada na origem.{" "}
        {r.species.reduce((s, g) => s + (g.collisions ?? 0), 0)} colisões
        elásticas entre pares aleatórios da mesma espécie, sem resolução
        espacial. O resíduo é medido por partícula sobrevivente nos quadros
        registrados. As perdas retiram energia da população ativa. Eventos de
        espalhamento registrados em{" "}
        {r.species.reduce((a, g) => a + (g.scattered_steps ?? 0), 0)} passos de
        partícula.
      </small>
      {r.inputs.boundary === "Detector" &&
        r.species.map((g) => (
          <details key={g.name}>
            <summary>Detecções · {g.name} · até 128 por espécie</summary>
            <table>
              <thead>
                <tr>
                  {["Tempo · s", "Face", "X · m", "Y · m", "Z · m"].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {g.detections?.map(([t, f, x, y, z], i) => (
                  <tr key={i}>
                    <td>{fmt(t)}</td>
                    <td>{["−X", "+X", "−Y", "+Y", "−Z", "+Z"][f]}</td>
                    <td>{fmt(x)}</td>
                    <td>{fmt(y)}</td>
                    <td>{fmt(z)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ))}
    </>
  );
}
const ensemble: Spec = {
  title: "Conjunto de partículas",
  blurb:
    "Boris clássico ou voo analítico no detector · campos uniformes. Espalhamento elástico isotrópico opcional. Sem carga espacial ou influência das peças 3D.",
  fields: [
    ["first", "Espécie A", "e−"],
    ["second", "Espécie B", "p+ / H+"],
    ["fraction", "Fração de B · 0–1", 0.35],
    ["count", "Partículas", 2048],
    ["seed", "Semente", 42],
    [
      "boundary",
      "Fronteira da caixa",
      "Absorção",
      ["Absorção", "Reflexão", "Detector"],
    ],
    ["pairs", "Colisões entre pares · Hz", 0],
    ["scattering", "Espalhamento · Hz", 0],
    ["workers", "Threads", 1, [1, 2]],
    ["speed", "Velocidade X · m/s", 300000],
    ["spread", "σ velocidade · m/s", 45000],
    ["width", "σ posição · m", 0.065],
    ["half", "Meia largura · m", 1],
    ["electric", "Eₓ · V/m", 0],
    ["magnetic", "Bz · T", 1e-5],
    ["dt", "Δt · s", 1e-8],
    ["steps", "Passos", 400],
  ],
  render: (d) => <EnsembleView result={d as Ensemble} />,
};
type Plasma = Data & {
  phase: number[][][];
  phase_peak: number;
  field: number[][];
  indices: number[];
  omega: number;
  gamma: number;
  omega_p: number;
  thermal_m_s: number;
  length_m: number;
  debye_m: number;
  energy_error: number;
  wave_error: number;
  mass_error: number;
  recurrence: number;
  fit_error: number;
};
function PlasmaView({ result: r }: { result: Plasma }) {
  const [index, frame] = useState(12);
  const time = r.samples[r.indices[index]][0];
  return (
    <>
      <div className="metrics">
        <div>
          ω / ωₚ<b>{fmt(r.omega, 5)}</b>
        </div>
        <div>
          γ / ωₚ<b>{fmt(r.gamma, 5)}</b>
        </div>
        <div>
          λD · m<b>{fmt(r.debye_m)}</b>
        </div>
        <div>
          ωₚ · rad/s<b>{fmt(r.omega_p)}</b>
        </div>
      </div>
      <div className="study-grid">
        <div>
          <h3>Espaço de fases · t = {fmt(time)} s</h3>
          <Heat
            matrix={r.phase[index]}
            peak={r.phase_peak}
            min={-r.phase_peak}
            unit="δf normalizada"
            x={"X · 0 a " + fmt(r.length_m) + " m"}
            y="v / vₜ · −6 a 6"
          />
          <Scrub index={index} set={frame} total={r.indices.length - 1} />
        </div>
        <div>
          <Plot
            series={r.samples}
            column={2}
            title="Modo elétrico fundamental · V/m"
            cursor={time}
          />
          <Plot
            title="Campo elétrico no quadro · V/m"
            series={r.field[index].map((y, i, a) => [
              (r.length_m * i) / a.length,
              y,
            ])}
            column={1}
            time="Posição · m"
            color="#ffbd60"
          />
        </div>
      </div>
      <h3>Estabilidade e ajuste</h3>
      <table>
        <thead>
          <tr>
            <th>Desvio de massa</th>
            <th>ΔU / U₀</th>
            <th>ΔU / U elétrico inicial</th>
            <th>Resíduo do ajuste</th>
            <th>Recorrência · ωₚt</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            {[
              r.mass_error,
              r.energy_error,
              r.wave_error,
              r.fit_error,
              r.recurrence,
            ].map((n, i) => (
              <td key={i}>{fmt(n)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <small>
        Janela do ajuste · 6 ≤ ωₚt ≤ 24. Perturbação em relação à Maxwelliana
        inicial sem modulação. Âmbar indica valores negativos. Sem campos da
        bancada ou confinamento magnético.
      </small>
    </>
  );
}
const plasma: Spec = {
  title: "Amortecimento de Landau",
  blurb:
    "Vlasov–Poisson eletrostático · 1D1V periódico · íons imóveis e elétrons sem colisões.",
  fields: [
    ["density", "Densidade · m⁻³", 1e12],
    ["temperature", "kBT · eV", 1],
    ["k", "kλD", 0.5, [0.3, 0.4, 0.5]],
    ["alpha", "Perturbação α", 0.001],
    ["nx", "Pontos em X", 32, [32, 64]],
    ["nv", "Pontos em v", 128, [64, 128, 256]],
    ["dt", "Δt · ωₚ", 0.05, [0.025, 0.05, 0.1, 0.2]],
  ],
  render: (d) => <PlasmaView result={d as Plasma} />,
};
type Thermal = Data & {
  tau: number | null;
  crossing: number | null;
  over_power: boolean;
  max_residual: number;
  peak_temperature: number;
  peak_draw: number;
  charged_J: number;
  delivered_J: number;
  avg_grid_W: number;
};
function ThermalView({ result: r }: { result: Thermal }) {
  const end = r.samples.at(-1)!;
  const balance = [
    ["Rede", end[5]],
    ["Descarga líquida", Number(r.inputs.stored) - end[2]],
    ["Trabalho útil", end[6]],
    ["Bomba", end[7]],
    ["Perda no armazenamento", end[8]],
    ["ΔU térmica", end[9]],
    ["Calor ao ambiente", end[10]],
  ] as const;
  return (
    <>
      <div className="metrics">
        <div>
          Pico térmico · K<b>{fmt(r.peak_temperature, 5)}</b>
        </div>
        <div>
          Rede média · W<b>{fmt(r.avg_grid_W)}</b>
        </div>
        <div>
          Pico da rede · W<b>{fmt(r.peak_draw)}</b>
        </div>
        <div>
          Resíduo máximo · J<b>{fmt(r.max_residual)}</b>
        </div>
      </div>
      <div className="limits" role="status">
        {r.crossing !== null ? (
          <span>Limite térmico atingido em {fmt(r.crossing)} s.</span>
        ) : (
          "Abaixo do limite térmico declarado."
        )}{" "}
        {r.over_power ? (
          <span>Potência da rede acima do limite declarado.</span>
        ) : (
          "Potência dentro do limite declarado."
        )}{" "}
        O cálculo continua após os avisos.
      </div>
      <div className="study-grid">
        <Plot
          series={r.samples}
          column={1}
          title="Temperatura · K"
          limit={Number(r.inputs.limit_K)}
          color="#ffbd60"
        />
        <Plot series={r.samples} column={2} title="Energia armazenada · J" />
        <Plot
          series={r.samples}
          column={4}
          title="Calor ao ambiente · W"
          color="#ffbd60"
        />
        <Plot
          series={r.samples}
          column={3}
          title="Potência da rede · W"
          stair
          limit={Number(r.inputs.limit_W)}
        />
      </div>
      <h3>Balanço integrado · J</h3>
      <table>
        <tbody>
          {balance.map(([label, value], i) => (
            <tr key={label}>
              <td>{i < 2 ? "Entrada" : "Destino"}</td>
              <td>{label}</td>
              <td>{fmt(value, 6)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        Energia enviada ao carregador {fmt(r.charged_J)} J · entregue pela
        bateria {fmt(r.delivered_J)} J · constante térmica{" "}
        {r.tau === null ? "sem troca" : fmt(r.tau) + " s"}. Valores negativos
        indicam sentido inverso. O calor da bomba e da bateria sai do sistema
        sem aquecer o corpo.
      </small>
    </>
  );
}
const energy: Spec = {
  title: "Energia e calor",
  blurb:
    "Um corpo isotérmico · parâmetros e limites hipotéticos. A rede carrega o armazenamento antes da transição e cobre o consumo após o esgotamento.",
  fields: [
    ["duration", "Duração · s", 900],
    ["power", "Carga · W", 2400],
    ["efficiency", "Eficiência útil · 0–1", 0.75],
    ["pump", "Bomba · W", 80],
    ["mass", "Massa · kg", 10],
    ["cp", "Cp · J/(kg·K)", 800],
    ["initial", "T inicial · K", 293.15],
    ["ambient", "T ambiente · K", 293.15],
    ["conductance", "Condutância · W/K", 12],
    ["capacity", "Capacidade · J", 180000],
    ["stored", "Reserva inicial · J", 20000],
    ["charger", "Carregador · W", 1200],
    ["switch", "Transição · s", 200],
    ["eta_in", "η de carga · 0–1", 0.9],
    ["eta_out", "η de saída · 0–1", 0.92],
    ["limit_K", "Limite térmico · K", 325],
    ["limit_W", "Limite da rede · W", 3500],
  ],
  render: (d) => <ThermalView result={d as Thermal} />,
};
const inputValue = (n: Option) =>
  typeof n === "number" && Math.abs(n) >= 1e8 ? n.toExponential() : n;
type Design = Data & {
  coils: Part[];
  net: number;
  low: number;
  high: number;
  load: number;
  gross: number;
  captured: number;
  rejected: number;
  magnets: number;
  minimum: number;
  discrepancy: number;
  recirculation: number | null;
  over: boolean;
  weak: boolean;
};
const caution =
  "Calor externo hipotético. Campo no vácuo. Sem previsão de confinamento, ignição ou ganho nuclear.";
const concept: Spec = {
  title: "Particle Accelerator Lab conceitual",
  blurb: caution,
  fields: [
    ["major", "Raio maior · m", 1.2],
    ["minor", "Raio menor · m", 0.36],
    ["turns", "Voltas", 12],
    ["count", "Hélices", 2, [1, 2]],
    ["current", "Corrente/hélice · A", 1000],
    ["resistance", "R por hélice · Ω", 0.002],
    ["source", "Fonte ou referência", "Hipótese"],
    ["heat", "Calor externo · W", 40000],
    ["uncertainty", "Incerteza relativa ±", 0.1],
    ["capture", "Fração captada", 0.8],
    ["efficiency", "Rendimento elétrico", 0.3],
    ["hot", "Fonte quente · K", 700],
    ["cold", "Fonte fria · K", 300],
    ["cryo", "Criogenia · W", 2000],
    ["aux", "Auxiliares · W", 1000],
    ["max_load", "Consumo máximo · W", 10000],
    ["min_field", "Campo mínimo · T", 0.001],
  ],
  render: (data) => {
    const r = data as Design;
    return (
      <>
        <div className="metrics">
          <div>
            Saldo · W<b>{fmt(r.net)}</b>
          </div>
          <div>
            Geração bruta · W<b>{fmt(r.gross)}</b>
          </div>
          <div>
            Consumo · W<b>{fmt(r.load)}</b>
          </div>
          <div>
            Fração recirculada
            <b>
              {r.recirculation === null ? "Indefinida" : fmt(r.recirculation)}
            </b>
          </div>
        </div>
        <div className="limits" role="status">
          Saldo com variação apenas do calor externo de {fmt(r.low)} a{" "}
          {fmt(r.high)} W. {r.over && <span>Consumo excedido. </span>}
          {r.weak && <span>Campo insuficiente. </span>}
          {!r.over && !r.weak && "Restrições atendidas."}
        </div>
        <div className="study-grid">
          <Plot
            series={r.samples}
            column={1}
            title="Uma hélice · |B| em T"
            time="Azimute · °"
          />
          <Plot
            series={r.samples}
            column={2}
            title="Duas hélices · |B| em T"
            color="#ffbd60"
            time="Azimute · °"
          />
        </div>
        <p className="limits">
          Seleção de {r.inputs.count} hélice(s) · mínimo amostrado{" "}
          {fmt(r.minimum)} T · diferença máxima entre 32 e 64 segmentos por
          volta {fmt(r.discrepancy)} T
        </p>
        <table>
          <thead>
            <tr>
              <th>Parcela</th>
              <th>Potência · W</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Calor captado", r.captured],
                ["Calor não convertido", r.rejected],
                ["Enrolamentos", r.magnets],
                ["Criogenia", Number(r.inputs.cryo)],
                ["Auxiliares", Number(r.inputs.aux)],
              ] as const
            ).map(([k, v]) => (
              <tr key={k}>
                <td>{k}</td>
                <td>{fmt(v, 6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  },
};
const sweep: Spec = {
  title: "Varredura e otimização",
  blurb: "Compare uma e duas hélices na grade escolhida. " + caution,
  fields: [
    [
      "objective",
      "Maximizar",
      "Saldo inferior",
      ["Saldo inferior", "Campo mínimo"],
    ],
    ["parameter", "Variar", "Corrente · A", ["Corrente · A", "Calor · W"]],
    ["start", "Início", 0],
    ["stop", "Fim", 2000],
    ["steps", "Pontos", 11],
    ["budget", "Orçamento de avaliações", 50],
    ...concept.fields.filter(([k]) => k !== "count"),
  ],
  render: (r) => {
    const rows = [...r.samples].sort((a, b) => (a[10] || 401) - (b[10] || 401));
    const best = rows[0];
    const axis = String(r.inputs.parameter ?? "Corrente · A");
    return (
      <>
        <div className="metrics">
          <div>
            Avaliações
            <b>
              {rows.length} / {r.inputs.budget}
            </b>
          </div>
          <div>
            Admissíveis<b>{rows.filter((x) => x[10]).length}</b>
          </div>
          <div>
            {axis} · ótimo<b>{best[10] ? fmt(best[0]) : "—"}</b>
          </div>
          <div>
            Hélices<b>{best[10] ? best[1] : "—"}</b>
          </div>
        </div>
        <div className="limits" role="status">
          {best[10]
            ? "Melhor ponto da grade por " + r.inputs.objective
            : "Nenhum ponto admissível"}
          . Campo ≥ {r.inputs.min_field} T · consumo ≤ {r.inputs.max_load} W.
          Faixa de saldo para ±{fmt(Number(r.inputs.uncertainty) * 100)}% de
          calor. ΔB mede a diferença de discretização.
        </div>
        <div className="study-grid">
          {[1, 2].map((n) => (
            <Plot
              key={n}
              title={n + " × hélice · saldo inferior em W"}
              series={r.samples.filter((x) => x[1] === n)}
              time={axis}
              column={5}
            />
          ))}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                {[
                  "Posição",
                  axis,
                  "Hélices",
                  "B mín · T",
                  "Carga · W",
                  "Saldo · W",
                  "Faixa · W",
                  "ΔB · T",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x, i) => (
                <tr key={i}>
                  <td>
                    {x[10] ||
                      [x[8] ? "B baixo" : "", x[9] ? "Excesso" : ""]
                        .filter(Boolean)
                        .join(" + ")}
                  </td>
                  {x.slice(0, 5).map((v, j) => (
                    <td key={j}>{fmt(v, 5)}</td>
                  ))}
                  <td>
                    {fmt(x[5])} a {fmt(x[6])}
                  </td>
                  <td>{fmt(x[7])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  },
};
import Isosurface from "./Isosurface";
type Pic = Data & {
  reference?: number;
  potential: number[][][][];
  indices: number[];
  omega: number;
  wp: number;
  defect: number;
  drift: number;
};
function Plasma3D({ r }: { r: Pic }) {
  const [frame, setFrame] = useState(0),
    [level, setLevel] = useState(0),
    [z, setZ] = useState(0);
  const volume = r.potential[frame],
    index = r.indices[frame],
    n = volume.length;
  const plane = volume.map((_, j) => volume.map((slice) => slice[j][z]));
  const peak = r.samples[index][3];
  return (
    <>
      <div className="metrics">
        <div>
          ω/ωp · ref. {fmt(r.reference ?? 1)}
          <b>{fmt(r.omega, 5)}</b>
        </div>
        <div>
          Erro relativo
          <b>{fmt(Math.abs(1 - r.omega / (r.reference ?? 1)) * 100)}%</b>
        </div>
        <div>
          Deriva de energia<b>{fmt(100 * r.drift)}%</b>
        </div>
        <div>
          Defeito de carga<b>{fmt(r.defect)}</b>
        </div>
      </div>
      <div className="limits">
        Malha periódica com uma macropartícula por célula no início.{" "}
        {Math.abs(1 - r.omega / (r.reference ?? 1)) > 0.055 || r.drift > 0.02
          ? "Resolução insuficiente para erro de frequência ≤ 5,5% e deriva ≤ 2%. Refine a grade."
          : "Dentro dos limites de demonstração."}{" "}
        Lado {r.inputs.length} m · potencial médio nulo.
      </div>
      <Scrub index={frame} set={setFrame} total={r.indices.length - 1} />
      <div className="study-grid">
        <div>
          <h3>Potencial · XY</h3>
          <Heat
            matrix={plane}
            peak={peak}
            min={-peak}
            unit="V"
            x="X · m"
            y="Y · m"
          />
          <label>
            Z · {fmt((z * Number(r.inputs.length)) / n)} m{" "}
            <input
              type="range"
              min={0}
              max={n - 1}
              value={z}
              onChange={(e) => setZ(e.target.valueAsNumber)}
            />
          </label>
        </div>
        <div>
          <h3>Equipotencial · {fmt(level * peak)} V</h3>
          <Isosurface volume={volume} level={level * peak} />
          <label>
            Nível relativo{" "}
            <input
              type="range"
              min={-0.95}
              max={0.95}
              step=".01"
              value={level}
              onChange={(e) => setLevel(e.target.valueAsNumber)}
            />
          </label>
        </div>
        <Plot
          series={r.samples}
          column={2}
          cursor={r.samples[index][0]}
          title="Amplitude do modo · normalizada"
        />
        <Plot
          series={r.samples}
          column={4}
          cursor={r.samples[index][0]}
          title="Energia total · J/m³"
        />
      </div>
    </>
  );
}
const pic: Spec = {
  title: "Plasma 3D · PIC eletrostático",
  blurb:
    "Oscilação fria periódica · cargas positivas fixas ou móveis e elétrons sem colisões. Sem magnetização ou reações.",
  fields: [
    ["ions", "Cargas positivas", "Fixos", ["Fixos", "Prótons", "Pósitrons"]],
    ["cells", "Células por eixo", 16, [8, 12, 16]],
    ["wave", "Modo", "XYZ", ["X", "XYZ"]],
    ["density", "Densidade · m⁻³", 1e10],
    ["length", "Lado · m", 0.01],
    ["amplitude", "Perturbação", 0.01],
    ["dt", "Passo · ωp Δt", 0.08],
  ],
  render: (d) => <Plasma3D r={d as Pic} />,
};
type AC = Data & {
  ac: number[][];
  amps: number;
  power: number;
  reactive: number;
  factor: number;
  phase_deg: number;
  peak: number;
  error: number;
};
type EM = Data & {
  omega: number;
  reference: number;
  length: number;
  drift: number;
  wp: number;
};
function CircuitView({ r }: { r: AC }) {
  const [i, set] = useState(100);
  const row = r.samples[i],
    temps = row.slice(5),
    base = Number(r.inputs.ambient),
    length = Number(r.inputs.length);
  const colors = temps.map(
    (t) =>
      "hsl(" + (190 - (160 * (t - base)) / (r.peak - base || 1)) + " 88% 58%)",
  );
  return (
    <>
      <div className="metrics">
        <div>
          Corrente eficaz · A<b>{fmt(r.amps)}</b>
        </div>
        <div>
          Potência ativa · W<b>{fmt(r.power)}</b>
        </div>
        <div>
          Potência reativa · var<b>{fmt(r.reactive)}</b>
        </div>
        <div>
          Fator de potência<b>{fmt(r.factor)}</b>
        </div>
        <div>
          Fase de Z · °<b>{fmt(r.phase_deg)}</b>
        </div>
        <div>
          Resíduo máximo · J<b>{fmt(r.error)}</b>
        </div>
      </div>
      <div className="limits">
        RLC série ideal em regime permanente. A resistência dissipa a potência
        média na barra homogênea. As extremidades permanecem a {fmt(base)} K. A
        permeabilidade multiplica a indutância de referência sem saturação.
      </div>
      <h3>
        Perfil térmico · {fmt(row[0])} s · centro a {fmt(row[1])} K
      </h3>
      <div
        className="thermal-strip"
        style={{
          backgroundImage: "linear-gradient(90deg," + colors.join(",") + ")",
        }}
      />
      <small>
        0 a {fmt(length)} m · escala de {fmt(base)} a {fmt(r.peak)} K
      </small>
      <Scrub index={i} set={set} total={100} />
      <div className="study-grid">
        <Plot
          series={temps.map((t, j) => [(j * length) / (temps.length - 1), t])}
          column={1}
          title="Temperatura · K"
          time="Posição · m"
        />
        <Plot
          series={r.samples}
          column={3}
          title="Energia removida · J"
          cursor={row[0]}
          color="#ffb000"
        />
        <Plot series={r.ac} column={1} title="Tensão instantânea · V" />
        <Plot
          series={r.ac}
          column={2}
          title="Corrente instantânea · A"
          color="#ffb000"
        />
      </div>
    </>
  );
}
const ac: Spec = {
  title: "Circuito CA e condução térmica",
  blurb:
    "Fonte senoidal, resistor, indutor e capacitor em série. Valores iniciais hipotéticos. A evolução da barra usa a potência média por ciclo.",
  fields: [
    ["rms", "Tensão eficaz · V", 10],
    ["frequency", "Frequência · Hz", 50],
    ["resistance", "Resistência · Ω", 10],
    ["inductance", "Indutância no vácuo · H", 0.01],
    ["permeability", "Permeabilidade relativa", 1],
    ["capacitance", "Capacitância · F", 0.001],
    ["length", "Comprimento · m", 0.1],
    ["area", "Seção · m²", 0.0001],
    ["conductivity", "Condutividade · W/(m K)", 100],
    ["volumetric", "Capacidade · J/(m³ K)", 3e6],
    ["ambient", "Extremidades · K", 300],
    ["duration", "Duração · s", 60],
    ["cells", "Intervalos", 32, [16, 32, 64]],
  ],
  render: (d) => <CircuitView r={d as AC} />,
};
const em: Spec = {
  title: "Onda eletromagnética no plasma",
  blurb:
    "Modo transversal único em plasma frio linear. Íons imóveis, sem campo externo. As curvas mostram amplitudes espaciais de Fourier.",
  fields: [
    ["density", "Densidade · m⁻³", 1e10],
    ["ratio", "Número de onda · ck/ωp", 1],
    ["amplitude", "Amplitude elétrica · V/m", 1],
    ["step", "Passo · ω Δt", 0.05],
  ],
  render: (d) => {
    const r = d as EM;
    return (
      <>
        <div className="metrics">
          <div>
            ω/ωp medido<b>{fmt(r.omega, 6)}</b>
          </div>
          <div>
            Referência<b>{fmt(r.reference, 6)}</b>
          </div>
          <div>
            Erro relativo
            <b>{fmt(100 * Math.abs(1 - r.omega / r.reference))}%</b>
          </div>
          <div>
            Deriva energética<b>{fmt(100 * r.drift)}%</b>
          </div>
        </div>
        <div className="limits">
          Comprimento de onda {fmt(r.length)} m · ωp = {fmt(r.wp)} rad/s ·
          referência ω² = ωp² + c²k². Campos elétrico e magnético em quadratura
          espacial.
        </div>
        <div className="study-grid">
          {[
            "Campo Ey · V/m",
            "Campo Bz · T",
            "Corrente Jy · A/m²",
            "Energia média · J/m³",
          ].map((title, i) => (
            <Plot
              key={title}
              series={r.samples}
              column={i + 1}
              title={title}
              color={i % 2 ? "#ffb000" : "#41d6e6"}
            />
          ))}
        </div>
      </>
    );
  },
};
type LabResult = Data & {
  error: number;
  loss: number;
  balance: number;
  peak: number;
  output: number;
  efficiency: number;
  omega: number;
  reference: number;
  drift: number;
  length: number;
  indices?: number[];
  thermal?: number[][][][];
  magnetic?: number[][][][];
  branches: (number | string)[][];
};
function measurements(r: LabResult, mode: string): Record<string, number> {
  const last = r.samples.at(-1)!;
  if (mode === "relay")
    return {
      "Perda · J/m³": r.loss,
      "B final · T": last[3],
      "ΔM · A/m": last[2] - r.samples[0][2],
    };
  if (mode === "pair")
    return {
      "Deriva · %": 100 * r.drift,
      "Momento final": last[5],
      "Energia final": last[4],
    };
  if (mode === "transient")
    return {
      "Sonda final · V": last[1],
      "Σ |I diodos| · A": last[2],
      "Resíduo nodal · A": r.error,
    };
  if (mode === "mesh")
    return {
      "Tensão na sonda · V": r.samples[40][1],
      "Perdas · W": r.loss,
      "Resíduo nodal · A": r.error,
      "Desequilíbrio · VA": r.balance,
    };
  if (mode === "motor")
    return {
      "Rotação final · rad/s": r.samples.at(-1)![2],
      "Trabalho útil · J": r.output,
      ...(last.length > 11 ? { "Histerese · J": last[11] } : {}),
      "Rendimento · %": r.efficiency * 100,
      "Resíduo · J": r.error,
    };
  if (mode === "box" || mode === "composite")
    return {
      "Pico · K": r.peak,
      "Calor removido · J": r.samples.at(-1)![3],
      "Resíduo · J": r.error,
    };
  return {
    "ω/ωp medido": r.omega,
    "Referência fria": r.reference,
    "Erro relativo · %": 100 * Math.abs(1 - r.omega / r.reference),
    "Deriva · %": 100 * r.drift,
    "Resíduo de Gauss": r.error,
  };
}
function Readings({ r, mode }: { r: LabResult; mode: string }) {
  return (
    <div className="metrics">
      {Object.entries(measurements(r, mode)).map(([key, n]) => (
        <div key={key}>
          {key}
          <b>{fmt(n, 5)}</b>
        </div>
      ))}
    </div>
  );
}
const mesh: Spec = {
  title: "Análise nodal de circuitos CA",
  blurb:
    "Um ramo por linha. Informe nome, nó de origem, nó de destino, valor em SI e fase opcional em graus para fontes. Use R, L, C, V ou I e o nó 0 como referência. Fontes em valores eficazes.",
  fields: [
    [
      "netlist",
      "Ramos do circuito",
      "V1 1 0 10\nR1 1 2 10\nR2 2 0 20\nC1 2 0 0.001",
    ],
    ["probe", "Nó da sonda", 2],
    ["frequency", "Frequência central · Hz", 50],
    ["span", "Fator de varredura", 10],
  ],
  render: (d) => {
    const r = d as LabResult;
    return (
      <>
        <Readings r={r} mode="mesh" />
        <h3>Ramos a {r.inputs.frequency} Hz · potência positiva absorvida</h3>
        <table>
          <thead>
            <tr>
              {[
                "Ramo",
                "Tensão · V",
                "Corrente · A",
                "Ativa · W",
                "Reativa · var",
                "Fase I · °",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.branches.map((row) => (
              <tr key={row[0]}>
                {row.map((x, i) => (
                  <td key={i}>{typeof x === "number" ? fmt(x) : x}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="study-grid">
          {[
            "Tensão da sonda · V",
            "Fase da sonda · °",
            "Perdas resistivas · W",
            "Resíduo nodal · A",
          ].map((title, i) => (
            <Plot
              key={title}
              title={title}
              series={r.samples}
              column={i + 1 + (i === 3 ? 1 : 0)}
              cursor={Number(r.inputs.frequency)}
              time="Frequência · Hz"
            />
          ))}
        </div>
      </>
    );
  },
};
const motor: Spec = {
  title: "Motor CC com saturação",
  blurb:
    "Exemplo com saturação e carga viscosa. Ative a histerese com indutância de memória positiva. O rendimento considera a energia inicial e a entrada elétrica líquida positiva.",
  fields: [
    ["voltage", "Tensão · V", 12],
    ["resistance", "Resistência · Ω", 2],
    ["leakage", "Indutância residual · H", 0.005],
    ["magnetic", "Indutância magnética · H", 0.05],
    ["knee", "Escala de saturação · A", 2],
    ["memory", "Indutância de memória · H", 0],
    ["threshold", "Limiar · A", 0.2],
    ["relaxation", "Relaxação · s", 0.01],
    ["start", "Estado · rest ou A, rad/s e Wb separados por espaços", "rest"],
    ["constant", "Constante · N m/A", 0.1],
    ["inertia", "Inércia · kg m²", 0.002],
    ["friction", "Atrito · N m s", 0.001],
    ["load", "Carga · N m s", 0.002],
    ["duration", "Duração · s", 2],
  ],
  render: (d) => (
    <>
      <Readings r={d as LabResult} mode="motor" />
      <div className="study-grid">
        {[
          "Corrente · A",
          "Velocidade · rad/s",
          "Torque · N m",
          "Fluxo concatenado · Wb espira",
          "Entrada acumulada · J",
          "Perdas acumuladas · J",
        ].map((title, i) => (
          <Plot
            key={title}
            title={title}
            column={i + 1}
            series={d.samples}
            color={i % 2 ? "#ffb000" : "#41d6e6"}
          />
        ))}
      </div>
    </>
  ),
};
function VolumeView({
  r,
  restart,
}: {
  r: LabResult;
  restart?: (inputs: Input) => void;
}) {
  const ab = r.model === "composite-fv/1";
  const [frame, set] = useState(1),
    [cut, z] = useState(0.5),
    [fraction, level] = useState(0.5);
  const thermal = !!r.thermal,
    frames = (r.thermal ?? r.magnetic)!,
    v = frames[frame],
    n = v.length,
    k = Math.round(cut * (n - 1)),
    row = r.samples[r.indices?.[frame] ?? frame];
  const restored =
    thermal && !ab && r.inputs.frame && r.inputs.frame !== "profile";
  const min =
      ab || restored
        ? Math.min(...v.flat(2))
        : thermal
          ? Number(r.inputs.ambient)
          : 0,
    peak = ab ? Math.max(...v.flat(2)) : thermal ? row[1] : row[2],
    iso = min + (peak - min) * fraction,
    unit = thermal ? "K" : "T";
  const matrix = v[0].map((_, j) => v.map((x) => x[j][k]));
  return (
    <>
      <Readings r={r} mode={thermal ? "box" : "empic"} />
      <div className="limits">
        {ab
          ? "Faces expostas com convecção. Vazios exibidos à temperatura ambiente."
          : thermal
            ? restored
              ? "Seis faces à temperatura ambiente. Perfil interno retomado."
              : "Seis faces à temperatura ambiente. Fonte central distribuída e perfil inicial senoidal."
            : (r.model === "em-beams/1"
                ? "Seis feixes por célula. Comparação com o limite frio. "
                : "") +
              "Lado " +
              fmt(r.length) +
              " m · " +
              (Math.abs(1 - r.omega / r.reference) > 0.03 ||
              r.drift > 0.02 ||
              r.error > 1e-8
                ? "Refine a malha ou reduza o passo. Diagnóstico fora da tolerância."
                : "Erro de frequência ≤ 3% e deriva ≤ 2%.")}{" "}
        Tempo {fmt(row[0])} s
      </div>
      <Scrub index={frame} set={set} total={frames.length - 1} />
      {restart && (
        <button
          onClick={() =>
            restart({
              ...r.inputs,
              ...(thermal
                ? { [ab ? "initial" : "frame"]: v.flat(2).join(" ") }
                : {
                    offset:
                      Number(r.inputs.offset ?? 0) +
                      (r.indices?.[frame] ?? frame),
                  }),
            })
          }
        >
          {thermal
            ? "Continuar deste quadro"
            : "Continuar deste quadro por reconstrução"}
        </button>
      )}
      <div className="study-grid">
        <div>
          <h3>{thermal ? "Temperatura" : "Módulo de B"} · plano XY</h3>
          <Heat matrix={matrix} unit={unit} peak={peak} min={min} x="X" y="Y" />
          <label>
            Plano Z · {k}
            <input
              type="range"
              min="0"
              max="1"
              step=".001"
              value={cut}
              onChange={(e) => z(e.target.valueAsNumber)}
            />
          </label>
        </div>
        <div>
          <h3>
            Superfície · {fieldValue(iso, min, peak)} {unit}
          </h3>
          {peak > min ? (
            <Isosurface
              volume={v}
              level={iso}
              dimensions={
                ab
                  ? [
                      n * Number(r.inputs.pitch),
                      n * Number(r.inputs.pitch),
                      n * Number(r.inputs.pitch),
                    ]
                  : thermal
                    ? [
                        Number(r.inputs.length),
                        Number(r.inputs.width),
                        Number(r.inputs.height),
                      ]
                    : undefined
              }
            />
          ) : (
            <p>Campo uniforme</p>
          )}
          <label>
            Nível relativo
            <input
              type="range"
              min=".01"
              max=".99"
              step=".01"
              value={fraction}
              onChange={(e) => level(e.target.valueAsNumber)}
            />
          </label>
        </div>
        <Plot
          series={r.samples}
          cursor={row[0]}
          column={1}
          title={thermal ? "Pico térmico · K" : "Amplitude elétrica · V/m"}
        />
        <Plot
          series={r.samples}
          cursor={row[0]}
          column={3}
          color="#ffb000"
          title={thermal ? "Calor removido · J" : "Energia média · J/m³"}
        />
      </div>
    </>
  );
}
const box: Spec = {
  title: "Condução térmica tridimensional",
  blurb:
    "Bloco homogêneo. O perfil inicial tem pico no centro. A fonte térmica ocupa uma elipsoide central com semieixos de 18% de cada dimensão.",
  fields: [
    ["cells", "Intervalos por eixo", 16, [8, 12, 16, 24]],
    ["length", "Lado X · m", 0.1],
    ["width", "Lado Y · m", 0.08],
    ["height", "Lado Z · m", 0.06],
    ["conductivity", "Condutividade · W/(m K)", 100],
    ["volumetric", "Capacidade · J/(m³ K)", 3e6],
    ["ambient", "Faces · K", 300],
    ["initial", "Excesso inicial · K", 20],
    ["frame", "Perfil · profile ou quadro em K (Z primeiro)", "profile"],
    ["power", "Fonte · W", 0],
    ["duration", "Duração · s", 10],
  ],
  render: (d) => <VolumeView r={d as LabResult} />,
};
const empic: Spec = {
  title: "PIC eletromagnético 3D",
  blurb:
    "Modo periódico com fundo positivo fixo. Dispersão positiva ativa seis feixes simétricos por célula. A frequência de referência é fria. O deslocamento reconstrói os passos anteriores com as entradas atuais. Campo inicial normalizado por mₑ c ωp/e. Sem colisões ou reações.",
  fields: [
    ["cells", "Células por eixo", 12, [8, 12, 16]],
    ["wave", "Modo", "X", ["X", "XYZ"]],
    ["density", "Densidade · m⁻³", 1e10],
    ["ratio", "Número de onda · ck/ωp", 1],
    ["amplitude", "Amplitude normalizada", 0.0001],
    ["step", "Passo · ωp Δt", 0.05],
    ["spread", "Dispersão por eixo · v/c", 0],
    ["offset", "Passos anteriores", 0],
  ],
  render: (d) => <VolumeView r={d as LabResult} />,
};
type MaterialLoss = Data & { path: number; loss: number; points: number };
const csda: Spec = {
  title: "Perda de energia em materiais",
  blurb:
    "Modelo CSDA entre duas energias. Informe uma tabela de poder de frenagem mássico total em ordem crescente, com energia (MeV) e poder de frenagem (MeV cm²/g) separados por espaço em cada linha. Use ponto decimal.",
  fields: [
    ["material", "Material", ""],
    ["particle", "Partícula", ""],
    ["source", "Fonte e versão", ""],
    ["upper", "Energia inicial · MeV", 1],
    ["lower", "Energia final · MeV", 0.5],
    ["values", "Tabela de frenagem", ""],
  ],
  render: (d) => {
    const r = d as MaterialLoss;
    return (
      <>
        <div className="metrics">
          <div>
            Percurso · g/cm²<b>{fmt(r.path, 6)}</b>
          </div>
          <div>
            Energia perdida · MeV<b>{fmt(r.loss, 6)}</b>
          </div>
          <div>
            Pontos tabelados<b>{r.points}</b>
          </div>
        </div>
        <div className="limits">
          {r.inputs.particle} · {r.inputs.material} · {r.inputs.source}. Dados
          informados pelo usuário, sem validação experimental pelo Particle Accelerator Lab O
          percurso mássico não representa profundidade projetada. Sem
          extrapolação ou flutuações.
        </div>
        <div className="study-grid">
          <Plot
            title="Energia · MeV"
            column={1}
            series={r.samples}
            time="Percurso · g/cm²"
          />
          <Plot
            title="Frenagem · MeV cm²/g"
            column={2}
            series={r.samples}
            time="Percurso · g/cm²"
            color="#ffb000"
          />
        </div>
      </>
    );
  },
};
const composite: Spec = {
  title: "Condução em malha A/B/C",
  blurb:
    "Exemplo didático com potência total distribuída em A. Ponto indica vazio. X varia dentro de cada linha, Y entre linhas e Z entre planos (2³ a 16³). A bancada aproxima solenoides e espiras por cilindros maciços A e tubos, câmaras cilíndricas, emissores e detectores por B. Arcos e toros usam C. Prioridade A, B, C. Confira a máscara e informe as propriedades.",
  fields: [
    ["mask", "Malha · A, B ou ponto", "AAABBB\n".repeat(36).trim()],
    ["pitch", "Célula · m", 0.01],
    ["power", "Fonte A · W", 8],
    ["ka", "k A · W/(m·K)", 10],
    ["kb", "k B · W/(m·K)", 1],
    ["kc", "k C · W/(m·K)", 5],
    ["cc", "C C · J/(m³·K)", 1.5e6],
    ["contact", "Contato entre materiais · m² K/W", 0],
    ["ca", "C A · J/(m³·K)", 2e6],
    ["cb", "C B · J/(m³·K)", 1e6],
    ["ambient", "Ambiente · K", 300],
    ["film", "Convecção · W/(m²·K)", 10],
    ["duration", "Duração · s", 60],
    [
      "initial",
      "Estado inicial · uniform ou quadro em K (Z varia primeiro)",
      "uniform",
    ],
  ],
  render: (d) => <VolumeView r={d as LabResult} />,
};
const relay: Spec = {
  title: "Histerese escalar",
  blurb:
    "Exemplo didático com 41 relés simétricos com limiares entre 0,5 e 1,5 Hc. Preparação em saturação negativa seguida pelo mínimo do campo. A perda soma as inversões após a preparação.",
  fields: [
    ["amplitude", "Amplitude · A/m", 200],
    ["coercivity", "Hc médio · A/m", 60],
    ["saturation", "Ms · A/m", 1e5],
    ["bias", "Deslocamento · A/m", 0],
    ["cycles", "Ciclos", 2],
  ],
  render: (d) => (
    <>
      <Readings r={d as LabResult} mode="relay" />
      <div className="study-grid">
        <Plot
          series={d.samples.map((r) => [r[1], r[3]])}
          column={1}
          title="Laço B (T) × H (A/m)"
          time="H · A/m"
        />
        <Plot
          series={d.samples}
          column={4}
          title="Dissipação · J/m³"
          time="Ciclos"
          color="#ffb000"
        />
      </div>
    </>
  ),
};
const transient: Spec = {
  title: "Transiente com diodos",
  blurb:
    "Exemplo didático com degrau CC e capacitores descarregados. Digite nome, nó inicial, nó final e valor em SI. R, C, V, I ou D (corrente de saturação em A, ânodo primeiro). Terra no nó 0. Euler implícito com Newton. Refine o passo para conferir o resultado.",
  fields: [
    ["netlist", "Ramos CC", "V1 1 0 1\nR1 1 2 1000\nC1 2 0 1e-6\nD1 2 0 1e-12"],
    ["probe", "Nó da sonda", 2],
    ["scale", "nVT · V", 0.026],
    ["state", "Estado · zero ou tensões em ordem de nó (V)", "zero"],
    ["duration", "Duração · s", 0.006],
    ["steps", "Passos", 240],
  ],
  render: (d) => (
    <>
      <Readings r={d as LabResult} mode="transient" />
      <div className="study-grid">
        <Plot series={d.samples} column={1} title="Sonda · V" />
        <Plot
          series={d.samples}
          column={2}
          title="Soma de |I| nos diodos · A"
          color="#ffb000"
        />
      </div>
    </>
  ),
};
const pair: Spec = {
  title: "PIC eletrostático de duas espécies",
  blurb:
    "Exemplo didático em domínio periódico 1D com velocidades térmicas normalizadas por ωpe/k, 32 partículas por espécie e célula. Unidades de energia por elétron em me(ωpe/k)². Sem colisões ou reações.",
  fields: [
    ["ratio", "Massa positiva / me", 25],
    ["offset", "Passos anteriores a reconstruir", 0],
    ["electron", "Dispersão negativa", 0.05],
    ["ion", "Dispersão positiva", 0.01],
    ["amplitude", "Deslocamento × k", 0.01],
    ["cells", "Células", 64],
    ["step", "Δt × ωpe", 0.04],
    ["steps", "Passos", 400],
  ],
  render: (d) => (
    <>
      <Readings r={d as LabResult} mode="pair" />
      {(d as LabResult).drift > 0.02 && (
        <p role="alert">Deriva acima de 2%. Refine a discretização.</p>
      )}
      <div className="study-grid">
        {[
          "Campo · modo fundamental",
          "Cinética negativa",
          "Cinética positiva",
          "Energia total",
        ].map((title, i) => (
          <Plot
            key={title}
            series={d.samples}
            column={i + 1}
            time="ωpe t"
            title={title}
          />
        ))}
      </div>
    </>
  ),
};
const specs: Record<string, Spec> = {
  composite,
  relay,
  transient,
  pair,
  csda,
  mesh,
  motor,
  box,
  empic,
  ac,
  em,
  pic,
  sweep,
  ensemble,
  plasma,
  energy,
  concept,
};
const jobs = "/api/v1/jobs";
type Job = {
  id: string;
  state: "queued" | "running" | "saving" | "done" | "failed" | "cancelled";
  peak_mb: number;
  result?: string;
  error?: string;
};
async function query(path: string, inputs?: Input, root = base) {
  const r = await fetch(
    (inputs ? jobs : root) + path,
    inputs
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(inputs),
        }
      : undefined,
  );
  const data = await r.json();
  if (!r.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : data.detail
            ?.map(
              (e: { loc: string[]; msg: string }) =>
                (specs[path.slice(1)]?.fields.find(
                  (f) => f[0] === e.loc.at(-1),
                )?.[1] ?? "Parâmetros") +
                " · " +
                e.msg
                  .replace("Input should be less than or equal to", "máximo")
                  .replace("Input should be greater than or equal to", "mínimo")
                  .replace("Input should be greater than", "valor acima de")
                  .replace(
                    "Input should be a valid integer",
                    "use um número inteiro",
                  ),
            )
            .join(" / ") || "Falha no cálculo",
    );
  return data;
}
function indicators(mode: string, d: Data): Record<string, number | undefined> {
  const last = d.samples.at(-1)!;
  const metrics: Record<string, number | undefined> = {
    "Tempo de cálculo · s": d.runtime_s,
  };
  if (mode === "csda")
    return { ...metrics, "Percurso · g/cm²": last[0], "Perda · MeV": last[3] };
  if (
    [
      "motor",
      "mesh",
      "box",
      "empic",
      "relay",
      "transient",
      "pair",
      "composite",
    ].includes(mode)
  )
    return { ...metrics, ...measurements(d as LabResult, mode) };
  if (mode === "ac") {
    const r = d as AC;
    return {
      ...metrics,
      "Corrente · A": r.amps,
      "Potência ativa · W": r.power,
      "Temperatura · K": r.peak,
      "Fator de potência": r.factor,
    };
  }
  if (mode === "em") {
    const r = d as EM;
    return {
      ...metrics,
      "ω/ωp": r.omega,
      Deriva: r.drift,
      Referência: r.reference,
    };
  }
  if (mode === "energy") {
    const t = d as Thermal;
    return {
      ...metrics,
      "Temperatura máxima · K": t.peak_temperature,
      "Consumo da rede · J": last[5],
      "Perda de armazenamento · J": last[8],
      "Calor removido · J": last[10],
      "Resíduo máximo · J": t.max_residual,
    };
  }
  if (mode === "concept") {
    const r = d as Design;
    return {
      ...metrics,
      "Campo mínimo · T": r.minimum,
      "Consumo · W": r.load,
      "Saldo · W": r.net,
      "Calor não convertido · W": r.rejected,
      "Diferença de malha · T": r.discrepancy,
    };
  }
  if (mode === "ensemble")
    return {
      ...metrics,
      "Partículas perdidas": last[2],
      "Divergência RMS · rad":
        (d as Ensemble).divergence_rad?.at(-1) ?? undefined,
      "Energia cinética final · J": last[3],
      "Dispersão espacial RMS · m": last[1] ? last[7] : undefined,
    };
  if (mode === "plasma") {
    const r = d as Plasma;
    return {
      ...metrics,
      "Frequência normalizada": r.omega,
      "Amortecimento normalizado": r.gamma,
      "Desvio de massa": r.mass_error,
      "Erro do ajuste": r.fit_error,
    };
  }
  if (mode === "pic") {
    const r = d as Pic;
    return {
      ...metrics,
      "ω/ωp": r.omega,
      "Deriva energética": r.drift,
      "Defeito de carga": r.defect,
    };
  }
  const best = d.samples.find((x) => x[10] === 1);
  return {
    ...metrics,
    Avaliações: d.samples.length,
    Admissíveis: d.samples.filter((x) => x[10] > 0).length,
    "Saldo inferior ótimo · W": best?.[5],
    "Campo mínimo do ótimo · T": best?.[2],
  };
}
function Compare({ mode, a, rows }: { mode: string; a: Data; rows: Row[] }) {
  const [key, select] = useState("");
  const [other, setOther] = useState<Data>();
  const [error, warn] = useState("");
  useEffect(() => {
    let current = true;
    if (key)
      query("/" + key)
        .then((data) => {
          if (current) setOther(data);
        })
        .catch((e) => {
          if (current) warn(String(e));
        });
    return () => {
      current = false;
    };
  }, [key]);
  const left = indicators(mode, a),
    right = other && indicators(mode, other);
  return (
    <details className="comparison">
      <summary>Comparar com outro estudo</summary>
      <label>
        Execução B{" "}
        <select
          aria-label="Execução B"
          value={key}
          onChange={(e) => {
            select(e.target.value);
            setOther(undefined);
            warn("");
          }}
        >
          <option value="">Escolher execução</option>
          {rows
            .filter((r) => r.id !== a.id)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {new Date(r.created).toLocaleString("pt-BR")} ·{" "}
                {r.id.slice(0, 5)}
              </option>
            ))}
        </select>
      </label>
      {rows.length < 2 && (
        <small> Execute um segundo estudo neste ambiente.</small>
      )}
      {error && <div role="alert">{error}</div>}
      {other && right && (
        <>
          <p>
            A · {a.model} / B · {other.model}
          </p>
          <table>
            <thead>
              <tr>
                <th>Indicador</th>
                <th>A</th>
                <th>B</th>
                <th>B − A</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(left).map(([label, x]) => {
                const y = right[label];
                return (
                  <tr key={label}>
                    <td>{label}</td>
                    <td>{x === undefined ? "—" : fmt(x, 6)}</td>
                    <td>{y === undefined ? "—" : fmt(y, 6)}</td>
                    <td>
                      {x === undefined || y === undefined ? "—" : fmt(y - x, 6)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <small>Entradas diferentes (A → B)</small>
          {Array.from(
            new Set([...Object.keys(a.inputs), ...Object.keys(other.inputs)]),
          )
            .filter((k) => a.inputs[k] !== other.inputs[k])
            .map((k) => (
              <div key={k}>
                {specs[mode].fields.find((f) => f[0] === k)?.[1] ?? k} ·{" "}
                {String(a.inputs[k] ?? "—").slice(0, 100)} →{" "}
                {String(other.inputs[k] ?? "—").slice(0, 100)}
              </div>
            ))}
        </>
      )}
    </details>
  );
}
export function Branch({
  mode,
  rows,
  inputs,
  resume,
}: {
  mode: string;
  rows: number[][];
  inputs: Input;
  resume: (v: Input) => void;
}) {
  const [step, setStep] = useState(0);
  if (
    !["motor", "pair", "transient"].includes(mode) ||
    !rows?.length ||
    !inputs
  )
    return null;
  const row = rows[Math.min(step, rows.length - 1)];
  if (mode === "transient" && row.length <= 4) return null;
  return (
    <div className="limits">
      <label>
        Amostra de partida · {step + 1}/{rows.length}
        <input
          type="range"
          min="0"
          max={rows.length - 1}
          value={step}
          onChange={(e) => setStep(e.target.valueAsNumber)}
        />
      </label>
      <button
        onClick={() =>
          resume({
            ...inputs,
            ...(mode === "motor"
              ? { start: [row[1], row[2], row[10] ?? 0].join(" ") }
              : mode === "transient"
                ? { state: row.slice(4).join(" ") }
                : { offset: Number(inputs.offset ?? 0) + step }),
          })
        }
      >
        {mode === "pair"
          ? "Reconstruir até a amostra"
          : "Continuar desta amostra"}
      </button>
    </div>
  );
}
export default function Studies({
  mode,
  studio,
}: {
  mode: string;
  studio: () => void;
}) {
  const spec = specs[mode];
  const species = useLab((s) => s.data?.species);
  const [rows, list] = useState<Row[]>([]);
  const [result, show] = useState<Data>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [rev, key] = useState(0);
  const draftKey = "ark.study.inputs." + mode;
  function migrate(value: Input) {
    if (!value) return value;
    if (mode === "motor")
      return {
        memory: 0,
        threshold: 0.2,
        relaxation: 0.01,
        start: "rest",
        ...value,
      };
    if (mode === "box") return { frame: "profile", ...value };
    if (mode === "empic") return { spread: 0, offset: 0, ...value };
    if (mode === "pair") return { offset: 0, ...value };
    if (mode === "transient") return { state: "zero", ...value };
    if (mode === "composite") return { kc: 5, cc: 1.5e6, contact: 0, ...value };
    if (mode === "ensemble")
      return { boundary: "Absorção", scattering: 0, pairs: 0, ...value };
    if (mode === "pic") return { ions: "Fixos", ...value };
    return value;
  }
  const [draft, fill] = useState<Input | undefined>(() => {
    try {
      const old = migrate(JSON.parse(localStorage.getItem(draftKey) ?? "null"));
      if (old && spec.fields.every(([k, , v]) => typeof old[k] === typeof v))
        return old;
    } catch {
      /* damaged draft */
    }
  });
  const [axis, chooseAxis] = useState(
    String(draft?.parameter ?? "Corrente · A"),
  );
  const [resolution, setResolution] = useState(8);
  const form = useRef<HTMLFormElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const readInputs = (element: HTMLFormElement): Input => {
    const values = new FormData(element);
    return Object.fromEntries(
      spec.fields.map(([k, , v]) => [
        k,
        typeof v === "number" ? Number(values.get(k)) : String(values.get(k)),
      ]),
    );
  };
  function multiline(k: string) {
    if (k === "frame") return 400000;
    if (k === "state") return 600;
    if (k === "initial" && mode === "composite") return 110000;
    return k === "values"
      ? 16000
      : k === "netlist"
        ? 2400
        : k === "mask"
          ? 5000
          : 0;
  }
  function preload(values: Input) {
    localStorage.setItem(draftKey, JSON.stringify(values));
    fill(values);
    show(undefined);
    key((n) => n + 1);
    edit(false);
    warn("");
  }
  function saveInputs() {
    if (!form.current?.reportValidity()) return;
    const blob = new Blob(
      [
        JSON.stringify(
          { schema: "ark-inputs/1", mode, inputs: readInputs(form.current) },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.download = mode + ".ark.json";
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  async function openInputs(source: File) {
    try {
      if (source.size > 450000) throw Error();
      const doc = JSON.parse(await source.text());
      const values = migrate(doc.inputs);
      if (
        doc.schema !== "ark-inputs/1" ||
        doc.mode !== mode ||
        Object.keys(values).length !== spec.fields.length ||
        !spec.fields.every(([k, , v, options]) => {
          const x = values[k];
          const allowed =
            options ??
            (k === "first" || k === "second"
              ? Object.keys(species ?? {})
              : undefined);
          return (
            typeof x === typeof v &&
            (typeof x === "number"
              ? Number.isFinite(x)
              : typeof x === "string" &&
                x.trim().length > 0 &&
                x.length <= (multiline(k) || 300)) &&
            (!allowed || allowed.includes(x))
          );
        })
      )
        throw Error();
      localStorage.setItem(draftKey, JSON.stringify(values));
      fill(values);
      chooseAxis(String(values.parameter ?? "Corrente · A"));
      show(undefined);
      key((n) => n + 1);
      edit(false);
      warn("");
    } catch {
      warn(
        "Arquivo incompatível. Confira o ambiente, a versão e os parâmetros.",
      );
    }
  }
  const [job, track] = useState<Job>();
  const mounted = useRef(true);
  const storageKey = "ark.job." + mode;
  const [dirty, edit] = useState(false);
  useEffect(() => {
    let active = true;
    mounted.current = true;
    const pending = sessionStorage.getItem(storageKey);
    if (pending) void execute("/" + pending, undefined, true);
    query("?mode=" + mode)
      .then((r) => {
        if (active) list((old) => (old.length ? old : r));
      })
      .catch((e) => warn(String(e)));
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [mode, storageKey]);
  async function execute(path: string, input?: Input, resume = false) {
    wait(true);
    warn("");
    try {
      let d;
      if (input || resume) {
        let task: Job = await query(path, input, jobs);
        sessionStorage.setItem(storageKey, task.id);
        while (["queued", "running", "saving"].includes(task.state)) {
          if (!mounted.current) return;
          track(task);
          await new Promise((resolve) => setTimeout(resolve, 220));
          task = await query("/" + task.id, undefined, jobs);
        }
        if (!mounted.current) return;
        if (sessionStorage.getItem(storageKey) === task.id)
          sessionStorage.removeItem(storageKey);
        if (!task.result) throw Error(task.error || "Estudo cancelado.");
        d = await query("/" + task.result);
      } else d = await query(path);
      fill(undefined);
      localStorage.setItem(
        draftKey,
        JSON.stringify(
          Object.fromEntries(
            spec.fields.map(([k, , v]) => [k, d.inputs[k] ?? v]),
          ),
        ),
      );
      chooseAxis(String(d.inputs.parameter ?? "Corrente · A"));
      show(d);
      edit(false);
      key((n) => n + 1);
      if (input || resume)
        list((old) =>
          [d, ...old.filter((x) => x.id !== d.id)]
            .slice(0, 100)
            .map(({ id, created }) => ({ id, created })),
        );
    } catch (e) {
      if (resume && sessionStorage.getItem(storageKey) === path.slice(1))
        sessionStorage.removeItem(storageKey);
      warn(String(e));
    } finally {
      track(undefined);
      wait(false);
    }
  }
  return (
    <div className="study">
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          const inputs = readInputs(e.currentTarget);
          void execute("/" + mode, inputs);
        }}
      >
        {mode === "mesh" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              try {
                preload({
                  ...readInputs(form.current!),
                  ...seriesNetlist(useScene.getState().parts),
                });
              } catch (e) {
                warn(String(e));
              }
            }}
          >
            Gerar série CA da bancada · ordem X
          </button>
        )}
        {mode === "composite" && (
          <label>
            Resolução da bancada{" "}
            <select
              value={resolution}
              onChange={(e) => setResolution(Number(e.target.value))}
            >
              {[8, 12, 16].map((n) => (
                <option key={n} value={n}>
                  {n}³
                </option>
              ))}
            </select>
          </label>
        )}
        {mode === "composite" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              try {
                const { skipped, ...geometry } = voxelize(
                  useScene.getState().parts,
                  resolution,
                );
                preload({ ...readInputs(form.current!), ...geometry });
                if (skipped)
                  warn("Peças visíveis sem representação na malha: " + skipped);
              } catch (e) {
                warn(String(e));
              }
            }}
          >
            Gerar malha da bancada
          </button>
        )}
        {mode === "ac" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              try {
                if (!form.current) return;
                const values = {
                  ...readInputs(form.current),
                  ...seriesCircuit(useScene.getState().parts),
                };
                localStorage.setItem(draftKey, JSON.stringify(values));
                fill(values);
                show(undefined);
                key((n) => n + 1);
                warn("");
                edit(false);
              } catch (e) {
                warn(String(e));
              }
            }}
          >
            Usar ramo em série da bancada
          </button>
        )}
        <h2>
          <SlidersHorizontal />
          Parâmetros
          <div className="grow" />
          <button
            type="button"
            disabled={busy}
            title="Abrir parâmetros JSON"
            onClick={() => file.current?.click()}
          >
            <FolderOpen />
          </button>
          <button
            type="button"
            disabled={busy}
            title="Salvar parâmetros JSON"
            onClick={saveInputs}
          >
            <Save />
          </button>
          <input
            type="file"
            ref={file}
            accept=".json"
            hidden
            onChange={(e) => {
              const source = e.target.files?.[0];
              e.target.value = "";
              if (source) void openInputs(source);
            }}
          />
        </h2>
        <fieldset
          aria-label="Parâmetros do estudo"
          disabled={busy}
          key={rev + ":" + Boolean(mode === "ensemble" && species)}
          onChange={() => {
            edit(true);
            if (form.current?.checkValidity())
              localStorage.setItem(
                draftKey,
                JSON.stringify(readInputs(form.current)),
              );
          }}
        >
          {spec.fields.map(([k, label, v, options]) => {
            const varied =
              mode === "sweep" &&
              k === (axis === "Calor · W" ? "heat" : "current");
            if (varied) label += " (grade)";
            if (mode === "sweep" && (k === "start" || k === "stop"))
              label += " · " + axis.slice(-1);
            const choices =
              options ??
              (k === "first" || k === "second"
                ? Object.keys(species ?? {})
                : null);
            return (
              <label key={k} className={multiline(k) ? "netlist" : undefined}>
                {label}
                {multiline(k) ? (
                  <textarea
                    spellCheck={false}
                    rows={8}
                    required
                    name={k}
                    maxLength={multiline(k)}
                    defaultValue={draft?.[k] ?? result?.inputs[k] ?? v}
                  />
                ) : choices ? (
                  <select
                    name={k}
                    onChange={
                      k === "parameter"
                        ? (e) => chooseAxis(e.target.value)
                        : undefined
                    }
                    defaultValue={draft?.[k] ?? result?.inputs[k] ?? v}
                  >
                    {choices.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={k}
                    readOnly={varied}
                    aria-description={
                      varied ? "Valor substituído pela grade" : undefined
                    }
                    type={typeof v === "string" ? "text" : "number"}
                    step="any"
                    required
                    defaultValue={inputValue(
                      draft?.[k] ?? result?.inputs[k] ?? v,
                    )}
                  />
                )}
              </label>
            );
          })}
        </fieldset>
        <div className="runbar">
          <button
            className="primary"
            disabled={busy || (mode === "ensemble" && !species)}
          >
            <Play />
            {busy ? "Calculando…" : "Executar estudo"}
          </button>
          {job && (
            <>
              <small role="status">
                {job.state === "queued"
                  ? "Na fila"
                  : job.state === "saving"
                    ? "Gravando"
                    : "Calculando"}{" "}
                · pico {job.peak_mb} MiB
              </small>
              <button
                type="button"
                disabled={job.state === "saving"}
                onClick={async () => {
                  try {
                    const r = await fetch(jobs + "/" + job.id, {
                      method: "DELETE",
                    });
                    if (!r.ok) warn("Falha ao cancelar.");
                  } catch {
                    warn("Sem conexão com o serviço.");
                  }
                }}
              >
                Cancelar estudo
              </button>
            </>
          )}
          {error && <div role="alert">{error}</div>}
        </div>
      </form>
      <div className="study-output">
        <div className="study-head">
          <div>
            <h1>{spec.title}</h1>
            <small>{spec.blurb}</small>
          </div>
          <label>
            <History size={16} /> Histórico
            <select
              aria-label="Histórico"
              disabled={busy}
              value={result?.id ?? ""}
              onChange={(e) => execute("/" + e.target.value)}
            >
              <option value="" disabled>
                Abrir execução
              </option>
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {new Date(r.created).toLocaleString("pt-BR")} ·{" "}
                  {r.id.slice(0, 5)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {result ? (
          <div key={result.id} className="study-body">
            <div className="exportbar">
              {dirty ? (
                <span>
                  Parâmetros alterados · mostrando a execução anterior
                </span>
              ) : (
                result.model
              )}
              {result.runtime_s !== undefined && (
                <small>Solver · {fmt(result.runtime_s)} s</small>
              )}
              <div className="grow" />
              {["csv", "h5", "md"].map((ext) => (
                <a
                  key={ext}
                  download
                  href={base + "/" + result.id + "/export/" + ext}
                >
                  <Download size={14} />
                  {ext === "md" ? "Relatório" : ext === "csv" ? "CSV" : "HDF5"}
                </a>
              ))}
            </div>
            <Compare mode={mode} a={result} rows={rows} />
            {!busy && (
              <Branch
                mode={mode}
                rows={result.samples}
                inputs={result.inputs}
                resume={preload}
              />
            )}
            {["composite", "box", "empic"].includes(mode) ? (
              <VolumeView
                r={result as LabResult}
                restart={busy ? undefined : preload}
              />
            ) : (
              spec.render(result)
            )}
            {mode === "concept" && (
              <button
                disabled={dirty || busy}
                title={
                  dirty
                    ? "Execute as alterações antes de transferir"
                    : undefined
                }
                className="primary"
                onClick={() => {
                  const coils = (result as Design).coils.map((c) => ({
                    ...make("helix", 0),
                    ...c,
                  }));
                  useScene.getState().commit(coils, coils[0].id);
                  studio();
                }}
              >
                Substituir montagem pelas hélices · 3D
              </button>
            )}
          </div>
        ) : (
          <div className="intro">
            <h1>{busy ? "Calculando…" : "Nenhuma execução aberta"}</h1>Execute
            os parâmetros à esquerda ou escolha um estudo salvo no histórico.
          </div>
        )}
      </div>
    </div>
  );
}
