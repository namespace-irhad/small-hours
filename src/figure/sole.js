import { Quaternion, Vector3 } from "three";
import { X, Y, bind, clamp, cos, delta, mix, min, sin, smooth, soleSide } from "./motion.js";

// Relative to the ball. The heel pivot lies in the weight-bearing material,
// below the ankle. Positive pitch raises the toes, negative raises the heel.
export const FOOT = { ankle: 0.0157, heel: 0.0215, high: 0.0078, ball: 0.00296 };
const low = -1.24, high = 0.48, count = 86;
// Under load the toe rolls a few degrees onto the pad. Keeping the
// entire distal segment rigidly horizontal drags the skin over the ball.
const flex = 0.083;
// Bottom of the original bare foot for standalone createPose users.
// [fore/aft position, height, toe weight] in bind millimetres.
const defaults = [[-11.14, 0.56, 1], [-9.06, 0.11, 1], [-8.71, 0.13, 1],
  [-5.61, 0.17, 0.38], [-3.93, 0.07, 0.05], [-2.7, 0.22, 0.2], [-0.85, 0.28, 0],
  [3.32, 0.60, 0], [8.92, 0.49, 0], [10.86, 0.31, 0], [11.58, 0.29, 0],
  [13.11, 0.42, 0], [15.09, 1.17, 0]].map(([z, y, w]) => [z / 1000, y / 1000, w]);

// Fit once to the visible sole. This supports both flexible bare toes and
// footwear using the same bind joints. No skin readback in the frame loop.
function outline(mesh, k) {
  if (!mesh?.isSkinnedMesh) return defaults;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const name = "toes_" + soleSide(k), toe = mesh.skeleton.bones.findIndex(b => b.name === name);
  const cells = new Map(), p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
    if (p.x * k <= 0 || p.y > 0.006) continue;
    let w = 0;
    for (let j = 0; j < 4; j++) if (skinIndex.getComponent(i, j) === toe) w += skinWeight.getComponent(i, j);
    const key = Math.floor(p.z * 6400) * 64 + Math.round(w * 40);
    if (p.y < (cells.get(key)?.[1] ?? Infinity)) cells.set(key, [p.z, p.y, w, p.x]);
  }
  return cells.size > 3 ? cells.values() : defaults;
}

export function sole(k) {
  const s = soleSide(k), pivot = bind["toes_" + s];
  const ankle = delta("toes_" + s, "foot_" + s);
  const depth = new Float64Array(count + 1), along = new Float64Array(count + 1);
  const tip = new Float64Array(count + 1), tipY = new Float64Array(count + 1);
  const soleX = new Float64Array(count + 1), soleZ = new Float64Array(count + 1);
  const turn = new Quaternion(), foot = new Quaternion(), toes = new Quaternion(), pitch = new Quaternion();
  const center = new Vector3(), contact = new Vector3(), at = new Vector3();
  function fit(mesh) {
    const points = Array.from(outline(mesh, k), ([z, y, w, x = pivot.x]) => [z - pivot.z, y - pivot.y, w, x - pivot.x]);
    const velocity = new Float64Array(count + 1);
    for (let i = 0; i <= count; i++) {
      const a = mix(low, high, i / count), c = cos(a), d = sin(a);
      const ratio = a < 0 ? flex : 1, tc = cos(a * ratio), ts = sin(a * ratio);
      let minY = Infinity;
      for (const [z, y, w, x] of points) {
        const v = y * c - z * d;
        const height = mix(v, y * tc - z * ts, w);
        if (height >= minY) continue;
        minY = height;
        soleX[i] = x;
        soleZ[i] = mix(z * c + y * d, z * tc + y * ts, w);
      }
      depth[i] = -minY + 0.000035;
      // Integrate the horizontal velocity of the bearing patch as it
      // rolls from heel to toe, including the blended vertices at
      // the hinge. Share correction with the slower turning toe pad.
      let sum = 0;
      tip[i] = Infinity;
      for (const [z, y, w] of points) {
        const v = y * c - z * d, pad = y * tc - z * ts;
        const gap = mix(v, pad, w) - minY;
        const front = mix(z * c + y * d, z * tc + y * ts, w);
        if (front < tip[i]) {
          tip[i] = front;
          tipY[i] = gap;
        }
        const k = 1 / (1 + (gap / 0.00013) ** 4);
        velocity[i] += k * mix(v, pad * ratio, w);
        sum += k;
      }
      velocity[i] *= (a <= 0 ? 0.56 + 0.144 * smooth(-0.17, 0, a) : 1) / sum;
    }
    const flat = Math.round(-low * count / (high - low)), step = (high - low) / count;
    for (let i = flat + 1; i <= count; i++) along[i] = along[i - 1] - step * (velocity[i] + velocity[i - 1]) / 2;
    for (let i = flat - 1; i >= 0; i--) along[i] = along[i + 1] + step * (velocity[i] + velocity[i + 1]) / 2;
  }
  fit();

  function place(f, angle, free = 0) {
    const a = clamp(angle, low, high);
    const index = (a - low) * count / (high - low), i = min(count - 1, Math.floor(index));
    let h = mix(depth[i], depth[i + 1], index - i);
    let dz = mix(along[i], along[i + 1], index - i);
    if (f.wall) {
      // A horizontal hold on a wall is at the tip, not under the ball.
      // Compensate ankle pitch at that actual vertex in both axes.
      h += f.wall * (0.0038 - mix(tipY[i], tipY[i + 1], index - i));
      dz = mix(dz, -0.00635 - mix(tip[i], tip[i + 1], index - i), f.wall);
    }
    turn.setFromAxisAngle(Y, f.yaw);
    foot.copy(turn).multiply(pitch.setFromAxisAngle(X, a));
    // The toes peel away last. Their angle eases back towards the
    // metatarsals in swing and releases before the next contact.
    const slack = free * smooth(0, 0.007, f.high);
    const toe = a > 0 ? a : a * mix(flex, 0.6, slack);
    toes.copy(turn).multiply(pitch.setFromAxisAngle(X, toe));
    center.set(0, h + f.high, dz).applyQuaternion(turn).add(f.at);
    at.copy(ankle).applyQuaternion(foot).add(center);
    // Prints use the bearing patch of skin at this heel or toe angle.
    const j = index - i < 0.5 ? i : i + 1;
    contact.set(soleX[j], 0, soleZ[j] + dz).applyQuaternion(turn).add(f.at);
    return at;
  }
  return { fit, place, at, foot, toes, center, contact };
}
