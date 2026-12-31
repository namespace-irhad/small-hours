// The grip is specified in millimetres on the inside of the palm, before
// either hand is turned. Keep the hand solver, rest hierarchy and cut intact.
import { Vector3 } from "three";
import { GRIPS, U, ease } from "./pattern.js";

const { abs, max, min, sin, PI } = Math;
const ALONG = 4.177, DOWN = .651, PITCH = 2.25, ROLL = 1.72;
const FOLD = [.85, .86, .86, .86, .86];

// The doubled fabric runs along the flexion crease, between the fingertips
// and the opposing thumb. Compute the small eased patch once in palm space.
// Its centre is on the cut. Transform it to the moving edge, never the eye.
function contact(k, side) {
  const f = new Vector3(-k * .685, -.36, -.63).normalize();
  const d = new Vector3(k * .28, -.93, .22);
  d.addScaledVector(f, -d.dot(f)).normalize();
  const across = new Vector3().crossVectors(f, d).multiplyScalar(k);
  const patch = [], v = new Vector3();
  for (let i = -9; i <= 9; i++) {
    const s = i * PITCH, clamp = min(5, max(-5, s));
    const forward = .319 * s - .025 * s * clamp;
    const blend = 1 - ease(abs(i), 3, 10);
    for (let row = 0; row < 11; row++) {
      const drop = row * 2.38;
      v.copy(across).multiplyScalar(s)
        .addScaledVector(f, forward + drop * (.017 * clamp - .085))
        .addScaledVector(d, .068 * s + drop)
        .multiplyScalar(.001);
      patch.push({ offset: 3 * (row * U + i * k), point: v.clone(), weight: blend * (1 - ease(row, 4, 11)) });
    }
  }
  return { f, d, patch, index: GRIPS[side] };
}
const patches = { L: contact(-1, "L"), R: contact(1, "R") };

export function pinch(at, frame, side, radii) {
  const { patch, index } = patches[side], { c, s } = frame;
  const grip = side === "R" ? frame.right : frame.left;
  if (grip <= 0) return;
  const n = 3 * index, x = at[n], y = at[n + 1], z = at[n + 2];
  for (const { offset, point, weight } of patch) {
    const m = n + offset, w = weight * grip;
    at[m] += w * (x + c * point.x + s * point.z - at[m]);
    at[m + 1] += w * (y + point.y - at[m + 1]);
    at[m + 2] += w * (z + c * point.z - s * point.x - at[m + 2]);
  }
  for (let i = index - 6; i <= index + 6; i++) {
    radii[i] += grip * (1 - ease(abs(i - index), 3, 7)) * (.001 * ROLL - radii[i]);
  }
}

export function graspRim(pack, bag, hand, { pose, V, toBody, fingers, between, rest }) {
  const { k, s } = hand, { f, d, index } = patches[s];
  const at = bag.binding(index, k < 0 ? pack.left : pack.right);
  // Make room for the folded cloth. The thumb tip rests on the wall about
  // 10 mm below the edge and the four crooked fingers hold the other side.
  const clasp = { thumb: .68, curl: fingers.hem.curl.map((finger, i) =>
    finger.map((a, j) => j === 3 ? (i ? a : .60) : a * FOLD[i])) };
  const bearing = pose(V(), f.clone(), d.clone(), hand, clasp);
  const palm = hand.palm.clone().addScaledVector(hand.f, .001 * ALONG).addScaledVector(hand.down, .001 * DOWN);
  bearing.p.copy(toBody(at.clone())).sub(palm.applyQuaternion(bearing.q));
  const touch = k < 0 ? ease(pack.open, 0, .27) : ease(pack.open, .055, .405);
  if (touch === 1) return bearing;
  const transit = between(rest(hand), bearing, touch, ease(touch, .61, 1));
  transit.p.y += .012 * sin(PI * touch);
  return transit;
}
