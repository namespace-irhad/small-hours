// Lean from the spine on the way through a doorway. The eyes and jaw keep
// their world orientation. There is no change to the path or the feet.
import { Quaternion, Vector3 } from "three";
import { heavy, max, smooth } from "./maths.js";

// Head-relative centres in metres, fitted to the cranium, face and chin.
// Wisps of hair can bend past these volumes.
const shape = [
  [0.073, -0.026, 0.138], [0.143, -0.032, 0.086],
  [-0.038, -0.097, 0.094], [0.046, -0.114, 0.066], [-0.088, -0.053, 0.093],
];

export function headClearance(room) {
  const point = new Vector3(), past = new Vector3(), velocity = new Vector3();
  const shift = new Vector3(), axis = new Vector3(), rotation = new Quaternion();
  const sway = heavy(), tilt = heavy();
  const current = new Vector3(), arm = new Vector3(), delta = new Vector3();
  const right = new Quaternion();
  function clear(b, head, radius) {
    shift.setScalar(0);
    for (const [y, z, r] of shape) {
      point.set(0, y, z).applyQuaternion(head).add(b).add(shift);
      const x = point.x, at = point.z;
      room.slide(point, r + radius, point.y, point.y);
      shift.x += point.x - x;
      shift.z += point.z - at;
    }
  }
  let first = true;
  function reset() {
    sway.v = sway.x = tilt.v = tilt.x = 0;
    first = true;
  }

  function turn(dt, b, head) {
    if (dt > 0 && !first) velocity.subVectors(b.head, past).multiplyScalar(1 / dt).clampLength(0, 0.83);
    else velocity.setScalar(0);
    past.copy(b.head);
    first = false;
    shift.setScalar(0);
    const upright = room.nearby.length && b.head.y > b.spine1.y;
    if (upright) clear(current.copy(b.head).addScaledVector(velocity, 0.095), head, 0.023);
    const h = b.head.y - b.spine1.y;
    shift.multiplyScalar(smooth(0.08, 0.37, h) / max(0.34, h)).clampLength(0, 0.34);
    axis.set(tilt.go(shift.z, 0.096, dt), 0, -sway.go(shift.x, 0.096, dt));
    const angle = axis.length();
    if (angle < 1e-6) rotation.identity();
    else rotation.setFromAxisAngle(axis.multiplyScalar(1 / angle), angle);
    if (upright) {
      // At an exposed door corner the predicted head can already have
      // passed the jamb. Keep the current head on this side as well.
      arm.subVectors(b.head, b.spine1).applyQuaternion(rotation);
      clear(current.copy(arm).add(b.spine1), head, 0.011);
      if (shift.lengthSq() > 1e-11) {
        delta.copy(arm).add(shift);
        return rotation.premultiply(right.setFromUnitVectors(arm.normalize(), delta.normalize()));
      }
    }
    return angle < 1e-6 ? null : rotation;
  }
  return { reset, turn };
}
