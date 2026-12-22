import { useEffect, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Edges } from "@react-three/drei";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { DoubleSide, MeshStandardMaterial } from "three";
export default function Isosurface({
  volume,
  level,
  dimensions,
}: {
  volume: number[][][];
  level: number;
  dimensions?: [number, number, number];
}) {
  const bounded = Boolean(dimensions);
  const mesh = useMemo(() => {
    const n = volume.length,
      period = bounded ? n - 1 : n,
      m = period + 3;
    const cell = (i: number) =>
      bounded ? Math.min(n - 1, Math.max(0, i - 1)) : (i + n - 1) % n;
    const object = new MarchingCubes(
      m,
      new MeshStandardMaterial({
        color: "#48dacc",
        side: DoubleSide,
        transparent: true,
        opacity: 0.78,
      }),
      false,
      false,
      30000,
    );
    for (let x = 0; x < m; x++)
      for (let y = 0; y < m; y++)
        for (let z = 0; z < m; z++)
          object.setCell(x, y, z, volume[cell(x)][cell(y)][cell(z)]);
    object.isolation = level;
    object.update();
    object.scale.setScalar(m / period);
    object.position.setScalar(1 / period);
    return object;
  }, [volume, level, bounded]);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
    },
    [mesh],
  );
  return (
    <div style={{ height: 300 }}>
      <Canvas frameloop="demand" camera={{ position: [3, 2, 4], fov: 42 }}>
        <ambientLight intensity={1.1} />
        <directionalLight intensity={2} position={[2, 3, 4]} />
        <group
          scale={
            dimensions
              ? (dimensions.map((x) => x / Math.max(...dimensions)) as [
                  number,
                  number,
                  number,
                ])
              : 1
          }
        >
          <primitive object={mesh} />
          <mesh>
            <boxGeometry args={[2, 2, 2]} />
            <meshBasicMaterial visible={false} />
            <Edges color="#607c9a" />
          </mesh>
        </group>
        <axesHelper args={[1.2]} />
        <OrbitControls />
      </Canvas>
    </div>
  );
}
