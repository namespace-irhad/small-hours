// The tails of his shirt: one bone at the hip joint for front and back of each leg. No simulation,
// nothing is remembered from one picture to the next, so nothing can swing up, jump or depend on the
// frame rate. A tail hangs, until the thigh comes; then it lies on the thigh and goes with it.
import { Quaternion, Vector3 } from "three";
import { atan2, hypot, smooth, sqrt } from "./maths.js";
export function makeTails(thighs /* where the thighs point at rest */) {
  const d = new Vector3(), axis = new Vector3(), back = new Quaternion(), rest = thighs.map((t) => lean(t, {})), now = {};
  // How far a leg leans from straight down, to the side (x) and to the front (y), in radians.
  function lean(v, o) { const h = hypot(v.x, v.z), a = h ? atan2(h, -v.y) / h : 0; o.x = v.x * a; o.y = -v.z * a; return o; }
  // The larger of a and nothing, without a corner.
  const over = (a) => (a + sqrt(a * a + 0.0049)) / 2;
  // k: which leg, thigh: its direction in the world, yaw: the turn of the hips on the floor.
  return (k, front, thigh, yaw, to) => { lean(d.copy(thigh).applyQuaternion(back.copy(yaw).invert()), now); const y = now.y - rest[k].y, x = (now.x - rest[k].x) * (front ? 1 : smooth(1.1, 0.3, y)), f = front ? over(y) : -over(-y), a = hypot(x, f);
    return to.copy(yaw).multiply(back.setFromAxisAngle(axis.set(f, 0, x).multiplyScalar(1 / (a || 1)), a)); };
}
