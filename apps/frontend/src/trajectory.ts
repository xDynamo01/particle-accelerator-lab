import type { Vec } from "./model";
export const trajectoryPoints = (samples: number[][]): Vec[] =>
  samples.map((row) => [row[1], row[2], row[3]]);
