// A single loop of woven tape. Two points slide with the gathered neck.
// Thread the back run over the shoulder and the front run across his ribs.
// The hanging and dropped paths already have both ends on the cloth.
import { Vector3 } from "three";
import { AT } from "../figure/rest.js";
import { ease } from "./pattern.js";
import { shuttle } from "./tape.js";

const { max, min, sin, cos, PI } = Math;
const V = () => new Vector3();
const N = 78;
// Flat face, narrow raised selvedge and rolled edges. Half-section mm.
const shape = [[-1.95, 0], [-1.76, .46], [-1.42, .5], [-1.19, .33], [0, .39],
  [1.19, .33], [1.42, .5], [1.76, .46], [1.95, 0], [1.63, -.37], [0, -.42], [-1.63, -.37]];
const M = shape.length;
const handle = N - 8;
function paddedTurn() {
  const along = V().set(.145, -.2, -.97).normalize();
  const down = V().set(.38, -.88, .19);
  down.addScaledVector(along, -down.dot(along)).normalize();
  const across = V().crossVectors(down, along);
  const arc = Array.from({ length: 13 }, (_, i) => {
    const s = (6 - i) * 1.42;
    const f = .319 * s - .025 * s * min(5, max(-5, s));
    return across.clone().multiplyScalar(s).addScaledVector(along, f)
      .addScaledVector(down, s * .068).multiplyScalar(.001);
  });
  return { along, down, arc, at: V(), hold: 0, section: handle, sides: M };
}
const padding = Float32Array.from({ length: M * 2 }, (_, i) => {
  const a = 2 * PI * (i >> 1) / M;
  return 1.72 * (i % 2 ? sin(a) : -cos(a));
});
const dressed = [
  null, [-31.6, 98, 15.7], [-17, 110, 17.2], [-8, 120, 21], [8, 136.5, 18.95],
  [15, 141.55, 15.6], [16.8, 144.28, 10.55], [16, 140.71, 4.76],
  [14, 136.3, .26], [9, 128.6, -4.67], [1, 119, -7.45], [-10, 109, -8.02],
  [-21, 101, -6.3], null,
];
const released = [
  null, [-44, 62, -39], [-44, 31, -44], [-36, 7, -49], [-25, 1.2, -53],
  [-8, 1, -56], [11, 1.25, -55], [31, 1.1, -49], [50, 1.3, -39],
  [58, 3, -16], [60, 12, 12], [55, 34, 35], [42, 57, 37], null,
];

export function sling(part) {
  const strap = part((N + 1) * M, "strap"), index = [];
  const line = Array.from({ length: N + 1 }, V);
  const over = dressed.map(V), ground = Array.from({ length: 8 }, V);
  const a = V(), b = V(), t = V(), q = V(), x = V(), y = V(), z = V(), p = V();
  const chest = V().fromArray(AT.chest);
  const grip = paddedTurn();
  const bend = grip.arc.map(V);
  let wearing = false, pack = null, load = 0, floor = 0;
  for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) {
    const k = i * M + j, l = i * M + (j + 1) % M;
    if (i < N) index.push(k, l, k + M, l, l + M, k + M);
    const selvedge = j === 2 || j === 6, edge = j === 0 || j === 8;
    const twist = .97 + .08 * sin(1.91 * i);
    if (selvedge) strap.c.setXYZ(k, 1.12 * twist, 1.08 * twist, .96 * twist);
    else if (edge) strap.c.setXYZ(k, .46, .33, .25);
    else strap.c.setXYZ(k, .91 * twist, .92 * twist, .95 * twist);
    strap.uv.setXY(k, shuttle(i, 3), .752 + .079 * (shape[j][0] + 2) / 4);
  }
  strap.g.setIndex(index);

  function run(path, length, up, rot) {
    const last = length - 1;
    for (let i = 0; i <= N; i++) {
      const u = i * last / N, k = min(last - 1, Math.floor(u)), f = u - k;
      const A = path[max(0, k - 1)], B = path[k], C = path[k + 1], D = path[min(last, k + 2)];
      // A centripetal tangent prevents a long run from throwing a short
      // one through his shoulder or up off the floor.
      const span = B.distanceTo(C);
      a.subVectors(C, A).multiplyScalar(span / max(.000001, span + A.distanceTo(B)));
      b.subVectors(D, B).multiplyScalar(span / max(.000001, span + C.distanceTo(D)));
      line[i].lerpVectors(B, C, f * f * (3 - 2 * f))
        .addScaledVector(a, f * (1 - f) ** 2).addScaledVector(b, -f * f * (1 - f));
      const slack = (1 - cos(2 * PI * f)) * .0018;
      if (wearing && (k === 0 || k === last - 1)) line[i].y -= slack * (1 - .75 * load);
      line[i].y = max(floor + .0008, line[i].y);
    }
    if (grip.hold) {
      // Fourteen mm of firm purchase with a short return into the knot.
      // Fix both ends to the live tape instead of leaving a loose prop.
      for (let j = 0; j < bend.length; j++) line[handle - 6 + j].lerp(bend[j], grip.hold);
      const a = handle - 6;
      for (let i = 1; i <= 4; i++) {
        p.lerpVectors(line[a - 5], line[a], (5 - i) / 5);
        line[a - i].lerp(p, grip.hold);
      }
      line[N - 1].lerp(p.lerpVectors(line[N - 2], line[N], .5), grip.hold);
    }
    const fitted = rot ? 1 - (pack?.lift ?? 0) : 0;
    for (let i = 0; i <= N; i++) {
      t.subVectors(line[min(N, i + 1)], line[max(0, i - 1)]).normalize();
      if (!i) {
        x.crossVectors(t, up);
        if (x.lengthSq() < .01) x.crossVectors(t, q.set(.31, .9, .2));
      }
      x.addScaledVector(t, -x.dot(t)).normalize();
      const u = i * 52 / N;
      if (fitted && u >= 5 && u <= 48) {
        // Keep the wide section flat on the body through the turn from
        // back to front. Leave the outer ends free to twist on the drawcord.
        const a = PI * max(0, min(1, (u - 17) / 15));
        p.set(0, sin(a), cos(a)).applyQuaternion(rot);
        q.crossVectors(t, p).normalize();
        if (x.dot(q) < 0) q.negate();
        x.lerp(q, fitted * min(1, (u - 4) / 4, (49 - u) / 5)).normalize();
      }
      y.crossVectors(x, t);
      const wrap = grip.hold * (1 - ease(Math.abs(i - handle), 5, 8));
      for (let j = 0; j < M; j++) {
        const [w, h] = shape[j], k = i * M + j;
        p.copy(line[i]).addScaledVector(x, .001 * (w + wrap * (padding[2*j] - w)))
          .addScaledVector(y, .001 * (h + wrap * (padding[2*j+1] - h)));
        strap.p.setXYZ(k, p.x, max(floor + .00013, p.y), p.z);
      }
    }
    strap.p.needsUpdate = true;
    strap.g.computeVertexNormals();
  }

  function lower() {
    if (!pack) return;
    const { c, s, centre, lift } = pack;
    for (let i = 1; i < over.length - 1; i++) {
      const [x, y, z] = released[i];
      p.set(c * x + s * z, y, c * z - s * x).multiplyScalar(.001).add(centre);
      over[i].lerp(p, lift);
    }
  }
  return {
    grip,
    place(points, frame, groundY, weight, on, open, c, s) {
      pack = frame;
      floor = groundY;
      load = weight;
      wearing = !!points[0];
      const last = over.length - 1;
      on(80, 5, .0012, over[0], q);
      on(11, 5, .0012, over[last], q);
      grip.hold = wearing ? (1 - ease(open, .01, .35)) * (1 - ease(frame?.lift ?? 0, .027, .89)) : 0;
      if (grip.hold) {
        const front = .0062 + .011 * min(1, max(0, load));
        grip.at.copy(over[last]).add(p.set(.0107 * c - front * s, .0094, -front * c - .0107 * s));
        for (let i = 0; i < bend.length; i++) {
          const a = grip.arc[i];
          bend[i].set(c * a.x + s * a.z, a.y, c * a.z - s * a.x).add(grip.at);
        }
      }
      for (let i = 0; i < points.length; i++) ground[i].copy(points[i] ?? over[i ? last : 0]);
      if (!wearing) return run(ground, points.length, z.set(0, 1, 0));
      // Fallback for the original standalone hands, without a figure.
      for (let i = 1; i < last; i++) {
        if (i <= 6) over[i].lerpVectors(over[0], ground[0], i / 6);
        else {
          const k = (i - 6) * (points.length - 1) / (last - 6), l = k | 0;
          over[i].lerpVectors(ground[l], ground[l + 1], k - l);
        }
      }
      lower();
      run(over, over.length, z.set(0, 1, 0));
    },
    wear(pose) {
      if (!wearing) return;
      const rot = pose.q.chest;
      for (let i = 1; i < over.length - 1; i++) {
        over[i].fromArray(dressed[i]).multiplyScalar(.001).sub(chest).applyQuaternion(rot).add(pose.at.chest);
      }
      lower();
      run(over, over.length, z.set(0, 0, 1).applyQuaternion(rot), rot);
    },
  };
}
