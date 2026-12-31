// Offline fitting jig for small hard objects. Distances in mm except at
// the boundary with the original game hand and shape, both in metres.
// The first two pads have to meet the actual solid, never a surrogate
// floor. The palm, middle, ring and little finger must stay out of it.
import { Quaternion, Vector3 } from "three";
import { REST } from "../../src/hands/rest.js";

const { max, min, abs, acos, sqrt, exp } = Math;
const V = (...p) => new Vector3(...p);
const Q = () => new Quaternion();
const sq = x => x * x;
const plus = x => sq(max(0, x));
const origin = V();
const mean = list => list.reduce((p, v) => p.add(v), V()).divideScalar(list.length);
const clamp = (v, a, b) => max(a, min(b, v));
const limits = [
  [-.15, .82], [.14, .71], [-.81, .81],
  [-.25, 1.07], [-.29, .66], [-.13, .88], [-.04, .95],
  [-.15, 1.2], [.23, 1.49], [.13, .84], [-.25, .18],
  [-6, 6], [-1.64, 6], [-5, 16],
];
const increments = [.19, .11, .22, .25, .15, .17, .2, .21, .26, .21, .084, 2.3, 1.1, 2.2];

// Use the same flexion axes, contact skin and FK as the arms in the game.
export function precision(hand, shape, q, scale, shell) {
  const { skin, f: forward } = hand;
  const centre = skin.pad.map(mean);
  const inner = hand.curls.map((axis, i) =>
    V().crossVectors(axis, V(...REST[hand.s].curl[i + 1].dir)).normalize());
  const inverse = q.clone().invert(), v = V(), w = V(), local = V();
  const normal = [V(), V()], pad = [V(), V()], target = V();
  const low = -1.4 - shape.size.y * scale * 500;
  const wrist = V(), turn = Q(), roll = Q(), f = V(), down = V();
  const point = V(), contact = V(), thumbSide = V(), indexSide = V();
  const reach = hand.l1 + hand.l2, shoulder = V(.0235, -.0387, .0096);
  const side = V(), pole = V();
  const toEdge = clamp((.094 - max(shape.size.x, shape.size.z)) / .014, 0, 1);
  const stations = [[-.0845, -.051 + .007 * toEdge], [-.077, -.052 + .005 * toEdge]];
  const end = scale * min(shape.size.x, shape.size.z) * 500;
  const signs = (bone, at) => v.copy(at).applyQuaternion(bone.q).add(bone.p).add(wrist);
  const toShape = p => local.copy(p).applyQuaternion(inverse).divideScalar(scale).add(shape.mid);
  let fine = false;
  function gap(points, bone, delta = 1, best) {
    let d = Infinity, drop = Infinity;
    for (let i = 0; i < points.length; i += delta) {
      signs(bone, points[i]);
      const it = scale * 1000 * shape.away(toShape(v));
      drop = min(drop, v.y * 1000);
      if (it < d) {
        d = it;
        if (best) best.copy(local);
      }
    }
    return { d, drop };
  }
  function digit(i, bones, stride, padPoint) {
    const surface = gap(skin.pad[i], bones[2], 1, padPoint);
    let e = surface.d, y = surface.drop;
    for (let j = 0; j < 3; j++) {
      const { d, drop } = gap(shell[i][j], bones[j], stride);
      y = min(y, drop);
      e = min(e, d);
    }
    return { tip: surface.d, d: e, y };
  }

  // A target relative to the centre of the object. Anchor between the
  // two distal pads so changing opposition will not throw off the wrist.
  function evaluate(a, submit = false) {
    f.set(-a[1], -a[0], -1).normalize();
    down.set(-.31, -.94, .48);
    hand.aim(f, down, turn).multiply(roll.setFromAxisAngle(forward, a[2]));
    const thumb = a[3];
    const curl = [[a[4], a[5], a[6], 0], [a[7], a[8], a[9], a[10]]];
    const bends = curl.map((c, i) => hand.finger(i, turn, origin, c, c[3], i ? 0 : thumb));
    for (let i = 0; i < 2; i++) {
      const b = bends[i][2];
      pad[i].copy(centre[i]).applyQuaternion(b.q).add(b.p);
    }
    target.set(a[11], a[12], a[13]).multiplyScalar(.001);
    wrist.lerpVectors(pad[0], pad[1], .5).negate().add(target);
    const stride = fine ? 1 : 9;
    let cost = 0;
    const pads = [];
    for (let i = 0; i < 2; i++) {
      const { tip, d, y } = digit(i, bends[i], stride, point);
      pads.push(tip);
      // Aim for 0.14 mm compression, allowing for the final lift off the
      // surface. Only the competing pieces of skin get a high penalty.
      cost += 18 * sq(tip + .145) + 42 * plus(-.24 - d) + 1.7 * plus(low - y);
      shape.away(point, normal[i]);
      normal[i].applyQuaternion(q);
      const face = (i ? indexSide : thumbSide).copy(inner[i]).applyQuaternion(bends[i][2].q);
      cost += 1.92 * plus(.33 + face.dot(normal[i]));
    }
    const g = contact.subVectors(pad[1], pad[0]), between = g.length() * 1000;
    g.normalize();
    cost += 6 * plus(normal[0].dot(normal[1]) + .21);
    cost += 7 * plus(.4 - thumbSide.dot(g)) + 7 * plus(.4 + indexSide.dot(g));
    cost += 21 * plus(.53 - between);
    // Do not close one tip through the other. Approximate the interior
    // one mm behind each pad for the broader ring of skin behind it.
    const iCore = w.copy(pad[1]).addScaledVector(indexSide, -.00116);
    const tCore = v.copy(pad[0]).addScaledVector(thumbSide, -.00133);
    cost += 28 * plus(2.49 - 1000 * iCore.distanceTo(tCore));
    const palm = gap(skin.palm, { q: turn, p: origin }, fine ? 2 : 11);
    cost += 39 * plus(-.11 - palm.d) + .96 * plus(low + .45 - palm.drop);
    // Maintain reach as he comes out of the lean. The forearm and elbow
    // solve the result in the game, once for each frame of the transfer.
    side.crossVectors(f, v.copy(hand.down).applyQuaternion(turn)).normalize();
    for (const [dy, dz] of stations) {
      const arm = w.set(-.0019, dy, dz).add(wrist).sub(shoulder);
      const dist = arm.length();
      cost += 2.41 * plus(1000 * (dist - 1.046 * reach));
      pole.set(.75, -.75, .5).addScaledVector(f, -.75);
      arm.normalize();
      pole.addScaledVector(arm, -pole.dot(arm)).normalize();
      const follow = max(0, dist - .76 * reach);
      const l = max(.024, dist - follow + .19 * reach * (1 - exp(-follow / (.19 * reach))));
      const fore = (sq(hand.l2) - sq(hand.l1) + sq(l)) / (2 * l);
      arm.multiplyScalar(fore).addScaledVector(pole, -sqrt(max(0, sq(hand.l2) - sq(fore)))).normalize();
      cost += 16 * plus(acos(clamp(arm.dot(f), -1, 1)) - .31);
      cost += 25 * sq(arm.dot(side));
      cost += 2.7 * plus(.38 + f.x);
    }
    cost += .72 * sq(a[2]) + 2.41 * sq(a[3] - .47) + 2.4 * sq(a[7] - .42)
      + .97 * sq(a[8] - .77) + 1.2 * sq(a[9] - a[8] * .53) + 18 * sq(a[10] - .043);
    if (!submit) return cost;
    // Free fingers are independent of the two bearing pads. Curl them
    // loosely towards the ulnar side in a gentle cascade.
    for (let i = 2; i < 5; i++) {
      let score = Infinity, pose, distance;
      const span = .011 - .077 * (i - 2);
      const like = [.31 + .11 * (i - 2), .66 + .09 * (i - 2)];
      for (let j = 0; j <= 11; j++) for (let l = 0; l < 12; l++) {
        const c = [-.09 + j * .112, .16 + l * .112, (.16 + l * .112) * .55, span];
        const bones = hand.finger(i, turn, origin, c, span, 0);
        const { tip, d, y } = digit(i, bones, 1);
        const value = 54 * plus(-.08 - d) + 4 * plus(low - y) +
          1.7 * sq(c[0] - like[0]) + sq(c[1] - like[1]);
        if (value < score) { pose = c; score = value; distance = tip; }
      }
      curl.push(pose);
      pads.push(distance);
    }
    return {
      spot: toShape(target).clone(),
      arm: wrist.clone().sub(target).applyQuaternion(inverse),
      out: V(.3, 1, .12).normalize().applyQuaternion(inverse),
      rot: inverse.clone().multiply(turn), curl, thumb,
      pads: pads.map(x => +x.toFixed(2)), cost,
    };
  }

  // Deterministic coordinate search. Vary both the opening and the place
  // the two fingers meet. Start with a wider opposition for a disc.
  function improve(state, steps) {
    const a = state.slice();
    let cost = evaluate(a);
    for (const scale of steps) {
      for (let i = 0; i < a.length; i++) {
        const original = a[i];
        let best = original;
        for (const side of [-1, 1]) {
          a[i] = clamp(original + side * increments[i] * scale, ...limits[i]);
          const c = evaluate(a);
          if (c < cost) { best = a[i]; cost = c; }
        }
        a[i] = best;
      }
    }
    return { cost, state: a };
  }
  const starts = [];
  for (const opposition of [.16, .58, .89]) for (const flex of [.13, .39]) {
    for (const tilt of [-.42, .25]) {
      const guess = [flex, .41, tilt, opposition, 0, .14, .25, .41, .7, .44, .04,
        .7, .47, min(11.4, end * .9)];
      starts.push(improve(guess, [1, 1, .5, .32, .19]));
    }
  }
  // From a flat grip on a handle, try the opposite slant and an end
  // further to the right. A long key in particular can put the bow of
  // the key beyond comfortable reach while leaving its bit accessible.
  const steps = [1.7, 1, .8, .5, .3, .22, .13, .09];
  if (end < .009 && min(...starts.map(s => s.cost)) > 2.4) {
    for (const tilt of [-.51, .17, .53]) for (const lean of [.24, .58]) {
      const endGrip = [.48, lean, tilt, .51, -.1, .28, .41, .25, .67, .44, -.03, 5, .9, 3.8];
      starts.push(improve(endGrip, steps));
    }
  }
  fine = true;
  const first = starts.sort((a,b) => a.cost - b.cost).slice(0, 4);
  const fit = first.map(({ state }) => improve(state, [.33, .24, .13, .074, .043, .019, .01]))
    .sort((a,b) => a.cost - b.cost)[0];
  return evaluate(fit.state, true);
}
