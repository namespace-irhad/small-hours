// Sample the actual deformed skin on the final matrices. Distances are signed
// to the nearest segment of the rolled hem. Positive is air, negative overlap.
import { Vector3 } from "three";
import { GRIPS, U } from "../../src/character/pattern.js";

const round = n => Math.round(n * 100) / 100;
const distance = (v, a, b, r) => {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
  const u = v.x - a.x, w = v.y - a.y, t = v.z - a.z;
  const k = Math.min(1, Math.max(0, (u * x + w * y + t * z) / (x * x + y * y + z * z || 1)));
  return Math.sqrt((u - k * x) ** 2 + (w - k * y) ** 2 + (t - k * z) ** 2) - r;
};

export function contact(hands) {
  const mesh = hands.object.getObjectByName("arms"), cloth = hands.object.getObjectByName("sack");
  const hem = cloth.parent.getObjectByName("hem"), points = cloth.geometry.attributes.position;
  const roll = hem.geometry.attributes.position;
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const skin = { L: [], R: [] };
  const v = new Vector3();
  for (let i = 0; i < skinIndex.count; i++) {
    let j = 0;
    for (let n = 1; n < 4; n++) if (skinWeight.getComponent(i, n) > skinWeight.getComponent(i, j)) j = n;
    const name = mesh.skeleton.bones[skinIndex.getComponent(i, j)].name;
    const match = /^(hand|m4|m5|f([1-5])[1-3])_([LR])$/.exec(name);
    if (match) skin[match[3]].push({ i, digit: +(match[2] ?? 0) });
  }
  const ring = Array.from({ length: U }, () => new Vector3());
  const radii = new Float64Array(U);
  return function measure(side, stride = 1) {
    const n = GRIPS[side], minima = Array(6).fill(Infinity), near = Array(6).fill(0);
    let deep = 0;
    for (let j = n - 10; j <= n + 10; j++) {
      ring[j].fromBufferAttribute(points, j);
      radii[j] = ring[j].distanceTo(v.fromBufferAttribute(roll, j * (roll.count / (U + 1))));
    }
    const list = skin[side];
    for (let k = 0; k < list.length; k += stride) {
      const { i, digit } = list[k];
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      let d = Infinity;
      for (let j = n - 10; j < n + 10; j++) {
        d = Math.min(d, distance(v, ring[j], ring[j + 1], radii[j]));
      }
      minima[digit] = Math.min(minima[digit], d * 1000);
      if (d < .00045) near[digit]++;
      if (d < -.0005) deep++;
    }
    const hand = hands.hands[side === "L" ? "left" : "right"];
    const palm = hand.palm.clone().applyQuaternion(hands.turns["hand_" + side]).add(hands.bones["hand_" + side]);
    const shoulder = hands.bones["arm1_" + side], elbow = hands.bones["fore1_" + side];
    const wrist = hands.bones["hand_" + side], finger = hand.f.clone().applyQuaternion(hands.turns["hand_" + side]);
    const upper = elbow.clone().sub(shoulder), fore = wrist.clone().sub(elbow);
    return { min: minima.map(round), near, deep, palm: round(1000 * palm.distanceTo(ring[n])),
      wrist: round(fore.angleTo(finger) * 180 / Math.PI),
      elbow: round(upper.angleTo(fore) * 180 / Math.PI) };
  };
}
