import { useEffect, useState, useRef, type ReactNode } from "react";
import { Download, Play, SlidersHorizontal, History } from "lucide-react";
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
import { make, useScene, type Part } from "./model";
type Option = string | number;
type Input = Record<string, Option>;
type Field = [string, string, Option, Option[]?];
type Row = { id: string; created: string };
type Data = Row & {
  model: string;
  inputs: Input;
  samples: number[][];
  columns: string[];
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
            width={78}
            domain={["auto", "auto"]}
            tickFormatter={(n) => fmt(n, 2)}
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
        {fmt(min)} a {fmt(peak)} {unit} · escala √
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
  density: number[][][];
  peak: number;
  species: {
    name: string;
    initial: number;
    remaining: number;
    faces: number[];
    max_work_error_J: number;
  }[];
};
function EnsembleView({ result: r }: { result: Ensemble }) {
  const [index, frame] = useState(r.samples.length - 1);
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
      <h3>Perdas acumuladas por face · quadro final</h3>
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
        Caixa absorvente centrada na origem. O resíduo é medido por partícula
        sobrevivente nos quadros registrados. As perdas retiram energia da
        população ativa.
      </small>
    </>
  );
}
const ensemble: Spec = {
  title: "Conjunto de partículas",
  blurb:
    "Boris clássico · campos uniformes próprios deste estudo. Sem colisões, carga espacial ou influência das peças 3D.",
  fields: [
    ["first", "Espécie A", "e−"],
    ["second", "Espécie B", "p+ / H+"],
    ["fraction", "Fração de B · 0–1", 0.35],
    ["count", "Partículas", 2048],
    ["seed", "Semente", 42],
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
  title: "A.R.K. conceitual",
  blurb: caution,
  fields: [
    ["major", "Raio maior · m", 1.2],
    ["minor", "Raio menor · m", 0.36],
    ["turns", "Voltas", 12],
    ["count", "Hélices", 2, [1, 2]],
    ["current", "Corrente por hélice · A", 1000],
    ["resistance", "Resistência por hélice · Ω", 0.002],
    ["source", "Fonte ou referência", "Exemplo hipotético"],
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
  blurb: "Compare uma e duas hélices por corrente. " + caution,
  fields: [
    [
      "objective",
      "Maximizar",
      "Saldo inferior",
      ["Saldo inferior", "Campo mínimo"],
    ],
    ["start", "Início · A", 0],
    ["stop", "Fim · A", 2000],
    ["steps", "Pontos", 11],
    ["budget", "Orçamento de avaliações", 50],
    ...concept.fields.filter(([k]) => k !== "count" && k !== "current"),
  ],
  render: (r) => {
    const rows = [...r.samples].sort((a, b) => (a[10] || 401) - (b[10] || 401));
    const best = rows[0];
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
            Corrente ótima · A<b>{best[10] ? fmt(best[0]) : "—"}</b>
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
              time="Corrente · A"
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
                  "A",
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
const specs: Record<string, Spec> = {
  sweep,
  ensemble,
  plasma,
  energy,
  concept,
};
async function query(path: string, inputs?: Input) {
  const r = await fetch(
    base + path,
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
                (Object.values(specs)
                  .flatMap((spec) => spec.fields)
                  .find((f) => f[0] === e.loc.at(-1))?.[1] ?? "Parâmetros") +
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
  const [dirty, edit] = useState(false);
  useEffect(() => {
    let active = true;
    query("?mode=" + mode)
      .then((r) => {
        if (active) list(r);
      })
      .catch((e) => warn(String(e)));
    return () => {
      active = false;
    };
  }, [mode]);
  async function execute(path: string, input?: Input) {
    wait(true);
    warn("");
    try {
      const d = await query(path, input);
      show(d);
      edit(false);
      key((n) => n + 1);
      if (input)
        list((old) =>
          [d, ...old].slice(0, 100).map(({ id, created }) => ({ id, created })),
        );
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="study">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          const inputs = Object.fromEntries(
            spec.fields.map(([k, , v]) => [
              k,
              typeof v === "number"
                ? Number(values.get(k))
                : String(values.get(k)),
            ]),
          );
          void execute("/" + mode, inputs);
        }}
      >
        <h2>
          <SlidersHorizontal />
          Parâmetros
        </h2>
        <fieldset
          disabled={busy}
          key={rev + ":" + Boolean(mode === "ensemble" && species)}
          onChange={() => edit(true)}
        >
          {spec.fields.map(([k, label, v, options]) => {
            const choices =
              options ??
              (k === "first" || k === "second"
                ? Object.keys(species ?? {})
                : null);
            return (
              <label key={k}>
                {label}
                {choices ? (
                  <select name={k} defaultValue={result?.inputs[k] ?? v}>
                    {choices.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={k}
                    type={k === "source" ? "text" : "number"}
                    step="any"
                    required
                    defaultValue={inputValue(result?.inputs[k] ?? v)}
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
            {spec.render(result)}
            {mode === "concept" && (
              <button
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
