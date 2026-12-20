import { Curve, Vector3 } from "three";
import type { Shape } from "./model";
export class WindingCurve extends Curve<Vector3> {
  constructor(
    readonly g: Shape,
    readonly helical: boolean,
  ) {
    super();
  }
  getPoint(u: number, target = new Vector3()) {
    const t = (u * this.g.arc * Math.PI) / 180;
    const r =
      this.g.major +
      (this.helical ? this.g.minor * Math.cos(t * this.g.turns) : 0);
    return target.set(
      r * Math.cos(t),
      this.helical ? this.g.minor * Math.sin(t * this.g.turns) : 0,
      r * Math.sin(t),
    );
  }
  getPointAt(u: number, target?: Vector3) {
    return this.getPoint(u, target);
  }
  getTangentAt(u: number, target?: Vector3) {
    return this.getTangent(u, target);
  }
}
