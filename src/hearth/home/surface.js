// The rug is only a few millimetres high, enough to hide the toes of a
// twenty-centimetre thief. Share its actual weave with the support query.
import { createGround } from "../../figure/ground.js";
import { FURNITURE } from "../den.js";

const furniture = Object.values(FURNITURE).map(([l, r, a, b]) => ({ min: [l, 0, a], max: [r, .16, b] }));
const solid = createGround(furniture);
export const MAT = { x: .79, z: 3.995, yaw: -.025, y: .0025 };
const c = Math.cos(MAT.yaw), s = Math.sin(MAT.yaw);
export function weave(x, y) {
  return (Math.sin(x * 112 + .3) * .001 + .0007 * Math.sin(y * 124 + x * 8)) * Math.hypot(x, y) * 1.5;
}

export function matHeight(x, z, print = false) {
  const dx = x - MAT.x, dz = z - MAT.z;
  const a = c * dx - s * dz, b = -(s * dx + c * dz) / .63;
  const d = Math.hypot(a, b);
  if (d > .5) return print ? .00058 : 0;
  // Interpolated cloth can wrinkle on both sides of a whole shoe print.
  return MAT.y + (print ? .0005 + .0027 * d : weave(a, b));
}

export const denFloor = {
  ground: (x, z, y) => solid.ground(x, z, y) === null ? null : matHeight(x, z),
  face: solid.face,
};
