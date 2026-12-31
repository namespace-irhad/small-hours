// How a hand holds a thing. The thing is its real surface (shape.js), the hand the
// points of its own skin. The palm is laid on, then for every finger the bends are
// looked for that bring its pad onto the surface and leave the finger at ease; the
// thumb looks for the place across from them. The wrist is tried a little this way
// and that, and what holds best is kept.
import { Quaternion, Vector3 } from "three";
export { shapeOf } from "./shape.js";
const { min, max, abs } = Math;
// How deep the pad of a finger is pressed flat. Metres.
export const PRESS = 0.00022;
const MOST = [[0.75, 0.9, 1.1], [1.45, 1.65, 0.95], [1.45, 1.65, 0.95], [1.45, 1.65, 0.95], [1.45, 1.65, 0.95]];

const v = new Vector3(), w = new Vector3(), qa = new Quaternion(), qb = new Quaternion();
const about = (axis, a, out) => out.setFromAxisAngle(axis, a);
const few = (l, n) => { const s = l.length / n; return s <= 1 ? l : Array.from({ length: n }, (_, i) => l[Math.floor(i * s)]); };

// hand: from hands.js. shape, frame: the thing and where it is. floorY: what lies
// under it. at: a point on the way in, out: the way the palm comes from, fingers:
// where they should point. Everything in the space of frame's parent. size: how
// large the thing is by then. ease: bends the four fingers would like best.
// It takes some milliseconds: slowly() does it in small steps, grip() at once.
export function grip(...all) { const it = slowly(...all); for (;;) { const r = it.next(); if (r.done) return r.value; } }
export function* slowly(hand, shape, frame, floorY, at, out, fingers, { thumb = 0.5, spread = 0.05, flat = 0, size = 1, ease = [0.45, 0.6], palm = 0.0004, across = 0.9, tries = true } = {}) {
  const inv = frame.clone().invert(), turn = new Quaternion().setFromRotationMatrix(frame), own = turn.clone().invert(), n = new Vector3(), q = new Vector3();
  const away = (p) => shape.away(q.copy(p).applyMatrix4(inv).divideScalar(size)) * size;
  // In from outside until the surface is there.
  const spot = at.clone().addScaledVector(out, 0.12);
  let met = false;
  for (let i = 0; i < 120 && !met; i++) { const d = away(spot); if (d < 0.0002) { met = true; break; } if (w.subVectors(spot, at).dot(out) < 0) break; spot.addScaledVector(out, -max(0.0003, d * 0.8)); }
  if (!met) { // past it: from there straight at its middle
    const c = shape.mid.clone().multiplyScalar(size).applyMatrix4(frame);
    out = at.clone().addScaledVector(out, 0.05).sub(c).normalize(); spot.copy(c).addScaledVector(out, 0.15);
    let there = false; for (let i = 0; i < 160 && !there; i++) { const d = away(spot); there = d < 0.0002; if (there || w.subVectors(spot, c).dot(out) < 0) break; spot.addScaledVector(out, -max(0.0003, d * 0.8)); }
    // The middle of a spoon is in the air above its stem: then the nearest place on it. (Gone past, he once reached 10^35 cm far.)
    if (!there) { const d = shape.away(q.copy(c).applyMatrix4(inv).divideScalar(size), n) * size; spot.copy(c).addScaledVector(n.applyQuaternion(turn), -d); }
  }
  shape.away(q.copy(spot).applyMatrix4(inv).divideScalar(size), n); n.applyQuaternion(turn);
  const down = n.clone().multiplyScalar(-0.65 * (1 - flat)).addScaledVector(out, -0.35 - 0.65 * flat).normalize(), f = fingers.clone().addScaledVector(down, -fingers.dot(down)).normalize(), start = hand.aim(f, down, new Quaternion());

  // ---- one finger, for a wrist that is given
  const bone = [0, 1, 2].map(() => ({ p: new Vector3(), q: new Quaternion() }));
  function put(k, rot, wrist, c0, c1, c2, sp, th) {
    const o = hand.bones[k], ax = hand.curls[k];
    bone[0].q.copy(rot); if (th) bone[0].q.multiply(about(hand.across, th, qa)); const s = sp + hand.splay[k]; if (s) bone[0].q.multiply(about(hand.down, -hand.k * s, qa)); bone[0].q.multiply(about(ax, c0, qa));
    bone[0].p.copy(o[0]).applyQuaternion(rot).add(wrist);
    bone[1].q.copy(bone[0].q).multiply(about(ax, c1, qa)); bone[1].p.copy(o[1]).sub(o[0]).applyQuaternion(bone[0].q).add(bone[0].p);
    bone[2].q.copy(bone[1].q).multiply(about(ax, c2, qa)); bone[2].p.copy(o[2]).sub(o[1]).applyQuaternion(bone[1].q).add(bone[1].p);
  }
  const least = (pts, b) => { let m = 9; for (const x of pts) { v.copy(x).applyQuaternion(b.q).add(b.p); const d = min(away(v), v.y - floorY + 0.0001); if (d < m) m = d; } return m; };
  const middleOf = (pts, b, to) => { to.set(0, 0, 0); for (const x of pts) to.add(v.copy(x).applyQuaternion(b.q).add(b.p)); return to.divideScalar(pts.length); };
  // c1 closes until something touches; the last joint goes with it.
  function close(k, rot, wrist, c0, sp, th, skin, dip) {
    const top = MOST[k][1], first = k ? 0.02 : -0.15, need = (c1) => { put(k, rot, wrist, c0, c1, c1 > 0 ? c1 * dip : c1 * 0.5, sp, th); return min(least(skin[2], bone[2]), least(skin[1], bone[1])) + PRESS; };
    let a = first, ga = need(a), b = a; if (ga < 0) return { c1: a, over: ga, open: true };
    for (;;) { b = a + min(0.2, max(0.05, ga * 22)); if (b >= top) return { c1: top, over: 0, free: need(top) }; const g = need(b); if (g < 0) break; (a = b), (ga = g); }
    for (let i = 0; i < 7; i++) { const c = (a + b) / 2; if (need(c) < 0) b = c; else a = c; }
    need(a); return { c1: a, over: 0 };
  }
  const pads = (k, skin) => ({ pad: least(skin[3], bone[2]), one: least(skin[0], bone[0]) });
  const nn = new Vector3(), where = new Vector3();
  function finger(k, rot, wrist, skin, like, step) {
    let bestOf = null;
    const c0s = []; for (let c = -0.3; c <= 1.35; c += step) c0s.push(c);
    const test = (c0, dip) => {
      const sp = -(k - 2.4) * spread, r = close(k, rot, wrist, c0, sp, 0, skin, dip), m = pads(k, skin), pad = m.pad + PRESS, c2 = r.c1 > 0 ? r.c1 * dip : r.c1 * 0.5;
      let bad = (max(0, abs(pad) - 0.00005) * 9000) ** 2 * (pad < 0 ? 4 : 0.35) + (r.over < 0 ? 20 + (r.over * 9000) ** 2 : 0) + (max(0, -m.one - 0.0003) * 9000) ** 2 * 6;
      bad = min(bad, 400) + 2.2 * (c0 - like[0]) ** 2 + 1.6 * (r.c1 - like[1]) ** 2 + (dip - 0.55) ** 2 * 0.6 + min(4, max(0, m.one) * 260);
      if (!bestOf || bad < bestOf.bad) bestOf = { bad, c: [c0, r.c1, c2, sp], pad: m.pad, dip };
    };
    for (const c0 of c0s) test(c0, 0.55);
    if (step < 0.2) { for (const s of [0.07, 0.035]) { const { c, dip } = bestOf; test(c[0] - s, dip); test(c[0] + s, dip); } for (const d of [0.15, 0.35, 0.8]) test(bestOf.c[0], d); for (const s of [0.04, 0.02]) { const { c, dip } = bestOf; test(c[0] - s, dip); test(c[0] + s, dip); } }
    return bestOf;
  }
  function* opposite(rot, wrist, skin, against, step) {
    let bestOf = null;
    const test = (th, c0, dip) => {
      const r = close(0, rot, wrist, c0, 0, th, skin, dip), m = pads(0, skin), pad = m.pad + PRESS;
      middleOf(skin[3], bone[2], where); shape.away(q.copy(where).applyMatrix4(inv).divideScalar(size), nn); nn.applyQuaternion(turn);
      let bad = (max(0, abs(pad) - 0.00005) * 9000) ** 2 * (pad < 0 ? 4 : 0.35) + (r.over < 0 ? 20 + (r.over * 9000) ** 2 : 0) + (max(0, -m.one - 0.0003) * 9000) ** 2 * 6;
      bad = min(bad, 400) + 1.4 * (th - thumb) ** 2 + 1.2 * (c0 - 0.1) ** 2 + 1.2 * (r.c1 - 0.3) ** 2 + across * nn.dot(against);
      if (!bestOf || bad < bestOf.bad) bestOf = { bad, c: [c0, r.c1, r.c1 > 0 ? r.c1 * dip : r.c1 * 0.5, 0], th, pad: m.pad, dip };
    };
    for (let th = -0.5; th <= 1.05; th += step * 1.2) { yield; for (let c0 = -0.35; c0 <= 0.7; c0 += step) test(th, c0, 0.8); }
    if (step < 0.2) for (const s of [0.08, 0.04, 0.02]) { let b = bestOf; test(b.th - s, b.c[0], b.dip); test(b.th + s, b.c[0], b.dip); b = bestOf; test(b.th, b.c[0] - s, b.dip); test(b.th, b.c[0] + s, b.dip); b = bestOf; test(b.th, b.c[0], max(0.2, b.dip - 5 * s)); test(b.th, b.c[0], b.dip + 3 * s); }
    return bestOf;
  }

  // ---- the whole hand
  const rough = hand.skin.finger.map((l) => [...l.map((x) => few(x, 9)), few(hand.skin.pad[hand.skin.finger.indexOf(l)], 8)]), fine = hand.skin.finger.map((l, k) => [...l, hand.skin.pad[k]]), palmFew = few(hand.skin.palm, 34);
  function seat(pitch, roll, yaw, gap, pts) {
    const rot = start.clone().multiply(about(hand.down, yaw, qa)).multiply(about(hand.across, pitch, qa)).multiply(about(hand.f, roll, qa)), wrist = spot.clone().sub(w.copy(hand.palm).applyQuaternion(rot)), b = { p: wrist, q: rot }, way = hand.down.clone().applyQuaternion(rot);
    for (let i = 0; i < 9; i++) { let low = 9; for (const x of pts) { v.copy(x).applyQuaternion(rot).add(wrist); low = min(low, away(v)); } if (abs(low - gap) < 0.00008) break; wrist.addScaledVector(way, max(-0.004, min(0.004, low - gap)) * 0.85); }
    let low = 9; for (const x of pts) low = min(low, v.copy(x).applyQuaternion(rot).add(wrist).y - floorY); if (low < 0.0004) wrist.y += 0.0004 - low; // never in the table
    return { rot, wrist };
  }
  function* whole(s, skins, step) {
    const got = []; let bad = 0, like = ease; nn.set(0, 0, 0); const sum = new Vector3();
    for (const k of [2, 1, 3, 4]) { yield; const r = finger(k, s.rot, s.wrist, skins[k], like, step); got[k] = r; bad += min(r.bad, 12); if (k === 2) like = [0.35 * ease[0] + 0.65 * r.c[0], 0.35 * ease[1] + 0.65 * r.c[1]]; middleOf(skins[k][3], bone[2], where); shape.away(q.copy(where).applyMatrix4(inv).divideScalar(size), nn); sum.add(nn.applyQuaternion(turn)); }
    yield;
    got[0] = yield* opposite(s.rot, s.wrist, skins[0], sum.normalize(), step); bad += min(12, got[0].bad) * 1.5;
    return { ...s, got, bad };
  }
  let now = [0, 0, 0, palm], best = yield* whole(seat(...now, palmFew), rough, 0.27);
  if (tries) for (const by of [[0.22, 0.2, 0.2, 0.0016], [0.1, 0.1, 0.1, 0.0008]]) for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const next = now.slice(); next[k] += s * by[k]; if (next[3] < -0.0003) continue;
    const r = yield* whole(seat(...next, palmFew), rough, 0.27), much = 5 * (next[0] ** 2 + next[1] ** 2 + next[2] ** 2) + max(0, next[3]) * 300; r.bad += much;
    if (r.bad < best.bad - 0.05) (best = r), (now = next);
  }
  best = yield* whole(seat(...now, hand.skin.palm), fine, 0.11);
  // Kept in the thing's own space, the touched point apart from the hand's thickness.
  const { rot, wrist, got } = best;
  return { spot: spot.clone().applyMatrix4(inv).divideScalar(size), arm: wrist.clone().sub(spot).applyQuaternion(own), rot: own.clone().multiply(rot), out: out.clone().applyQuaternion(own), curl: got.map((g) => g.c), thumb: got[0].th, bad: got.map((g) => +g.bad.toFixed(2)), pads: got.map((g) => +(g.pad * 1000).toFixed(2)), wrist: now };
}
