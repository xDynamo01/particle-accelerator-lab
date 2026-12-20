import { DoubleSide } from "three";
import { Line } from "@react-three/drei";
import { useMemo } from "react";
import { useTrace } from "./Geometry";
import { useScene, type Part } from "./model";
import { WindingCurve } from "./centerline";
export function CurveMesh({ part }: { part: Part }) {
  const g = part.shape!,
    winding = part.kind === "helix";
  const path = useMemo(() => new WindingCurve(g, winding), [g, winding]);
  const { selected, select } = useScene();
  return (
    <mesh
      rotation={part.a}
      position={part.p}
      onClick={(e) => {
        if (e.delta < 4) {
          e.stopPropagation();
          select(part.id);
        }
      }}
    >
      <tubeGeometry
        args={[
          path,
          winding ? g.turns * 32 : 128,
          winding ? 0.022 : g.minor,
          16,
          g.arc === 360,
        ]}
      />
      <meshStandardMaterial
        side={DoubleSide}
        color={winding ? "#ef945d" : "#6fc3ef"}
        transparent={!winding}
        opacity={winding ? 1 : 0.24}
        metalness={winding ? 0.52 : 0.13}
        roughness={0.3}
        depthWrite={winding}
        emissive={
          selected === part.id ? (winding ? "#462000" : "#0e6170") : "#000000"
        }
      />
    </mesh>
  );
}
export function TraceLayer() {
  const { path, seed } = useTrace();
  if (!path) return null;
  return (
    <group>
      {path.points.length > 1 && (
        <Line points={path.points} color="#41d6e6" lineWidth={2} />
      )}
      <mesh position={seed}>
        <sphereGeometry args={[0.052, 18, 12]} />
        <meshBasicMaterial color="#ffce6b" />
      </mesh>
    </group>
  );
}
