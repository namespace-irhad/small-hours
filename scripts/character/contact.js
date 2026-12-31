// Sample the actual deformed skin on the final matrices. Distances are signed
// to the nearest segment of the rolled hem. Positive is air, negative overlap.
import { section } from "./section.js";
import { Matrix4, Triangle, Vector3 } from "three";
import { GRIPS, U, cutAt } from "../../src/character/pattern.js";

const round = n => Math.round(n * 100) / 100;
const distance = (v, a, b, r) => {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
  const u = v.x - a.x, w = v.y - a.y, t = v.z - a.z;
  const k = Math.min(1, Math.max(0, (u * x + w * y + t * z) / (x * x + y * y + z * z || 1)));
  return Math.sqrt((u - k * x) ** 2 + (w - k * y) ** 2 + (t - k * z) ** 2) - r;
};

export function contact(hands) {
  const mesh = hands.object.getObjectByName("arms"), cloth = hands.object.getObjectByName("sack");
  const points = section(cloth, "sack"), roll = section(cloth, "hem");
  const strap = section(cloth, "strap");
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
  function measure(side, stride = 1, tape = false) {
    const n = tape ? hands.tapeGrip.section : GRIPS[side], span = tape ? 6 : 10;
    const minima = Array(6).fill(Infinity), near = Array(6).fill(0);
    let deep = 0;
    for (let j = n - span; j <= n + span; j++) {
      if (tape) {
        const m = hands.tapeGrip.sides;
        ring[j].setScalar(0);
        for (let k = 0; k < m; k++) ring[j].add(v.fromBufferAttribute(strap, j * m + k));
        ring[j].divideScalar(m);
        radii[j] = ring[j].distanceTo(v.fromBufferAttribute(strap, j * m));
      } else {
        ring[j].fromBufferAttribute(points, j);
        radii[j] = ring[j].distanceTo(v.fromBufferAttribute(roll, j * (roll.count / (U + 1))));
      }
    }
    const list = skin[side];
    for (let k = 0; k < list.length; k += stride) {
      const { i, digit } = list[k];
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      let d = Infinity;
      for (let j = n - span; j < n + span; j++) {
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
    const down = hand.down.clone().applyQuaternion(hands.turns["hand_" + side]);
    const across = new Vector3().crossVectors(finger, down);
    const component = axis => round(Math.atan2(fore.dot(axis), fore.dot(finger)) * 180 / Math.PI);
    return { min: minima.map(round), near, deep, palm: round(1000 * palm.distanceTo(ring[n])),
      wrist: round(fore.angleTo(finger) * 180 / Math.PI),
      flexion: component(down), sideways: component(across),
      elbow: round(upper.angleTo(fore) * 180 / Math.PI) };
  }

  // The opposing thumb holds the panel below the binding. For a closed
  // hand, test the actual panel triangles under the tip, not a plane put
  // through the edge. Only count penetration within the contact patch.
  // The curved free edge above it is covered by the segment check.
  const patches = [];
  const closest = new Vector3(), normal = new Vector3(), bary = new Vector3();
  measure.wall = function wall(side, stride = 1) {
    const n = GRIPS[side];
    let count = 0;
    function face(a, b, c, border) {
      const f = patches[count++] ??= { tri: new Triangle(), mid: new Vector3(), r: 0 };
      const t = f.tri;
      t.a.fromBufferAttribute(points, a);
      t.b.fromBufferAttribute(points, b);
      t.c.fromBufferAttribute(points, c);
      t.getMidpoint(f.mid);
      f.r = Math.max(t.a.distanceTo(f.mid), t.b.distanceTo(f.mid), t.c.distanceTo(f.mid));
      f.border = border;
    }
    for (let row = 0; row < 10; row++) {
      for (let i = n - 8; i < n + 8; i++) {
        if (cutAt(i, row)) continue;
        const a = row * (U + 1) + i, c = a + U + 1;
        const border = row === 0 || row === 9 || i === n - 8 || i === n + 7;
        face(a, a + 1, c + 1, border);
        face(a, c + 1, c, border);
      }
    }
    const gap = Array(5).fill(Infinity), through = Array(5).fill(0);
    const near = Array(5).fill(0), list = skin[side];
    for (let k = 0; k < list.length; k += stride) {
      const { i, digit } = list[k];
      if (!digit) continue;
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      let best = Infinity, signed = Infinity;
      for (let j = 0; j < count; j++) {
        const f = patches[j], t = f.tri;
        if (v.distanceToSquared(f.mid) > (best + f.r) ** 2) continue;
        t.closestPointToPoint(v, closest);
        const d = closest.distanceTo(v);
        if (d >= best) continue;
        best = d;
        signed = Infinity;
        if (f.border) {
          t.getBarycoord(closest, bary);
          if (Math.min(bary.x, bary.y, bary.z) < 1e-6) continue;
        }
        const sign = closest.sub(v).dot(t.getNormal(normal)) * (digit === 1 ? -1 : 1);
        signed = (sign < 0 ? -1 : 1) * d * 1000;
      }
      const p = digit - 1;
      gap[p] = Math.min(gap[p], best * 1000);
      if (best < .00045) near[p]++;
      if (signed < 0) through[p] = Math.max(through[p], -signed);
    }
    return { gap: gap.map(round), penetration: through.map(round), near };
  };
  // Probe the actual skinned arms and the same signed mesh query that
  // seats a finger in the game. The distance is scaled back to world mm.
  const local = new Matrix4();
  measure.piece = function piece(side, o, shape, stride = 1) {
    o.updateMatrixWorld(true);
    local.copy(o.matrixWorld).invert().multiply(mesh.matrixWorld);
    const list = skin[side], gap = Array(6).fill(Infinity);
    let deep = 0, total = 0;
    for (let k = 0; k < list.length; k += stride) {
      const { i, digit } = list[k];
      mesh.getVertexPosition(i, v).applyMatrix4(local);
      const d = shape.exact(v) * o.scale.x * 1000;
      gap[digit] = Math.min(gap[digit], d);
      if (d < -.5) deep++;
      total++;
    }
    return { gap: gap.map(round), deep, total };
  };

  // Project actual skinned vertices after both camera corrections. A
  // fingertip is in frame when the largest absolute coordinate is <= 1.
  measure.frame = function frame(side, camera, stride = 1) {
    local.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    const list = skin[side];
    let maxX = 0, maxY = 0, minY = 1;
    for (let k = 0; k < list.length; k += stride) {
      const { i, digit } = list[k];
      if (!digit) continue;
      mesh.getVertexPosition(i, v).applyMatrix4(local);
      maxX = Math.max(maxX, Math.abs(v.x));
      maxY = Math.max(maxY, v.y);
      minY = Math.min(minY, v.y);
    }
    return { maxX: round(maxX), maxY: round(maxY), minY: round(minY) };
  };
  // Every section of the actual roll against the outgoing food. Test
  // several points around each ring wherever the piece can be near it.
  measure.binding = function binding(o, shape) {
    o.updateMatrixWorld(true);
    local.copy(o.matrixWorld).invert();
    const m = roll.count / (U + 1);
    let clearance = Infinity, at = null;
    for (let i = 0; i < U; i++) {
      v.fromBufferAttribute(points, i).applyMatrix4(local);
      if (shape.away(v) * o.scale.x > .007) continue;
      for (let j = 0; j < m; j++) {
        v.fromBufferAttribute(roll, i * m + j).applyMatrix4(local);
        const d = shape.exact(v) * o.scale.x * 1000;
        if (d < clearance) { clearance = d; at = i; }
      }
    }
    return { mm: round(clearance), at };
  };

  // Both rolled cuffs, including the return on the inside, against the
  // whole front binding. This tests skinning as well as the pattern.
  const sleeve = hands.object.getObjectByName("sleeves"), uv = sleeve.geometry.attributes.uv;
  const cuff = { L: [], R: [] };
  for (let i = 0; i < uv.count; i++) {
    if (uv.getY(i) < .26) cuff[uv.getX(i) < .5 ? "L" : "R"].push(i);
  }
  measure.cuff = function rolled(side, stride = 1) {
    const list = cuff[side];
    let gap = Infinity, at = null;
    for (let j = 19; j <= 74; j++) {
      ring[j].fromBufferAttribute(points, j);
      radii[j] = ring[j].distanceTo(v.fromBufferAttribute(roll, j * (roll.count / (U + 1))));
    }
    for (let k = 0; k < list.length; k += stride) {
      sleeve.getVertexPosition(list[k], v).applyMatrix4(sleeve.matrixWorld);
      for (let j = 19; j < 74; j++) {
        const d = distance(v, ring[j], ring[j + 1], radii[j]);
        if (d < gap) { gap = d; at = j; }
      }
    }
    return { mm: round(gap * 1000), at };
  };
  return measure;
}
