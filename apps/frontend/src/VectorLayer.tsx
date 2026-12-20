import { useMemo } from "react";
import { Color, Vector3 } from "three";
import { useField } from "./Fields";
export function glyph(row: number[], maximum: number) {
  const direction = new Vector3(row[3], row[4], row[5]);
  const magnitude = direction.length();
  if (!maximum || !magnitude) return null;
  const scale = magnitude / maximum;
  return {
    origin: new Vector3(row[0], row[1], row[2]),
    direction: direction.normalize(),
    length: 0.155 * Math.sqrt(scale),
    color: new Color("#41d6e6").lerp(new Color("#ffbd60"), scale),
  };
}
export function VectorLayer() {
  const { survey, probe, show } = useField();
  const arrows = useMemo(
    () =>
      survey?.samples.map((row, i) => {
        const g = glyph(row, survey.max_T);
        return (
          g && (
            <arrowHelper
              key={i}
              args={[
                g.direction,
                g.origin,
                g.length,
                g.color,
                g.length * 0.36,
                g.length * 0.22,
              ]}
            />
          )
        );
      }),
    [survey],
  );
  if (!survey || !show) return null;
  return (
    <group>
      {arrows}
      <mesh position={probe} renderOrder={20}>
        <octahedronGeometry args={[0.056]} />
        <meshBasicMaterial transparent depthTest={false} color="#ffbd60" />
      </mesh>
    </group>
  );
}
