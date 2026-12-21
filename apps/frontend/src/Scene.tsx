import { useInspection, views } from "./Inspection";
import { useMemo, useLayoutEffect, useRef } from "react";
import { useLab } from "./Lab";
import { Line } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import {
  OrbitControls,
  Grid,
  GizmoHelper,
  GizmoViewport,
  Edges,
} from "@react-three/drei";
import { Group, Mesh, Plane, Vector3, DoubleSide } from "three";
import { useNet, heatColor } from "./Network";
import {
  catalog,
  modular,
  make,
  type Kind,
  type Part,
  useScene,
} from "./model";

const steel = "#99adbf",
  dark = "#35485f",
  copper = "#ed8952";
function Shell({
  x = 0,
  r,
  w,
  color,
  glass = false,
  open = false,
}: {
  x?: number;
  r: number;
  w: number;
  color: string;
  glass?: boolean;
  open?: boolean;
}) {
  return (
    <mesh position-x={x} rotation-z={Math.PI / 2}>
      <cylinderGeometry args={[r, r, w, 64, 1, open]} />
      <meshStandardMaterial
        color={color}
        roughness={0.31}
        metalness={glass ? 0.18 : 0.54}
        side={DoubleSide}
        transparent={glass}
        opacity={glass ? 0.29 : 1}
        depthWrite={!glass}
      />
    </mesh>
  );
}
function Ring({
  x,
  r,
  t,
  color,
}: {
  x: number;
  r: number;
  t: number;
  color: string;
}) {
  return (
    <mesh position-x={x} rotation-y={Math.PI / 2}>
      <torusGeometry args={[r, t, 12, 64]} />
      <meshStandardMaterial color={color} metalness={0.55} roughness={0.3} />
    </mesh>
  );
}
import { CurveMesh, TraceLayer } from "./Curves";
function Device({ part }: { part: Part }) {
  const { kind, p, a, id } = part;
  const { length: w, r, color } = catalog[kind];
  const { selected, select } = useScene();
  if (modular(kind))
    return (
      <group
        position={p}
        rotation={a}
        onClick={(e) => {
          e.stopPropagation();
          select(id);
        }}
      >
        <mesh>
          {kind === "sphere" ? (
            <sphereGeometry args={[r, 32, 20]} />
          ) : (
            <boxGeometry args={[w, 1.6 * r, 1.6 * r]} />
          )}
          <meshStandardMaterial color={color} metalness={0.4} />
          <Edges color={selected === id ? "#41d6e6" : "#456680"} />
        </mesh>
        {[-1, 1].map((s) => (
          <Ring x={(s * w) / 2} key={s} r={r * 0.58} t={0.025} color={steel} />
        ))}
        <mesh position-z={r * 0.82}>
          <boxGeometry args={[w * 0.7, r * 0.48, 0.02]} />
          <meshStandardMaterial color={dark} />
        </mesh>
      </group>
    );
  if (part.shape) return <CurveMesh part={part} />;
  const winding = kind === "coil" || kind === "loop";
  const bore = winding ? 0.33 : r * 0.78;
  return (
    <group
      position={p}
      rotation={a}
      onClick={(e) => {
        if (e.delta < 4) {
          e.stopPropagation();
          select(id);
        }
      }}
    >
      {kind !== "loop" && (
        <Shell
          r={bore}
          w={w}
          color={winding ? dark : color}
          open
          glass={kind === "tube"}
        />
      )}
      {winding &&
        Array.from({ length: kind === "loop" ? 1 : 14 }, (_, i) => (
          <Ring
            key={i}
            x={kind === "loop" ? 0 : (i - 6.5) * 0.088}
            r={r - 0.049}
            t={kind === "loop" ? 0.06 : 0.043}
            color={copper}
          />
        ))}
      {kind !== "loop" &&
        [-1, 1].map((side) => (
          <group key={side} position-x={side * (w / 2 - 0.05)}>
            <Shell r={r} w={0.09} color={steel} open />
            {[-1, 1].map((s) => (
              <mesh key={s} position-x={s * 0.045} rotation-y={Math.PI / 2}>
                <ringGeometry args={[bore * 0.93, r, 64]} />
                <meshStandardMaterial side={DoubleSide} color={steel} />
              </mesh>
            ))}
            <Ring x={0} r={r} t={0.012} color={dark} />
            {Array.from({ length: 12 }, (_, j) => (
              <group key={j} rotation-x={(j * Math.PI) / 6}>
                <group position-y={(r + bore) / 2}>
                  <Shell w={0.115} r={0.021} color={dark} />
                </group>
              </group>
            ))}
          </group>
        ))}
      {(kind === "source" || kind === "detector") && (
        <>
          <Shell w={w * 0.84} r={r * 0.83} color={dark} />
          <Ring x={0} r={r * 0.84} t={0.025} color={color} />
          <Shell
            x={((kind === "source" ? -1 : 1) * w) / 2}
            r={bore * 0.87}
            w={0.012}
            color={color}
          />
        </>
      )}
      {kind !== "tube" && kind !== "loop" && (
        <group>
          <mesh position-y={-0.59}>
            <boxGeometry args={[w * 0.48, 0.46, 0.24]} />
            <meshStandardMaterial color={dark} />
          </mesh>
          <mesh position-y={-0.82}>
            <boxGeometry args={[w * 0.85, 0.08, 0.76]} />
            <meshStandardMaterial color={steel} />
          </mesh>
        </group>
      )}
      {selected === id && (
        <mesh>
          <boxGeometry args={[w + 0.05, 2 * r + 0.14, 2 * r + 0.14]} />
          <meshBasicMaterial visible={false} />
          <Edges color="#41d6e6" />
        </mesh>
      )}
    </group>
  );
}
import { VectorLayer } from "./VectorLayer";
import { trajectoryPoints } from "./trajectory";
function Trace() {
  const { result, index } = useLab();
  const points = useMemo(
    () => result && trajectoryPoints(result.samples),
    [result],
  );
  if (!points) return null;
  return (
    <>
      <Line
        points={points}
        color="#4cf4ff"
        lineWidth={2}
        depthTest={false}
        transparent
        renderOrder={10}
      />
      <mesh position={points[index]} renderOrder={11}>
        <sphereGeometry args={[0.047, 20, 12]} />
        <meshBasicMaterial color="#ffe48a" depthTest={false} transparent />
      </mesh>
    </>
  );
}
function Directions() {
  const { config, result, index } = useLab();
  const row = result?.samples[index];
  const start = row?.slice(1, 4) ?? config.position;
  if (!start.every(Number.isFinite)) return null;
  return (
    <>
      {[row?.slice(4, 7) ?? config.velocity, config.electric].map((v, i) => {
        const dir = new Vector3().fromArray(v);
        return dir.length() > 0 && Number.isFinite(dir.length()) ? (
          <arrowHelper
            key={i}
            args={[
              dir.normalize(),
              new Vector3().fromArray(start),
              i ? 0.55 : 0.8,
              i ? "#b29cff" : "#ffbd60",
              0.13,
              0.07,
            ]}
          />
        ) : null;
      })}
    </>
  );
}
export function Preview({ kind }: { kind: Kind }) {
  const part = useMemo(() => make(kind, 0), [kind]);
  return (
    <Canvas frameloop="demand" camera={{ position: [3, 2, 4], fov: 40 }}>
      <ambientLight intensity={1.5} />
      <directionalLight intensity={3} position={[2, 3, 5]} />
      <group scale={part.shape ? 1 : 1.9}>
        <Device part={part} />
      </group>
      <OrbitControls enableZoom={false} />
    </Canvas>
  );
}
function ThermalMap() {
  const { record, index, paint } = useNet();
  const { parts } = useScene();
  if (!record || !paint) return null;
  return (
    <>
      {record.inputs.nodes.map((n, i) => {
        const p = parts.find((x) => x.id === n.id);
        return (
          p &&
          !p.hidden && (
            <mesh key={p.id} position={p.p} renderOrder={30}>
              <sphereGeometry args={[0.12, 24, 16]} />
              <meshBasicMaterial
                depthTest={false}
                transparent
                color={heatColor(record, index, i)}
              />
            </mesh>
          )
        );
      })}
    </>
  );
}
function Hardware() {
  const { parts, selected } = useScene();
  const { opacity, spread, cut, offset } = useInspection();
  const group = useRef<Group>(null);
  useLayoutEffect(() => {
    const normal = new Vector3().setComponent(
      Math.max(0, ["YZ", "XZ", "XY"].indexOf(cut)),
      -1,
    );
    const planes = cut ? [new Plane(normal, offset)] : null;
    group.current?.traverse((obj) => {
      if (!(obj instanceof Mesh) || Array.isArray(obj.material)) return;
      const m = obj.material;
      m.userData.base ??= {
        opacity: m.opacity,
        transparent: m.transparent,
        depthWrite: m.depthWrite,
      };
      m.opacity = m.userData.base.opacity * opacity;
      m.transparent = opacity < 1 || m.userData.base.transparent;
      m.depthWrite = opacity === 1 && m.userData.base.depthWrite;
      m.clippingPlanes = planes;
      m.needsUpdate = true;
    });
  }, [opacity, cut, offset, parts, selected]);
  return (
    <group ref={group}>
      {parts.map(
        (p, i) =>
          !p.hidden && (
            <group
              key={p.id}
              position-x={spread * (i - (parts.length - 1) / 2)}
            >
              <Device part={p} />
            </group>
          ),
      )}
    </group>
  );
}
export function Scene({
  grid,
  reset,
  ortho,
  vectors,
  recording,
}: {
  grid: boolean;
  reset: number;
  ortho: boolean;
  vectors: boolean;
  recording: boolean;
}) {
  const { select } = useScene();
  const { camera, spread } = useInspection();
  return (
    <Canvas
      key={reset + ":" + ortho + camera}
      gl={{ preserveDrawingBuffer: true }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
      orthographic={ortho}
      frameloop={recording ? "always" : "demand"}
      dpr={[1, 1.6]}
      camera={{
        position: views[camera],
        ...(ortho ? { zoom: 74 } : { fov: 36 }),
        near: 0.01,
        far: 300,
      }}
      onPointerMissed={() => select("")}
    >
      <hemisphereLight intensity={1.75} groundColor="#7d9cbb" />
      <directionalLight position={[2, 5, 3]} intensity={3.3} />
      <directionalLight position={[-3, 1, -4]} intensity={4} color="#a3dfff" />
      {grid && (
        <Grid
          position={[0, -0.87, 0]}
          args={[80, 80]}
          cellSize={0.25}
          sectionSize={1}
          cellColor="#243953"
          sectionColor="#39536c"
          fadeDistance={23}
        />
      )}
      <Hardware />
      {!spread && (
        <>
          <Trace />
          <ThermalMap />
          {vectors && <Directions />}
          <VectorLayer />
          <TraceLayer />
        </>
      )}
      <OrbitControls makeDefault minDistance={0.7} maxDistance={70} />
      <GizmoHelper alignment="top-right" margin={[58, 60]}>
        <GizmoViewport
          axisColors={["#ed7883", "#65d5ac", "#699dfa"]}
          labelColor="#091320"
        />
      </GizmoHelper>
    </Canvas>
  );
}
