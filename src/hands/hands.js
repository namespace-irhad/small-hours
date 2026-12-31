// His own arms, hands and sack, as he sees them. Nothing is a recorded clip: for
// every moment there is a place for each palm, the arm behind it is worked out,
// and what is left over from the movement before fades away. All bones rest
// without a turn of their own (art/hands/build.mjs), so a turn is one in the world.
import { Group, Matrix4, Quaternion, Raycaster, Vector3 } from "three";
import model from "../../assets/models/hands.glb.gz";
import { asset } from "../render/load.js";
import { FOOD } from "../layout.js";
import { LOOT, THROW } from "../rules.js";
import { REST } from "./rest.js";
import { armMotion } from "./elbow.js";
import { bearing } from "./bearing.js";
import { dishHands } from "./dish.js";
import { holdCoin } from "./token.js";
import { sackLoad } from "../figure/motion.js";
import { materials } from "./look.js";
import { makeSack } from "../sack.js";
import { turnCuffs } from "../character/workshirt.js";
import { graspRim, reachAcross, takeTape as restOnTape } from "../character/rim.js";
import { slowly, grip, shapeOf } from "./grip.js";
import { ARMS, full, gentle, sides, string } from "../holds.js";
import { WAYS, drawn, endFirst, foodAt as moved, hugs, kindOf, makeStow, onTop, opened, pack, reach, sackFor, stowAt, tight, under } from "../packing.js";

const { sin, cos, min, max, abs, exp, atan2, acos, sqrt, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0), m4 = new Matrix4();
const cm = (x, y, z) => V(x / 100, y / 100, z / 100);
const basis = (a, b, out) => out.setFromRotationMatrix(m4.makeBasis(a, b, new Vector3().crossVectors(a, b)));
const turn = (axis, a) => new Quaternion().setFromAxisAngle(axis, a);
const twist = (q, axis) => { const a = 2 * atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w); return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; };
const drift = (t, k) => 0.5 * sin(t * 0.83 + k) + 0.3 * sin(t * 1.71 + k * 2.7) + 0.2 * sin(t * 3.07 + k * 5.1);
const shake = (t, k) => 0.6 * sin(t * 51 + k) + 0.4 * sin(t * 67 + k * 3.1);
// Something with weight that goes to a place and settles.
const heavy = (x = 0) => ({ x, v: 0, go(to, time, dt) { const w = 2 / time, n = Math.ceil(dt * w * 3) || 1, h = dt / n; for (let i = 0; i < n; i++) (this.v += (w * w * (to - this.x) - 2 * w * this.v) * h), (this.x += this.v * h); return this.x; } });
const heavy3 = () => { const a = [heavy(), heavy(), heavy()]; return { set(p) { p.toArray().forEach((x, i) => ((a[i].x = x), (a[i].v = 0))); }, kick(v) { (a[0].v = v.x), (a[1].v = v.y), (a[2].v = v.z); }, go(to, time, dt, out) { return out.set(a[0].go(to.x, time, dt), a[1].go(to.y, time, dt), a[2].go(to.z, time, dt)); } }; };

// Fingers, thumb first: how far each of the three joints is bent, and how far it
// is spread. "thumb" turns the thumb over the palm.
const FINGERS = {
  easy: { curl: [[0.08, 0.18, 0.2, -0.22], [0.34, 0.5, 0.25, 0.01], [0.45, 0.58, 0.3, 0], [0.52, 0.63, 0.32, 0], [0.56, 0.62, 0.34, -0.03]], thumb: 0.0 },
  calm: { curl: [[0.12, 0.24, 0.26, -0.2], [0.4, 0.6, 0.3, 0.0], [0.5, 0.68, 0.34, 0], [0.58, 0.7, 0.36, 0], [0.62, 0.68, 0.36, -0.02]], thumb: -0.12 },
  open: { curl: [[-0.12, -0.02, -0.05, 0], [-0.14, 0.1, 0.06, 0.16], [-0.1, 0.12, 0.07, 0.03], [-0.08, 0.14, 0.08, -0.08], [-0.05, 0.12, 0.08, -0.22]], thumb: 0.3 },
  fist: { curl: [[0.35, 0.5, 0.55, 0], [1.05, 1.35, 0.7, 0], [1.15, 1.4, 0.75, 0], [1.2, 1.4, 0.75, 0], [1.2, 1.35, 0.75, 0]], thumb: 0.75 },
  hook: { curl: [[0.2, 0.45, 0.4, 0], [0.65, 1.15, 0.55, 0.04], [0.72, 1.2, 0.6, 0], [0.8, 1.2, 0.6, -0.02], [0.85, 1.15, 0.6, -0.06]], thumb: 0.8 },
  near: { curl: [[0.05, 0.1, 0.12, -0.1], [0.1, 0.2, 0.12, -0.08], [0.1, 0.2, 0.12, -0.02], [0.12, 0.2, 0.12, 0.02], [0.12, 0.2, 0.12, 0.04]], thumb: 0.3 },
  hem: { curl: [[0.3, 0.3, 0.25, 0.05], [0.85, 0.8, 0.4, 0.1], [0.92, 0.88, 0.42, 0.03], [0.98, 0.88, 0.42, -0.05], [1.02, 0.84, 0.42, -0.16]], thumb: 0.85 },
  flat: { curl: [[0.0, 0.05, 0.1, 0], [0.05, 0.12, 0.08, 0.08], [0.05, 0.14, 0.09, 0.02], [0.07, 0.14, 0.1, -0.05], [0.08, 0.14, 0.1, -0.14]], thumb: 0.15 },
};

export async function loadHands() {
  const [object, look] = await Promise.all([asset(model), materials()]), root = new Group();
  root.add(object);
  const bone = {}, at = {}, q = {}, pos = {};
  object.updateMatrixWorld(true);
  object.traverse((o) => { if (o.isBone) (bone[o.name] = o), (at[o.name] = o.getWorldPosition(new Vector3())), (q[o.name] = new Quaternion()), (pos[o.name] = at[o.name].clone()); });
  object.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === "sleeves") turnCuffs(o.geometry, at);
    o.material = o.name === "arms" ? look.skin : o.name === "sleeves" ? look.sleeve : look.shirt;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
  });
  const bag = await makeSack();
  root.add(bag.object);
  // The same sack once more, for when it lies on the floor without him.
  const lying = await makeSack();
  lying.object.visible = false;
  root.add(lying.object);
  let lies = "";
  const layDown = ({ hasSack, sack, inside }, yaw, clock, hangs) => {
    bag.object.visible = hasSack;
    lying.object.visible = !hasSack;
    const key = hasSack ? "" : [sack.x, sack.y, sack.z, inside, hangs].join();
    if (key !== lies) lying.settles = 50; else if (!lying.settles) return;
    lying.settles--;
    if (!lies) lying.yaw = yaw;
    lies = key;
    if (hasSack) return;
    const on = (x, y, z) => V(sack.x + x, sack.y + y, sack.z + z);
    if (hangs) return lying.update({ open: 0, full: clamp(0.1 + inside), grow: 1 + GROW * clamp(inside), at: on(0, -0.045, 0), yaw: lying.yaw, floor: 0, inside: null, strap: [null, on(-0.012, 0.01, 0), on(0, 0.07, 0), on(0.012, 0.01, 0), null] });
    lying.update({ open: 0, lies: 1, full: clamp(0.1 + inside), grow: 1 + GROW * clamp(inside), at: on(0, 0.001, 0), yaw: lying.yaw, floor: sack.y - 0.004, inside: null, strap: [null, on(-0.03, 0.002, 0.075), on(-0.075, 0.002, 0.06), on(-0.085, 0.002, 0.01), on(-0.05, 0.002, -0.035), on(-0.015, 0.002, -0.06), null] });
  };
  const inverse = new Quaternion();
  function set(name, turnTo, here) {
    const b = bone[name], p = b.parent.isBone ? b.parent.name : null;
    q[name].copy(turnTo);
    if (p) (pos[name].subVectors(at[name], at[p]).applyQuaternion(q[p]).add(pos[p])), b.quaternion.copy(inverse.copy(q[p]).invert()).multiply(q[name]);
    else b.quaternion.copy(q[name]);
    if (here) pos[name].copy(here), b.position.copy(p ? here.clone().sub(pos[p]).applyQuaternion(inverse.copy(q[p]).invert()) : here);
  }
  const arms = object.getObjectByName("arms");

  function makeHand(s) {
    const k = s === "R" ? 1 : -1, r = REST[s], n = (b) => b + "_" + s, wrist = at[n("hand")], f = V(...r.forward), down = V(...r.down), across = new Vector3().crossVectors(V(...r.side), down).normalize();
    const back = basis(f, down, new Quaternion()).invert(), curls = [1, 2, 3, 4, 5].map((i) => V(...r.curl[i].axis));
    const upper = at[n("fore1")].clone().sub(at[n("arm1")]), fore = wrist.clone().sub(at[n("fore1")]);
    // The skin that touches things: points of the inside of the hand, by bone.
    const g = arms.geometry, skin = { palm: [], finger: curls.map(() => [[], [], []]), pad: curls.map(() => []) }, v = new Vector3(), nn = new Vector3(), names = arms.skeleton.bones.map((b) => b.name);
    for (let i = 0; i < g.attributes.position.count; i++) {
      let best = 0, w = 0; for (let j = 0; j < 4; j++) { const x = g.attributes.skinWeight.getComponent(i, j); if (x > w) (w = x), (best = g.attributes.skinIndex.getComponent(i, j)); }
      const name = names[best]; if (!name.endsWith(s) || w < 0.55) continue;
      v.fromBufferAttribute(g.attributes.position, i); nn.fromBufferAttribute(g.attributes.normal, i);
      const m = /^f(\d)(\d)/.exec(name);
      if (m) { const a = curls[m[1] - 1], to = new Vector3().crossVectors(a, V(...r.curl[m[1]].dir)); v.sub(at[name]); if (nn.dot(to) > 0.1) skin.finger[m[1] - 1][m[2] - 1].push(v.clone()); const tip = V(...r.curl[m[1]].tip).sub(at[name]), along = v.dot(tip) / tip.lengthSq(); if (m[2] === "3" && nn.dot(to) > 0.55 && along > 0.35 && along < 0.95) skin.pad[m[1] - 1].push(v.clone()); }
      else if (/^(hand|m4|m5)/.test(name) && nn.dot(down) > -0.2) skin.palm.push(v.clone().sub(wrist));
    }
    const thin = (l, n2) => l.filter((_, i) => i % Math.ceil(l.length / n2) === 0);
    skin.palm = thin(skin.palm, 130); skin.finger = skin.finger.map((l) => l.map((x) => thin(x, 26))); skin.pad = skin.pad.map((l) => thin(l, 26));
    const middle = V(...r.knuckles).sub(wrist).multiplyScalar(0.62), palm = middle.clone().addScaledVector(down, max(...skin.palm.filter((x) => x.distanceTo(middle) < 0.006).map((x) => x.clone().sub(middle).dot(down))));
    const bones = curls.map((_, i) => [1, 2, 3].map((j) => at[n(`f${i + 1}${j}`)].clone().sub(wrist)));
    // The mesh was made with its fingers spread. At ease they lie nearly side by side.
    const toThumb = V(...r.side), splay = [1, 2, 3, 4, 5].map((i) => { const d = V(...r.curl[i].dir); return i === 1 ? 0 : -0.6 * atan2(d.dot(toThumb), d.dot(f)); });
    return {
      s, k, n, palm, skin, bones, splay, f, l1: upper.length(), l2: fore.length(), upper: upper.normalize(), fore: fore.normalize(), down, curls, across,
      aim: (a, b, out) => { const d = b.clone().addScaledVector(a, -a.dot(b)).normalize(); return basis(a, d, out).multiply(back); },
      // Where the three bones of a finger are for these bends.
      finger(i, rot, wristAt, c, spread, thumb) {
        const out = []; let last = null;
        for (let j = 0; j < 3; j++) { const t = turn(curls[i], c[j]); let qq; if (!j) { qq = rot.clone(); if (thumb) qq.multiply(turn(across, thumb)); qq.multiply(turn(down, -k * (spread + splay[i]))); qq.multiply(t); } else qq = last.q.clone().multiply(t); const p = j ? bones[i][j].clone().sub(bones[i][j - 1]).applyQuaternion(last.q).add(last.p) : bones[i][0].clone().applyQuaternion(rot).add(wristAt); out.push((last = { p, q: qq })); }
        return out;
      },
      // What it did last picture, against the body, and what is still left over of that.
      now: { p: V(), q: new Quaternion(), curl: FINGERS.easy.curl.map((x) => x.slice()), thumb: 0.25 }, vel: { p: V(), w: V() },
      left: { p: heavy3(), w: heavy3(), c: Array.from({ length: 21 }, () => heavy()) }, ahead: V(), load: 0, key: null, pole: null, roll: 0, own: 0, start: null,
    };
  }
  const left = makeHand("L"), right = makeHand("R"), both = [left, right];
  const bagArm = bearing(), motion = bagArm.move;
  const task = { left: V(), right: V(), lip: motion.anchor };
  for (const hand of both) {
    hand.limb = armMotion(hand);
    hand.target = { p: hand === left ? task.left : task.right, q: new Quaternion() };
  }
  const shapes = {}, sizes = Object.fromEntries([...FOOD, { name: "crumb", size: [0.013, 0.012, 0.013] }].map((f) => [f.name, f]));
  let knob = null;
  const vessel = { at: V() };
  const knobs = {}, settle = gentle(), turnOf = (o) => o.userData.end?.q ?? o.quaternion;

  // ---- the space of his body: at his eyes, turned the way he stands
  const body = new Matrix4(), bodyBack = new Matrix4(), bodyTurn = new Quaternion(), bodyTurnBack = new Quaternion(), eye = V();
  const toBody = (p) => p.applyMatrix4(bodyBack);
  let dt0 = 1 / 60, time = 0, pace = 0, plan = null, feet = -0.172, walk = 0;
  const q1 = new Quaternion(), kept = { k: 0 }, lays = heavy(), wide = heavy(), deepBy = heavy(), laid = new Quaternion(), bodyYaw = { from: null, off: 0, s: heavy() }, broken = { left: 0 }, stay = { x: 0 }, top = { name: null, up: 0, dug: heavy() };
  // The sack hangs by its neck and has weight: when he sets off it stays behind, when he stops it goes on, round a corner
  // it swings out, and it knocks against his leg. A slope in the world, sideways and lengthways.
  const GROW = 0.3, hangs = { x: 0, z: 0, vx: 0, vz: 0, last: null, v: V() }, slope = V(), leg = V();
  function sways(at, much, free, pace, speed, dt) {
    const H = hangs, moved = V().subVectors(at, H.last ?? at); H.last = at.clone();
    if (moved.length() > 0.08) { Object.assign(H, { x: 0, z: 0, vx: 0, vz: 0 }); H.v.set(0, 0, 0); return null; }
    const v = moved.divideScalar(max(dt, 1e-4)), ax = clamp((v.x - H.v.x) / max(dt, 1e-4), -9, 9), az = clamp((v.z - H.v.z) / max(dt, 1e-4), -9, 9); H.v.copy(v);
    leg.set(1, 0, 0).applyQuaternion(bodyTurn); // toward his leg
    const step = (0.9 + 0.7 * much) * sin(pace - 0.5 * much) * clamp(speed / 0.25), n = 4, h = dt / n, long = 0.085 + 0.02 * much, rub = 4.2 - 1.2 * much;
    for (let i = 0; i < n; i++) { H.vx += (-9.8 * H.x - ax * 0.55 - leg.x * step) / long * h - H.vx * rub * h; H.vz += (-9.8 * H.z - az * 0.55 - leg.z * step) / long * h - H.vz * rub * h; H.x += H.vx * h; H.z += H.vz * h; }
    const over = H.x * leg.x + H.z * leg.z - 0.1; if (over > 0) { const w = max(0, H.vx * leg.x + H.vz * leg.z) * 1.25; H.x -= leg.x * over; H.z -= leg.z * over; H.vx -= leg.x * w; H.vz -= leg.z * w; }
    const l = Math.hypot(H.x, H.z); if (l > 0.65) (H.x *= 0.65 / l), (H.z *= 0.65 / l), (H.vx *= 0.8), (H.vz *= 0.8);
    return slope.set(H.x * free, 0, H.z * free);
  }
  const bend = { d: heavy(), f: heavy(), s: heavy(), pitch: heavy(), yaw: heavy() }, bagAt = heavy3(), bagOpen = heavy(), bagFull = heavy(), swing = heavy(), fear = heavy(), load = heavy();
  bagAt.set(cm(-5.2, -8.6, 0.2));
  const pose = (p, f, d, hand, shape) => ({ p, q: hand.aim(f.normalize(), d.normalize(), new Quaternion()), curl: shape.curl, thumb: shape.thumb });
  const between = (a, b, t, u = t) => ({ p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), curl: a.curl.map((c, i) => c.map((x, j) => mix(x, b.curl[i][j], u))), thumb: mix(a.thumb, b.thumb, u) });
  const shaped = (a, to, by) => ({ ...a, curl: a.curl.map((c, i) => c.map((x, j) => mix(x, to.curl[i][j], typeof by === "function" ? by(i, j) : by))), thumb: mix(a.thumb, to.thumb, typeof by === "function" ? by(0, 0) : by) });
  const mid = (hand, p) => p.p.clone().add(hand.palm.clone().applyQuaternion(p.q));

  // The free arm follows the opposite leg. Keep the wrist a beat
  // behind the elbow and the fingertips a little further behind it.
  function restPose(hand, p) {
    const k = hand.k, f = ease(0.35, 0.9, fear.x), { low, fast, wave, wrist } = motion;
    const w = wave * k, drag = wrist * k, open = k < 0 ? 0.31 : 0;
    const x = k * (0.031 + 0.0045 * low + 0.002 * fast - 0.0014 * w) + motion.side;
    const y = mix(-0.071 - 0.008 * open, -0.044, low) + motion.up + 0.012 * fast
      + 0.004 * w * w + (0.0044 + 0.008 * fast) * w;
    const z = mix(-0.023 + 0.011 * open, -0.028, low) - (0.013 + 0.011 * fast) * w;
    const fingers = V(-k * (0.23 + 0.05 * drag), -0.604 + 0.28 * fast + 0.22 * drag, -0.82);
    let a = pose(V(x, y, z), fingers, V(-k * (0.68 + open), -0.54, 0.28), hand, FINGERS.calm);
    // Fear draws a hand to the chest.
    if (f) a = between(a, hand === left ? pose(cm(-1.55, -4.7, -3.3), V(0.72, 0.62, -0.32), V(0.25, 0.1, 1), hand, FINGERS.hook) : pose(cm(2.5, -4.7, -3.6), V(-0.35, 0.35, -0.85), V(-0.7, -0.6, -0.2), hand, FINGERS.hook), f * (hand === left ? 1 : 0.8));
    a.p.add(cm(0.07 * drift(time, k), 0.07 * drift(time * 1.1, k + 3), 0.06 * drift(time * 0.9, k + 5)));
    if (hand === left && (motion.hold > 0.001 || motion.release)) {
      const drop = ease(0, 0.9, motion.lower), letGo = ease(0.61, 0.96, motion.lower);
      const l = pose(V(), V(-0.52, -0.47 - 0.29 * drop, -0.74 + 1.11 * drop),
        V(0.45 + 0.17 * drop, -0.86 + 0.34 * drop, 0.14), hand, FINGERS.hem);
      const on = bagArm.grasp(hand, l, bag, bodyBack);
      a = between(a, shaped(l, FINGERS.easy, motion.has ? letGo : 1), on);
      // Clear the bent leg on the way back around it.
      if (!motion.has) {
        const around = 4 * on * (1 - on);
        a.p.x -= 0.006 * around;
        a.p.y += 0.004 * around;
      }
    }
    return a;
  }

  // ---- taking: everything about it is settled when the hand sets out
  const M = V(), hip = V();
  function planLoot(game, act, food) {
    const todo = [], it = act.item, o = food.get(it.name), p = game.player, lies = act.turn ?? act.from.turn ?? 0, flat = it.name === "fish" && act.kind !== "out" && abs(o.children[0].rotation.z) < 0.1, as = flat ? "fish lying" : it.name, [sx, sy, sz] = sizes[it.name].size, size = flat ? [sy, sx, sz] : [sx, sy, sz];
    shapes[as] ??= shapeOf(o); o.userData.flat = flat;
    const shape = shapes[as], frame = new Matrix4().compose(V(act.from.x, act.from.y, act.from.z), turn(UP, lies), V(1, 1, 1)), yaw = turn(UP, p.yaw), W = (x, y, z) => V(x, y, z).applyQuaternion(yaw);
    const c = shape.mid.clone().applyMatrix4(frame), toBodyYaw = p.yaw - lies, hw = 0.5 * (abs(cos(toBodyYaw)) * size[0] + abs(sin(toBodyYaw)) * size[2]), hd = 0.5 * (abs(sin(toBodyYaw)) * size[0] + abs(cos(toBodyYaw)) * size[2]);
    const wide = min(hw * 0.8, 0.043), grips = {}, lesser = {}, kindNow = kindOf(size), low = kindNow === "small";
    // Straight before him or a little to the side: the hands go where it is near.
    const side = c.clone().sub(V(p.x, 0, p.z)).applyQuaternion(yaw.clone().invert()).x, lift = min(size[1] * 0.12, 0.012);
    const pinch = it.name === "coin" && act.kind !== "out";
    for (const hand of both) {
      if (pinch) {
        const local = turn(UP, toBodyYaw);
        grips[hand.s] = holdCoin(hand, shape, local, false);
        lesser[hand.s] = hand === right ? holdCoin(hand, shape, local, true) : grips[hand.s];
        continue;
      }
      let byEdge = false;
      const k = hand.k, big = hw > 0.05, aimAt = c.clone().add(W(k * wide, lift, min(hd * 0.35, 0.02))), out = big ? W(k * 0.62, 0.62, 0.48).normalize() : W(k * 0.96, 0.08, 0.26).normalize();
      if (!big) aimAt.copy(c).add(W(0, 0, hd * 0.12));
      // Bread by its rim: the thumb over the cut face, the fingers round the crust.
      if (!big) { out.copy(W(k, 0, 0.04)).normalize(); }
      const lay = () => {
        const point = big ? W(-k * 0.42, -0.12, -1) : W(-k * 0.12, -0.12, -1), how = byEdge ? { thumb: 0.45, spread: 0.03, flat: 0.1, ease: [0.4, 0.5], across: 2 } : big ? { thumb: 0.35, spread: 0.05, ease: [0.4, 0.5] } : { thumb: 0.45, spread: 0.02, flat: 0.85, ease: [0.5, 0.7] };
        // Off the ground the hands go under it: small things lie in the palm, large ones on both.
        const below = c.clone().add(W(k * hw * (low ? 0.2 : 0.62), -size[1] * (low ? 0.3 : 0.28), hd * (low ? 0.2 : 0.3))), rise = W(k * (low ? 0.5 : 0.72), low ? -0.85 : -0.66, 0.32).normalize(), along = W(-k * (low ? 0.3 : 0.55), 0.18, -1);
        todo.push([hand === right ? 0 : 1, (g) => (grips[hand.s] = g), slowly(hand, shape, frame, act.from.y + 0.0006, aimAt, out, point, how)]);
        todo.push([2, (g) => (lesser[hand.s] = g), slowly(hand, shape, frame, -9, below, rise, along, { thumb: 0.3, spread: 0.06, flat: 0.35, ease: [0.4, 0.5] })]);
      };
      // A wedge or a lump: far enough round it that the fingers close behind its end.
      const flat = size[1] < size[0] * 0.65, wedge = it.name === "cheese";
      // Tall and narrow: by the upper edges, the thumbs on top, where he sees what he does.
      if (wedge) (byEdge = true), aimAt.copy(c).add(W(k * 0.004, 0, -hd * 0.12)), (aimAt.y = act.from.y + shape.hi.y - 0.009), out.copy(W(k, 0, 0.3)).normalize();
      if (!big && flat) aimAt.add(W(k * hw * 0.62, 0, 0)), (aimAt.y = act.from.y + size[1] - 0.006);
      lay();
    }
    const P = { w: it.weight, shape, frame, grips, lesser, size, hw, hd, side, tall: size[1], start: { L: copy(left.now), R: copy(right.now) }, from: V(act.from.x, act.from.y, act.from.z), turn: turn(UP, lies), last: 0 };
    // Flat bread is light: one hand by its rim is enough, and the other lets go later.
    P.under = hw <= 0.05 && size[1] < size[0] * 0.65;
    P.pinch = pinch;
    // Once it is in the mouth of the sack he pushes against its end.
    P.kindOfAct = "loot";
    pack(P, turn(UP, lies - p.yaw));
    const N = act.kind === "out" ? { end: P.end, way: P.W.way, half: P.half } : P.in, hung = N.end, away = N.way.clone().negate(), end = shape.mid.clone().applyQuaternion(hung).addScaledVector(away, N.half * 0.5).add(V(0.003, 0, 0.004));
    // Coins roll out of the pinch. There is no push to fit.
    if (!pinch) todo.push([4, (g) => (P.push = g), slowly(right, shape, new Matrix4().makeRotationFromQuaternion(hung), -9, end, away.clone().add(V(0.22, 0.12, 0.1)).normalize(), P.kind === "large" ? V(-0.1, 0.55, -0.8) : V(-0.35, -0.2, -0.9), { thumb: 0.35, spread: 0.06, ease: [0.3, 0.35] })]);
    P.todo = todo.sort((a, b) => a[0] - b[0]); P.cost = 0;
    return P;
  }
  // Thought out while the arm sets off: a few milliseconds of every picture, and
  // what is needed by now in any case.
  let early = null;
  function think(P, u) {
    const began = performance.now(), due = u > 0.6 ? 9 : u > 0.42 ? 2 : u > 0.115 ? 1 : u > 0.07 ? 0 : -1;
    while (P.todo.length && (P.todo[0][0] <= due || performance.now() - began < (u < 0 ? 4 : 7))) { const r = P.todo[0][2].next(); if (r.done) P.todo.shift()[1](r.value); }
    const took = performance.now() - began; P.cost = max(P.cost, took); P.total = (P.total ?? 0) + took;
  }
  const copy = (a) => ({ p: a.p.clone(), q: a.q.clone(), curl: a.curl.map((c) => c.slice()), thumb: a.thumb });
  // Where the food is at a share u of the movement, against the body.
  function foodAt(P, u) {
    return (P.kindOfAct === "loot" ? stowAt : moved)(P, u, M, tableOf(P), feet);
  }
  // Where it lay, as he sees it. Once it is in the sack all of it goes along with him.
  const tableOf = (P) => P.last > LOOT.inside && P.kindOfAct === "loot" ? (P.gone ??= { p: toBody(P.from.clone()), q: bodyTurnBack.clone().multiply(P.turn) }) : { p: toBody(P.from.clone()), q: bodyTurnBack.clone().multiply(P.turn) };
  // A hand at the rim of the sack, on the side of it that is nearest to that hand. top: over the upper edge of one that lies.
  const rimBack = new Quaternion(), rimAt = V(), rim2 = V();
  function rim(hand, way, top) {
    const k = hand.k; rimBack.identity().slerp(h.setFromUnitVectors(V(0, -1, 0), way), clamp(lays.x)).invert();
    const v = (k < 0 ? V(-0.8, 0.12, 0.58).lerp(V(-0.05, 0.6, 0.8), top ?? 0) : V(0.5, -0.05, 0.85)).applyQuaternion(rimBack), at = (((atan2(v.z, v.x) / (2 * PI)) % 1) + 1) % 1 * 80, i = Math.floor(at);
    toBody(rimAt.copy(bag.hem(i * PI / 40, hem)).lerp(bag.hem((i + 1) * PI / 40, rim2), at - i));
    const f = V(-k * 0.42, -0.3, -0.85).lerp(V(0.8, -0.12, -0.45), top ?? 0), a = pose(V(), f, V(-k * 0.16, -0.95, 0.05).lerp(V(0.12, -0.75, -0.6), top ?? 0), hand, FINGERS.hem);
    a.p.copy(rimAt).sub(hand.palm.clone().applyQuaternion(a.q)).addScaledVector(f, -0.005); a.p.y += 0.0012;
    return a;
  }
  const stowing = (P, u, F, sack) => (think(P, u), (stowing.does ??= makeStow({ between, shaped, pose, onFood, beside, blend, foodAt, FINGERS, left, right, rim }))(P, u, F, M, sack));
  // From one hold to another on the same thing.
  const blend = (a, b, t) => (t <= 0 ? a : { spot: a.spot.clone().lerp(b.spot, t), arm: a.arm.clone().lerp(b.arm, t), rot: a.rot.clone().slerp(b.rot, t), out: a.out, curl: a.curl.map((c, i) => c.map((x, j) => mix(x, b.curl[i][j], t))), thumb: mix(a.thumb, b.thumb, t) });
  // A hand on the food, wherever that is.
  function onFood(hand, G, F, off = 0) {
    const p = G.spot.clone().multiplyScalar(F.s).applyQuaternion(F.q).add(F.p).add(G.arm.clone().applyQuaternion(F.q)).addScaledVector(G.out.clone().applyQuaternion(F.q), off);
    return { p, q: F.q.clone().multiply(G.rot), curl: G.curl, thumb: G.thumb };
  }
  const dish = dishHands({ left, right, restPose, between, shaped, onFood, toBody, ease, FINGERS });
  const hemAngle = 2.75, around = 1.45, hem = V(), hemF = V(0.42, -0.3, -0.85).normalize();
  function onHem(hand) { // four fingers over the near edge into the sack, the thumb outside
    const p = toBody(bag.hem(hemAngle, hem).clone()), way = hand.along ? hemF.clone().multiplyScalar(0.8).add(hand.along).normalize() : hemF, a = pose(V(), way.clone(), V(0.16, -0.95, 0.05), hand, FINGERS.hem);
    a.p.copy(p).sub(hand.palm.clone().applyQuaternion(a.q)).addScaledVector(way, -0.005); a.p.y += 0.0012;
    return a;
  }
  // Round the food, not through it: a hand that leaves is held off by what is in its way.
  const bq = new Quaternion(), bp = V(), bn = V();
  function beside(h, hand, P, F, by) {
    bq.copy(F.q).invert();
    for (let r = 0; r < 4; r++) {
      let worst = 0.0035; bn.set(0, 0, 0);
      const fingers = [0, 1, 2, 3, 4].flatMap((k) => hand.finger(k, h.q, h.p, h.curl[k], h.curl[k][3], k ? 0 : h.thumb).slice(1).map((b) => b.p));
      for (const x of [h.p.clone(), mid(hand, h), ...fingers]) { bp.copy(x).sub(F.p).applyQuaternion(bq).divideScalar(F.s); const n = V(), d = P.shape.away(bp, n) * F.s - 0.002; if (d < worst) (worst = d), bn.copy(n).applyQuaternion(F.q); }
      if (worst >= 0.0035) break;
      h.p.addScaledVector(bn, min(0.012, 0.0035 - worst) * by);
    }
    return h;
  }
  function loot(P, u) {
    think(P, u);
    const F = foodAt(P, u), out = {};
    for (const hand of both) {
      if (!P.grips[hand.s]) { out[hand.s] = P.start[hand.s]; continue; }
      const G = P.lesser[hand.s] ? blend(P.grips[hand.s], P.lesser[hand.s], under(u - (hand === left ? 0.012 : 0))) : P.grips[hand.s], lead = hand === right, a = lead ? 0.04 : 0.085, touch = LOOT.touch + (lead ? 0 : 0.03), e = ease(a, touch - 0.03, u), late = ease(a + 0.05, touch + 0.005, u);
      // From the side: in the way the palm will lie, opening as it comes.
      const goal = onFood(hand, G, F, 0.016 * (1 - ease(touch - 0.13, touch, u)));
      let h = { p: P.start[hand.s].p.clone().lerp(goal.p, e), q: P.start[hand.s].q.clone().slerp(goal.q, late), curl: goal.curl, thumb: goal.thumb };
      h.p.y += 0.006 * sin(PI * e) * (1 - e);
      // The shoulder sets out before the hand does. And the hand gets there a little
      // beside the place, sees it, and puts that right.
      const way = goal.p.clone().sub(P.start[hand.s].p), set = ease(0, a + 0.12, u) * (1 - ease(touch - 0.12, touch + 0.06, u));
      hand.ahead.copy(way).multiplyScalar(0.11 * set); hand.ahead.y += 0.0025 * set;
      h.p.add(V(hand.k * 0.0022, 0.0026, 0.0018).multiplyScalar(e * (1 - ease(touch - 0.045, touch + 0.02, u))));
      // What he lifts pulls the shoulder down and the elbow in.
      const pull = P.w * ease(LOOT.grip - 0.01, LOOT.grip + 0.05, u) * (1 - ease(LOOT.over - 0.02, LOOT.over + 0.1, u)); hand.ahead.y -= 0.009 * pull; hand.load = pull;
      const shut = (i, j) => ease(touch - 0.075 + 0.007 * i + 0.012 * (2 - j) * 0.5, LOOT.grip - 0.022 + 0.004 * i, u);
      const free = shaped(shaped({ ...h, curl: P.start[hand.s].curl, thumb: P.start[hand.s].thumb }, FINGERS.open, ease(a + 0.02, touch - 0.06, u)), G, shut);
      h.curl = free.curl; h.thumb = free.thumb;
      if (hand === left) {
        // It lets go once the food leans on his chest, and draws the sack open.
        const g = LOOT.grip + P.W.lets, off = ease(g, max(g + 0.09, 0.62), u);
        if (off > 0) {
          const hemPose = onHem(hand), loose = between(shaped(h, FINGERS.open, ease(g - 0.03, g + 0.06, u)), shaped(hemPose, FINGERS.open, 1 - ease(P.W.from + 0.04, P.W.from + 0.12, u)), off, ease(g + 0.03, max(g + 0.08, 0.6), u));
          loose.p.add(V(-0.012, 0.004, 0.004).multiplyScalar(sin(PI * off)));
          h = beside(loose, hand, P, F, ease(0.02, 0.3, off));
        }
        const done = ease(0.92, 1, u); if (done) h = shaped(h, FINGERS.open, 0.6 * done), h.p.add(V(-0.006, 0.006, 0.002).multiplyScalar(done));
      } else {
        // In to the wrist, one more push so that it settles, and out again.
        // What is small has rolled out of the palm by then: the hand gets out of its way and comes after it.
        const drop = P.kind === "small", slide = drop ? ease(0.745, 0.84, u) : P.kind === "large" ? ease(0.59, 0.69, u) : ease(LOOT.over - 0.05, LOOT.over + 0.075, u), aside = drop ? ease(0.685, 0.735, u) : 0;
        if (drop && u > 0.69) { const F0 = foodAt(P, 0.69), stay = onFood(hand, G, F0); h = { ...stay, curl: h.curl, thumb: h.thumb }; h = shaped(h, FINGERS.open, aside); h.p.add(V(0.021, 0.008, 0.012).multiplyScalar(aside)); }
        const push = ease(LOOT.inside, 0.905, u) * (1 - ease(0.905, 0.95, u)), leave = ease(0.915, 1.02, u);
        if (slide) h = between(h, onFood(hand, P.push, F, 0.0045 * sin(PI * slide)), slide);
        if (slide > 0 && slide < 1 && !drop) h = beside(h, hand, P, F, sin(PI * slide));
        if (slide) { const deep = h.p.clone().sub(M).dot(P.W.way), most = P.kind === "large" ? 0.004 : 0.016; if (deep > most) h.p.addScaledVector(P.W.way, most - deep); }
        h.p.addScaledVector(P.W.way, 0.003 * push - 0.012 * ease(0.9, 0.96, u)); h.p.add(V(0.016, 0.02, 0.012).multiplyScalar(leave)); if (leave) h = shaped(h, FINGERS.easy, leave);
      }
      out[hand.s] = h;
    }
    return { ...out, food: F };
  }

  // ---- throwing: a piece out of the sack, back past the ear, and away
  function planThrow(act, food) {
    const it = act.item, o = food.get(it.name), size = sizes[it.name].size;
    shapes[it.name] ??= shapeOf(o);
    const shape = shapes[it.name], c = shape.mid;
    // Flat bread by its rim, a lump in the whole hand.
    const G = size[0] > size[1] * 1.6 ? grip(right, shape, new Matrix4(), -1, c.clone().add(V(size[0] * 0.3, 0.004, 0)), V(1, 0, 0.04).normalize(), V(0, -0.12, -1), { thumb: 0.45, spread: 0.05, flat: 0.85 })
      : grip(right, shape, new Matrix4(), -1, c.clone(), V(0.42, 0.25, 0.85).normalize(), V(-0.25, 0.75, -0.6), { thumb: 0.5, spread: 0.08 });
    // The food against the wrist.
    const rot = G.rot.clone().invert(), hold = G.spot.clone().add(G.arm).negate().applyQuaternion(rot);
    return { G, hold, rot, w: it.weight, start: { L: copy(left.now), R: copy(right.now) }, last: 0 };
  }
  // What lies near is thought about before he reaches for it: the holds belong to the
  // food, so they still fit when he shifts a little.
  function ahead(game, food) {
    const it = game.near, p = game.player; if (!it || it.dragging || ARMS.has(it.name) || it.name === "sausages" || !food.get(it.name)) return;
    if (!meets(it, p)) early = Object.assign(planLoot(game, { item: it, from: { x: it.x, y: it.y, z: it.z }, turn: it.turn }, food), { name: it.name, at: V(p.x, p.y, p.z), yaw: p.yaw, lies: V(it.x, it.y, it.z), lie: it.turn });
    think(early, -1);
  }
  const meets = (it, p, from = it) => early && !early.used && early.name === it.name && early.at.distanceTo(p) < 0.02 && abs(sin((early.yaw - p.yaw) / 2)) < 0.12 && early.lies.distanceTo(from) < 0.002 && abs(early.lie - (it.turn ?? 0)) < 0.02;
  function taking(game, act, food) {
    if (!meets(act.item, game.player, act.from)) return planLoot(game, act, food);
    early.used = true; return Object.assign(early, { start: { L: copy(left.now), R: copy(right.now) }, last: 0, cost: 0 });
  }
  const wayOut = (t) => (t < 0.3 ? mix(0.9, 0.85, ease(0.12, 0.3, t)) : t < 0.86 ? mix(0.85, LOOT.grip - 0.02, ease(0.3, 0.86, t) * 0.5 + 0.5 * clamp((t - 0.3) / 0.56)) : mix(LOOT.grip - 0.02, 0.06, ease(0.86, 1, t)));
  function toss(P, u) {
    const S = P.start, h = right, into = pose(V(M.x + 0.017, M.y + 0.004, M.z + 0.004), V(-0.5, -0.82, -0.2), V(-0.7, 0.25, -0.6), h, FINGERS.open), deep = { ...into, p: into.p.clone().add(V(-0.004, -0.016, -0.002)) };
    const low = pose(cm(4.6, -7.2, -1.2), V(0.1, -0.1, -1), V(-0.5, 0.2, -0.8), h, FINGERS.open), back = pose(cm(5.3, -2.2, 0.8), V(-0.1, 0.9, 0.42), V(-0.2, -0.3, -0.95), h, FINGERS.open), away = pose(cm(3.5, -1.2, -4.9), V(-0.18, 0.62, -0.76), V(-0.1, -0.72, -0.68), h, FINGERS.open), after = pose(cm(0.9, -4.6, -4.3), V(-0.5, -0.45, -0.75), V(-0.45, -0.7, 0.5), h, FINGERS.easy);
    let r = between(S.R, into, ease(0.0, 0.2, u), ease(0.02, 0.16, u));
    r = between(r, deep, ease(0.14, 0.27, u)); r = between(r, into, ease(0.29, 0.45, u));
    r = between(r, low, ease(0.36, 0.53, u), 0); r = between(r, back, ease(0.46, 0.645, u), 0); r = between(r, away, ease(0.63, 0.815, u), 0); r = between(r, after, ease(0.77, 1.02, u), 0);
    const held = ease(0.24, 0.33, u) * (1 - ease(THROW.away - 0.035, THROW.away + 0.02, u)), base = u < 0.5 ? FINGERS.open : between({ ...r, ...FINGERS.open }, { ...r, ...FINGERS.easy }, ease(0.86, 1, u));
    r.curl = shaped({ curl: u < 0.24 ? r.curl : base.curl, thumb: 0.3, p: r.p, q: r.q }, P.G, held).curl; r.thumb = mix(u < 0.24 ? r.thumb : base.thumb, P.G.thumb, held);
    // The other hand holds the sack, then keeps his balance.
    let l = between(S.L, onHem(left), ease(0.0, 0.17, u)); const aside = pose(cm(-3.2, -5.2, -3.5), V(0.1, 0.05, -1), V(0.5, -0.8, 0.1), left, FINGERS.open);
    l = between(l, aside, ease(0.44, 0.68, u));
    return { L: l, R: r, food: { p: P.hold.clone().applyQuaternion(r.q).add(r.p), q: r.q.clone().multiply(P.rot), s: 1 } };
  }

  // ---- the ham: by the knob of its bone
  function planHam(name, food) {
    if (knobs[name]) return (knob = knobs[name]);
    if (name === "sausages") return (knob = knobs[name] = string(left, right));
    const o = food.get(name), all = shapeOf(o), wide = [], p0 = V();
    // The narrow place between the knob and the meat.
    for (let x = all.hi.x - 0.075; x < all.hi.x - 0.012; x += 0.003) { const s = shapeOf(o, (v) => abs(v.x - x) < 0.006); if (Number.isFinite(s.size.y) && s.size.y > 0) wide.push([s.size.y + s.size.z, x]); }
    const x = wide.sort((a, b) => a[0] - b[0])[0]?.[1] ?? all.hi.x - 0.03, neck = shapeOf(o, (v) => abs(v.x - x) < 0.016), end = shapeOf(o, (v) => v.x > x + 0.006), I = new Matrix4();
    const hold = (hand, part, dx, out, f, thumb) => grip(hand, all, I, -1, part.mid.clone().add(p0.set(dx, 0, 0)), out.normalize(), f.normalize(), { thumb, spread: 0.02, flat: 0.3, ease: [0.4, 0.4], across: 0.4 });
    return (knob = knobs[name] = {
      // Before him: over the top, the fingers down the far side. Behind him: from his other side.
      front: hold(right, neck, 0, V(0.12, 0.8, -0.5), V(-0.5, 0.1, 0.85), -0.35),
      behind: hold(right, neck, 0, V(0.3, 0.8, 0.5), V(-0.66, 0.1, -0.75), 0.2),
      second: hold(left, end, 0.012, V(0.5, 0.72, 0.48), V(-0.72, 0.1, -0.7), 0.25),
      side: 1, shape: all,
    });
  }
  function seizeLeft(t, o) { // a little after the first, over the end of the bone
    const S = plan.start.L, k = onKnob(o, left), e = ease(0.42, 0.86, t);
    k.p.y += 0.012 * (1 - ease(0.7, 0.88, t)); k.p.x -= 0.024 * (1 - ease(0.6, 0.88, t));
    return shaped(shaped({ p: S.p.clone().lerp(k.p, e), q: S.q.clone().slerp(k.q, ease(0.45, 0.84, t)), curl: S.curl, thumb: S.thumb }, FINGERS.near, ease(0.42, 0.72, t)), k, (i) => ease(0.78 + 0.015 * i, 0.93 + 0.012 * i, t));
  }
  const hamRise = heavy();
  function onKnob(o, hand = right) {
    const F = { p: toBody((o.userData.end?.p ?? o.position).clone()), q: bodyTurnBack.clone().multiply(turnOf(o)), s: 1 };
    return onFood(hand, hand === left ? knob.second : knob.side > 0 ? knob.front : knob.behind, F);
  }

  // ---- up over an edge
  const ray = new Raycaster(), solid = [];
  function planClimb(c) {
    if (!solid.length) root.parent?.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.userData.moves && ["wood", "bark", "sack", "plank", "chest", "goods", "floor", "brick", "end"].includes(o.name)) solid.push(o); });
    const real = (from, to, far) => { ray.set(from, to); ray.far = far; return ray.intersectObjects(solid, false)[0]?.point; };
    const d = V(c.to.x - c.from.x, 0, c.to.z - c.from.z).normalize(), side = V(-d.z, 0, d.x), edge = V(c.from.x, c.to.y, c.from.z).addScaledVector(d, 0.06);
    const hold = {}; for (const hand of both) { const put = edge.clone().addScaledVector(side, hand.k * (0.024 + (hand === left ? 0.002 : 0))), face = real(V(c.from.x, c.to.y - 0.012, c.from.z).add(put).sub(edge), d, 0.12); if (face) put.addScaledVector(d, clamp(face.clone().sub(put).dot(d), -0.03, 0.05)); put.addScaledVector(d, hand === left ? 0.0075 : 0.006); const top = real(V(0, 0.05, 0).add(put), V(0, -1, 0), 0.09); if (top) put.y = top.y; const f = d.clone().addScaledVector(side, -hand.k * 0.16).add(V(0, -0.06, 0)).normalize(), across = V(-f.z, 0, f.x);
      // How the top runs where the fingers will lie. The hand follows it, and none of them sinks in.
      const tips = [-0.008, 0.008].map((x) => { const q = put.clone().addScaledVector(f, 0.017).addScaledVector(across, x); return real(V(0, 0.05, 0).add(q), V(0, -1, 0), 0.09) ?? q; }), n = tips[1].clone().sub(put).cross(tips[0].clone().sub(put)).normalize(); if (n.y < 0) n.negate(); if (n.y < 0.75) n.lerp(UP, 0.6).normalize();
      const over = max(0, ...tips.map((q) => q.clone().sub(put).dot(n))), base = put.clone().addScaledVector(n, over + 0.0003), ground = { mid: base.clone().addScaledVector(n, -0.05), away(q, out) { out?.copy(n); return bn.subVectors(q, base).dot(n); } };
      const G = grip(hand, ground, new Matrix4(), -9, base, n, f, { thumb: 0.05, spread: 0.1, flat: 1, ease: [0.12, 0.22], tries: false }); hold[hand.s] = { rot: G.rot, wrist: G.spot.clone().add(G.arm), curl: G.curl, thumb: G.thumb }; }
    return { hold, high: c.to.y - c.from.y, start: { L: copy(left.now), R: copy(right.now) } };
  }
  function climb(P, t) {
    const out = {}, reach = clamp((P.high - 0.03) / 0.05);
    for (const hand of both) {
      const lag = hand === left ? 0.05 : 0, H = P.hold[hand.s], e = ease(lag, 0.2 + lag, t), leave = ease(0.7 + lag, 0.96, t), rest = restPose(hand, { speed: 0 });
      // The heel of the hand rises as he comes up over it.
      const rock = ease(0.3, 0.72, t), world = H.rot.clone().multiply(turn(hand.across, 0)), p = toBody(H.wrist.clone().add(V(0, 0.0015 * rock, 0)));
      let h = { p: P.start[hand.s].p.clone().lerp(p, e), q: P.start[hand.s].q.clone().slerp(bodyTurnBack.clone().multiply(world), ease(lag + 0.02, 0.2 + lag, t)), ...FINGERS.easy };
      h.p.y += 0.014 * sin(PI * e) * (1 - 0.4 * e); h.p.z += 0.006 * sin(PI * e);
      const grab = { curl: H.curl, thumb: H.thumb };
      h = shaped(shaped({ ...h, curl: P.start[hand.s].curl, thumb: P.start[hand.s].thumb }, FINGERS.open, ease(lag, 0.15 + lag, t)), grab, (i) => ease(0.17 + lag + 0.01 * i, 0.27 + lag + 0.012 * i, t));
      if (leave) h = between(h, rest, leave);
      out[hand.s] = reach < 1 ? between(rest, h, reach) : h;
    }
    return out;
  }

  // ---- one arm to its place
  const a = V(), b = V(), c = V(), d = V(), u = V(), f = V(), elbow = V(), h = new Quaternion(), qu = new Quaternion(), qf = new Quaternion(), qh = new Quaternion();
  const tuck = V(); // from src/figure/: how far the shoulders come up and back when he is folded
  function putArm(hand, want, dt) {
    if (api.tight) want = { ...want, p: want.p.clone().lerp(cm(hand.k * 1.9, -7.2, -2.3), api.tight) }; // under the glass: hands on his thighs
    const { n, k } = hand, wrist = want.p.clone().applyMatrix4(body);
    qh.copy(bodyTurn).multiply(want.q);
    // The shoulder follows a far hand: the back bends, the collar bone comes along.
    const shoulder = cm(k * 2.35, -3.9, 0.9).add(tuck), dir = want.p.clone().sub(shoulder), far = dir.length(), full = (hand.l1 + hand.l2) * 0.95;
    if (far > full * 0.8) shoulder.addScaledVector(dir.normalize(), far - full * 0.8 - (full * 0.2) * (1 - exp(-(far - full * 0.8) / (full * 0.2))));
    shoulder.add(hand.ahead).applyMatrix4(body);
    a.subVectors(wrist, shoulder); const L = max(a.length(), 0.012); a.normalize();
    // The elbow: out and down, more out for a hand that turns in.
    f.set(0, 0, 0).add(V(...REST[hand.s].forward)).applyQuaternion(want.q);
    b.set(k * (0.75 - 0.35 * hand.load), -0.75 - 0.4 * hand.load, 0.5).addScaledVector(f, -0.75).applyQuaternion(bodyTurn);
    b.addScaledVector(a, -b.dot(a)).normalize();
    if (hand.pole) { hand.pole.applyQuaternion(bodyTurn); hand.pole.addScaledVector(a, -hand.pole.dot(a)).normalize(); const by = atan2(c.crossVectors(hand.pole, b).dot(a), hand.pole.dot(b)); b.copy(hand.pole).applyAxisAngle(a, by * (1 - exp(-dt * 12))); }
    (hand.pole ??= V()).copy(b).applyQuaternion(bodyTurnBack);
    const x = (hand.l1 ** 2 - hand.l2 ** 2 + L * L) / (2 * L), y = sqrt(max(0, hand.l1 ** 2 - x * x));
    elbow.copy(shoulder).addScaledVector(a, x).addScaledVector(b, y);
    // A wrist goes only so far. Beyond that the forearm turns, and the elbow and
    // the shoulder go along.
    f.subVectors(wrist, elbow).normalize(); d.set(...REST[hand.s].forward).applyQuaternion(qh);
    const bent = acos(clamp(f.dot(d), -1, 1)), most = 0.9, soft = 0.7;
    if (bent > soft) { const to = soft + (most - soft) * (1 - exp(-(bent - soft) / (most - soft))); c.crossVectors(f, d).normalize(); f.applyAxisAngle(c, bent - to); elbow.copy(wrist).addScaledVector(f, -hand.l2); u.subVectors(elbow, shoulder).normalize(); shoulder.copy(elbow).addScaledVector(u, -hand.l1); }
    u.subVectors(elbow, shoulder).normalize();
    // Forearm first as the hand would like it, and the hand's turn shared along it.
    const near = (to, last) => to + 2 * PI * Math.round((last - to) / (2 * PI));
    qu.setFromUnitVectors(hand.upper, u); qf.copy(h.setFromUnitVectors(d.copy(hand.fore).applyQuaternion(qu), f)).multiply(qu);
    let roll = near(twist(h.copy(qf).invert().multiply(qh), hand.fore), hand.roll); hand.roll = roll; hand.unwind = (hand.unwind ?? 0) * exp(-dt * 9); if (abs(roll) > 3.7) { const by = 2 * PI * Math.sign(roll); hand.roll -= by; hand.unwind += by; roll -= by; } roll += hand.unwind;
    // The sleeve goes on up to his neck, behind what he sees.
    c.copy(cm(k * 1.3, -2.9, 2.6).add(tuck)).applyMatrix4(body); d.subVectors(shoulder, c).normalize(); set(n("collar"), h.setFromUnitVectors(hand.upper, d), c);
    set(n("arm1"), h.copy(qu).multiply(turn(hand.upper, roll * 0.12)), shoulder); set(n("arm2"), h.copy(qu).multiply(turn(hand.upper, roll * 0.3)));
    set(n("fore1"), h.copy(qf).multiply(turn(hand.fore, roll * 0.42)), elbow); set(n("fore2"), h.copy(qf).multiply(turn(hand.fore, roll * 0.8)));
    fingers(hand, want, wrist);
  }
  function fingers(hand, want, wrist) {
    const { n, k } = hand;
    set(n("hand"), qh, wrist);
    set(n("m4"), qh); set(n("m5"), qh);
    for (let i = 0; i < 5; i++) {
      const fold = want.curl[i], base = i === 3 ? "m4" : i === 4 ? "m5" : "hand";
      for (let j = 0; j < 3; j++) {
        const name = n(`f${i + 1}${j + 1}`);
        if (!j) { h.copy(qh); if (!i) h.multiply(turn(hand.across, want.thumb)); h.multiply(turn(hand.down, -k * (fold[3] + hand.splay[i]))); h.multiply(turn(hand.curls[i], fold[0])); } else h.copy(q[n(`f${i + 1}${j}`)]).multiply(turn(hand.curls[i], fold[j]));
        set(name, h);
      }
    }
    (hand.along ??= V()).copy(f).applyQuaternion(bodyTurnBack);
    hand.bent = acos(clamp(V(...REST[hand.s].forward).applyQuaternion(qh).dot(f), -1, 1));
  }
  // In the full character rig, camera placement precedes the hand
  // targets, and the targets precede the feet and shoulders. Resolve
  // both arms against those same-frame sockets once they are known.
  let rig, pending = false;
  function attach(pose) {
    rig = pose;
    return function finish(reset) {
      if (!pending) return;
      pending = false;
      for (const hand of both) {
        if (reset) hand.limb.reset();
        const { n, target, want } = hand;
        const load = max(hand.load, hand === left && hand.key === "rest" ? rig.balance.load : 0);
        const p = hand.limb.solve(target, rig, bodyTurn, dt0, load, hand.contact);
        set(n("collar"), p.collarQ, p.collar);
        set(n("arm1"), p.arm1, p.shoulder);
        set(n("arm2"), p.arm2);
        set(n("fore1"), p.fore1, p.elbow);
        set(n("fore2"), p.fore2);
        f.copy(p.d);
        qh.copy(p.handQ);
        fingers(hand, want, p.wrist);
      }
    };
  }
  // The target, plus what is left of the movement it takes over from.
  const wv = V();
  function follow(hand, key, want, dt) {
    const o = hand.left, now = hand.now;
    if (hand.key !== key) {
      hand.soft = key.startsWith("drag") ? (hand.key?.startsWith("seize") ? 0.09 : 0.55) : key === "rest" ? 0.34 : 0.26;
      if (hand.key !== null) {
        const dp = now.p.clone().sub(want.p); h.copy(now.q).multiply(want.q.clone().invert()); if (h.w < 0) h.set(-h.x, -h.y, -h.z, -h.w);
        const an = 2 * acos(clamp(h.w, -1, 1)), si = sqrt(max(1e-9, 1 - h.w * h.w)); wv.set(h.x, h.y, h.z).multiplyScalar(an / si);
        o.p.set(dp); o.w.set(wv);
        now.curl.flat().concat(now.thumb).forEach((x, i) => { o.c[i].x = x - (i < 20 ? want.curl[i >> 2][i & 3] : want.thumb); o.c[i].v = 0; });
        if (hand.key === "hold" && key === "rest") {
          // His elbows open as the dish takes its weight. Keep the
          // returning forearms outside the rising knees.
          hand.soft = 0.246;
          wv.copy(hand.vel.p);
          wv.x = hand.k * clamp(hand.k * wv.x, 0.126, 0.19);
          wv.y = clamp(wv.y, 0.112, 0.158);
          o.p.kick(wv);
        } else o.p.kick(hand.vel.p);
      }
      hand.key = key;
    }
    if (broken.left) hand.soft = min(hand.soft, 0.07);
    const soft = hand.soft, zero = V(), p = want.p.clone().add(o.p.go(zero, soft, dt, a)); o.w.go(zero, soft, dt, wv);
    const an = wv.length(), q2 = an > 1e-6 ? turn(wv.clone().divideScalar(an), an).multiply(want.q) : want.q.clone();
    hand.vel.p.copy(p).sub(now.p).divideScalar(dt).clampLength(0, 0.5);
    now.p.copy(p); now.q.copy(q2).normalize();
    now.curl = want.curl.map((l, i) => l.map((x, j) => x + o.c[i * 4 + j].go(0, soft, dt))); now.thumb = want.thumb + o.c[20].go(0, soft, dt);
  }

  // How far head and body go along. Asked before the camera is placed.
  const lookAt = V(), freed = {};
  function lean(game, input) {
    const p = game.player, act = p.act, dt = dt0, s = { d: 0, f: 0, s: 0, pitch: 0, yaw: 0 };
    if (game.mode === "play" && (act?.kind === "loot" || act?.kind === "full" || act?.kind === "out")) {
      const t = act.kind === "full" ? full(act.t) : act.kind === "out" ? wayOut(act.t) : act.t, from = act.from, there = ease(0, 0.3, t) * (1 - ease(LOOT.grip + 0.04, 0.6, t)), sack = ease(0.5, 0.64, t) * (1 - ease(0.9, 1, t));
      const x = from.x - p.x, z = from.z - p.z, ahead = -sin(p.yaw) * x - cos(p.yaw) * z, aside = cos(p.yaw) * x - sin(p.yaw) * z, half = (plan?.name === act.item.name && plan.size) || sizes[act.item.name].size;
      s.d = -0.043 * there - 0.004 * sack; s.f = 0.026 * there * clamp((ahead - 0.02) / 0.05) + 0.004 * sack; s.s = clamp(aside * 0.35, -0.02, 0.02) * there;
      const toFood = atan2(half[1] * 0.6 + from.y - p.y - 0.13, max(0.05, ahead - 0.026)), toSack = -0.98;
      s.pitch = there * clamp(toFood - input.pitch, -0.42, 0.2) + sack * clamp(toSack - input.pitch, -0.43, 0.1);
      s.yaw = there * clamp(-atan2(aside, max(ahead, 0.05)) * 0.6, -0.25, 0.25) + sack * 0.36;
      if (act.kind === "loot") {
        const on = ease(0, 0.28, t) * (1 - ease(0.93, 1, t)) * (1 - ease(0.35, 0.9, abs(bodyYaw.off))), big = kindOf(half) !== "small", to = (big ? 0.4 : 0.8) * ease(0.44, 0.7, t), down = on * (1 - (big ? 0.25 : 0.4) * ease(0.42, 0.6, t));
        s.d = -0.04 * down; s.f = 0.022 * down * clamp((ahead - 0.02) / 0.05) * (big ? 0.3 : 1); s.s = clamp(aside * 0.35, -0.02, 0.02) * on * (1 - to) - (big ? 0.012 : 0.004) * ease(0.1, 0.4, t) * on;
        s.pitch = on * clamp(mix(toFood, atan2(M.y + 0.012, max(0.06, Math.hypot(M.x, M.z))), to) - input.pitch, -0.5, 0.2);
        s.yaw = on * mix(clamp(-atan2(aside, max(ahead, 0.05)) * 0.6, -0.25, 0.25), clamp(atan2(-M.x, -M.z) * 0.7, -0.3, 0.3), to);
        lean.calm = 1;
      }
    } else if (game.mode === "play" && act?.kind === "throw") {
      const t = act.t, sack = ease(0, 0.2, t) * (1 - ease(0.36, 0.55, t)), back = ease(0.42, 0.62, t) * (1 - ease(0.62, 0.8, t)), on = ease(0.64, 0.84, t) * (1 - ease(0.86, 1, t));
      s.pitch = sack * clamp(-0.6 - input.pitch, -0.36, 0) ; s.yaw = 0.2 * sack - 0.05 * back; s.f = -0.004 * back + 0.007 * on; s.d = -0.004 * on;
    } else if (game.mode === "play" && (act?.kind === "seize" || act?.kind === "lid")) {
      const t = act.t, there = ease(0, 0.5, t) * (1 - ease(0.72, 1, t)); s.d = -0.045 * there - 0.02 * ease(0.72, 1, t); s.f = 0.018 * there; s.pitch = there * clamp(-0.75 - input.pitch, -0.35, 0.1);
    }
    if (game.mode === "play" && p.climbing && !p.climbing.hop && p.climbing.to.y - p.climbing.from.y > 0.05) { const t = p.climbing.t; s.pitch = clamp(-0.55 - input.pitch, -0.34, 0) * ease(0.02, 0.25, t) * (1 - ease(0.6, 0.95, t)); }
    if (game.mode === "play" && p.carrying?.dragging) { const w = clamp(p.speed / 0.08), front = knob?.side > 0 ? 1 : 0; s.d = -0.02 * front - 0.006 * w * (0.5 + 0.5 * sin(2 * pace)); s.pitch = front * clamp(-0.72 - input.pitch, -0.2, 0) - 0.03 * w * (0.5 + 0.5 * sin(2 * pace)); s.f = -0.003 * w; }
    // His knees are already bent under a low ceiling. Don't spend
    // the standing reach's entire camera drop a second time.
    if (s.d < 0) s.d *= 1 - 0.95 * clamp(game.body.low);
    lean.calm = max(0, (lean.calm ?? 0) - dt / 0.8);
    for (const k in s) bend[k].go(s[k], (k === "pitch" || k === "yaw" ? 0.13 : 0.1) + 0.13 * ease(0, 0.6, lean.calm), dt);
    return { offset: lookAt.set(-sin(p.yaw) * bend.f.x + cos(p.yaw) * bend.s.x, bend.d.x, -cos(p.yaw) * bend.f.x - sin(p.yaw) * bend.s.x), pitch: bend.pitch.x, yaw: bend.yaw.x };
  }

  function update(dt, camera, game, clock, food) {
    dt0 = dt = max(1e-4, min(dt, 0.1)); time += dt;
    const p = game.player, act = game.mode === "play" ? p.act : null, turned = (x) => atan2(sin(x), cos(x));
    if (act?.kind === "loot") {
      if (bodyYaw.from === null || act.t < bodyYaw.t) bodyYaw.from = p.yaw;
      bodyYaw.t = act.t; bodyYaw.s.x += turned(bodyYaw.from - p.yaw - bodyYaw.s.x) * (1 - exp(-dt * 30)); bodyYaw.s.v = 0;
    } else (bodyYaw.from = null), (bodyYaw.s.x = turned(bodyYaw.s.x)), bodyYaw.s.go(0, 0.06, dt);
    bodyYaw.off = bodyYaw.s.x;
    const pack = api.inspector = api.stash?.forGame?.(game) ?? api.stash;
    const packs = !!pack?.open;
    const yaw = p.yaw + bodyYaw.off + (packs ? turned(pack.inspection.yaw - p.yaw) : 0);
    pace += p.speed * dt * 37; fear.go(p.fear, 0.5, dt); load.go(sackLoad(p), 0.4, dt);
    eye.copy(camera.position); bodyTurn.setFromAxisAngle(UP, yaw);
    if (game.mode === "caught") { camera.getWorldDirection(a); bodyTurn.setFromAxisAngle(UP, atan2(-a.x, -a.z)); }
    body.compose(eye, bodyTurn, V(1, 1, 1)); bodyBack.copy(body).invert(); bodyTurnBack.copy(bodyTurn).invert();
    feet = p.y - eye.y; if (feet > -0.05 || feet < -0.2) feet = clamp(feet, -0.2, -0.05);
    const low = clamp((0.165 + feet) / 0.08);
    layDown(game.body, yaw, clock, game.night?.hauling);
    bagArm.update(dt, rig, game.body, load.x, p.speed, pace);
    // ---- the sack: at his hip, or drawn round to the front and open
    // While his own inspector presents a piece the world planner would
    // solve a second set of grasps and displace the shoulders for a prop
    // that gets replaced in the very same step. Only plan one of the two.
    const inspecting = act?.kind === "out" && pack?.out?.act === act.item.name;
    const kind = inspecting ? null : act?.kind;
    // Known before he needs it: how everything here is shaped, and where the ham is held.
    if (!shapes.ready) { shapes.ready = true; for (const [name, o] of food) if (sizes[name] && !ARMS.has(name)) { shapes[name] = shapeOf(o); shapes[name].exact(shapes[name].mid); shapes[name].push(shapes[name].mid.clone(), 0, 0); if (name === "ham") planHam(name, food); if (!shapes[name]) continue; const s = shapes[name], r = s.size.length() / 2; for (let i = 0; i < 1500; i++) s.push(V(sin(i) * r, sin(i * 1.7) * r, sin(i * 2.3) * r).add(s.mid), 0.0012, 0.9); } }
    let open = 0, front = 0, spread = 0;
    bag.object.visible = game.body.hasSack;
    const purse = p.purse;
    const S = kind === "loot" || kind === "full" || kind === "out" ? { kind: kindOf(sizes[act.item.name].size), W: WAYS[kindOf(sizes[act.item.name].size)] } : null, su = S && (kind === "loot" ? act.t : kind === "full" ? full(act.t) : wayOut(act.t));
    if (S) (open = kind === "full" ? ease(0.18, 0.4, act.t) : opened(S, su)), (front = kind === "full" ? ease(0.1, 0.34, act.t) : drawn(S, su));
    // What goes in tells the sack where to be.
    const L = kind === "loot" && plan?.kind === kind && plan.name === act.item.name && plan.in ? sackFor(plan, act.t, tableOf(plan), feet) : null;
    if (kind === "loot") (open = L?.open ?? 0), (front = L?.front ?? 0);
    // One movement ends in one place only: here. Broken off, everything goes home at once; pressed on, the sack stays before him.
    if (plan?.kind === "loot" && plan.last < 0.84 && (kind !== "loot" || act.item.name !== plan.name)) (broken.left = 0.3), (kept.k = 0), (top.name = null);
    broken.left = game.mode === "play" && kind !== "loot" ? max(0, broken.left - dt) : 0;
    stay.x = kind === "loot" && purse.next && act.t > 0.8 ? 1 : kind && kind !== "loot" ? 0 : max(0, stay.x - dt / (kind ? 0.9 : 0.3));
    if (stay.x) (front = max(front, ease(0, 0.6, stay.x))), (open = max(open, 0.45 * ease(0, 0.7, stay.x)));
    if (kind === "throw") (open = 0.8 * ease(0.08, 0.2, act.t) * (1 - ease(0.46, 0.62, act.t))), (front = ease(0, 0.18, act.t) * (1 - ease(0.45, 0.65, act.t)));
    bagOpen.go(open, 0.07, dt); // It swells as the thing goes in, not after.
    bagFull.go(clamp(purse.filled + (kind === "loot" && !act.item.bagged ? (sizes[act.item.name].room ?? 0) / 8 * ease(0.6, 0.8, act.t) : 0)), 0.16, dt);
    // A full one is thick: it stands off from his hip and comes forward, where he sees it.
    const much = bagFull.x;
    M.set(-0.026, max(feet + 0.081, -0.095), -0.056); if (L) M.copy(L.M); else if (S) M.x = S.W.mouth.x, M.z = S.W.mouth.z - 0.034, M.y -= S.W.low; // held further off when it comes out or does not go in
    const support = motion.hold, swing = (1 - support * 0.7) * motion.wrist;
    hip.set(-0.064 + 0.0018 * support + 0.002 * motion.wave,
      feet + 0.09 - 0.006 * much - 0.042 * low + 0.006 * support + 0.0016 * (1 - support) * cos(2 * pace),
      -0.036 - 0.012 * ease(0.45, 1, much) + 0.016 * support + 0.004 * swing);
    // Motion has already measured the bearing for this pose. In that
    // case collect the pressure planes without writing a new target.
    bag.fit(api.attach ? null : hip, body, p, pack?.walls, much, low, pack?.beside);
    // Lying full before him it stays thick, sags slowly and is dragged round, it does not snap shut.
    const slow = broken.left ? 0.045 : S ? 0.08 : 0.6;
    lays.go(S && kind !== "full" ? front : 0, slow, dt); wide.go(L ? L.wide * open : kind === "out" ? S.W.wide * open : 0, 0.07, dt); deepBy.go(L ? (L.long ? L.long / (0.093 * (1 + GROW * clamp(much))) - 1 : L.deep) : kind === "out" ? S.W.deep * open : 0, slow, dt); if (L || kind === "out") laid.slerp(q1.setFromUnitVectors(V(0, -1, 0), L?.way ?? S.W.way), lays.x < 0.03 ? 1 : 1 - exp(-dt / 0.045)); // from one thing to the next it turns, it does not flip
    const sackAt = bagAt.go(hip.clone().lerp(M, front), broken.left ? 0.05 : kind ? 0.075 : mix(0.09, 0.3, clamp(lays.x * 1.5)), dt, V());
    bagArm.lower(sackAt, feet);
    const sway = sways(sackAt.clone().applyMatrix4(body), much, (1 - clamp(lays.x)) * (1 - 0.7 * clamp(bagOpen.x)), pace, p.speed, dt);
    M.copy(sackAt);
    // ---- what they do
    let key = "rest", out = null;
    const inArms = p.carrying && ARMS.has(p.carrying.name) && game.mode === "play" ? p.carrying.name : null;
    const lowering = settle(game, food, dt);
    task.vessel = null;
    if (inspecting) plan = null;
    else if (kind) {
      // The rules show one and the same object for every movement: a new one starts over.
      if (plan?.kind !== kind || plan.name !== act.item.name || act.t < plan.last) {
        plan = kind === "loot" || kind === "full" ? taking(game, act, food) : kind === "out" ? planLoot(game, act, food) : kind === "lid" || (kind === "seize" && ARMS.has(act.item.name)) ? { start: { L: copy(left.now), R: copy(right.now) } } : kind === "throw" ? planThrow(act, food) : { knob: planHam(act.item.name, food), start: { L: copy(left.now), R: copy(right.now) } };
        (plan.id = kind + time), (plan.kind = kind), (plan.name = act.item.name);
      }
      plan.last = act.t; key = plan.id;
    } else if (inArms) (plan = null), (key = "hold");
    else if (p.climbing && !p.climbing.hop && game.mode === "play") {
      if (plan?.kind !== "climb" || p.climbing.t < plan.last) (plan = planClimb(p.climbing)), (plan.kind = "climb"), (plan.id = "climb" + time);
      plan.last = p.climbing.t;
      key = plan.id;
    } else { plan = null; if (game.mode === "play" && !p.carrying) ahead(game, food); }
    let inside = null;
    // What he has just put in goes on filling the cloth, and that sags round it slowly, wherever the sack goes.
    const layNow = () => q1.identity().slerp(laid, clamp(lays.x)).clone(), keep = (F, shape) => { const back = layNow().invert(); Object.assign(kept, { k: 1, shape, p: F.p.clone().sub(sackAt).applyQuaternion(back), q: back.multiply(F.q) }); };
    const still = () => { kept.k = max(0, kept.k - dt / (kind ? 0.3 : 1.3)); const now = layNow(); const at = new Matrix4().compose(kept.p.clone().applyQuaternion(now).add(sackAt).applyMatrix4(body), bodyTurn.clone().multiply(now).multiply(kept.q), V(1, 1, 1)); return { shape: kept.shape, toWorld: at, toShape: at.clone().invert(), k: ease(0, 1, kept.k) }; };
    // What lies on top looks out of the open sack, and below it the largest of the others: so he
    // sees how full it is. Shifted, the top goes down and the next one comes up.
    const show = (name, F) => { const o = food.get(name); o.visible = true; o.scale.setScalar(1); o.position.copy(F.p).applyMatrix4(body); o.quaternion.copy(bodyTurn).multiply(F.q); o.updateMatrix(); return { shape: shapes[name], toWorld: o.matrix.clone(), toShape: o.matrix.clone().invert() }; };
    const onTopNow = () => {
      const last = p.bag.at(-1), open = clamp((bagOpen.x - 0.35) / 0.4);
      if (!last || !(kind === "full" || (!kind && top.name)) || open <= 0) { top.name = null; return null; }
      if (!top.name || purse.turned < 0.2) { if (!top.name) top.up = 0; top.name = last.name; }
      top.up = min(1, top.up + dt / 0.3);
      const name = top.name, dug = top.dug.go(purse.turned > 0.2 ? 1 : 0, 0.12, dt), sink = 0.05 * (1 - open) + 0.06 * (1 - ease(0, 1, top.up)), bulk = (n) => sizes[n].size.reduce((a, b) => a * b), others = p.bag.filter((i) => i.name !== name && food.get(i.name)).sort((a, b) => bulk(b.name) - bulk(a.name));
      if (!food.get(name)) return null;
      const F = onTop(shapes[name], sackAt, purse.filled, dug, sink), upper = show(name, F); let most = upper;
      if (others.length) { const base = show(others[0].name, onTop(shapes[others[0].name], sackAt, purse.filled, 0, sink + Math.min(0.024, 1.7 * reach(shapes[name], F.q, WAYS.small.way)))); if (bulk(others[0].name) > bulk(name)) most = base; }
      return { ...most, k: 0.9 * open };
    };
    const drawSack = (F) => {
      const world = F && food.get(plan.name);
      // Taken by the rules, but still to be seen in the sack until that closes.
      const lies = (kind === "loot" && act.item.bagged && bagOpen.x > 0.3) || (kind === "out" && act.item.bagged);
      if (F && world && (act.item.inHand || lies)) {
        world.visible = true;
        world.position.copy(F.p).applyMatrix4(body); world.quaternion.copy(bodyTurn).multiply(F.q); world.scale.setScalar(F.s);
        const k = kind === "full" ? 0 : kind === "loot" ? hugs(plan, act.t) : tight(plan, su);
        if (k > 0) { world.updateMatrix(); inside = { shape: plan.shape, toWorld: world.matrix.clone(), toShape: world.matrix.clone().invert(), k }; }
      }
      // Out of sight it still fills the cloth until the hands are off it.
      else if (kind === "loot" && F && act.item.bagged) { world.position.copy(F.p).applyMatrix4(body); world.quaternion.copy(bodyTurn).multiply(F.q); world.updateMatrix(); inside = { shape: plan.shape, toWorld: world.matrix.clone(), toShape: world.matrix.clone().invert(), k: hugs(plan, act.t) }; }
      if (kind === "loot" && inside && act.item.bagged && F) keep(F, inside.shape); else if (kept.k > 0) inside = still();
      const upper = onTopNow();
      if (upper) inside = upper;
      const w = (x, y, z) => bagArm.strap(rig, body, x, y, z), neck = bag.hem(-2.3, V()).lerp(sackAt.clone().add(V(0.006, -0.005, 0.006)).applyMatrix4(body), 1 - clamp(bagOpen.x));
      bag.update({ inspection: packs || pack?.unfolded ? pack.inspection : null, load: clamp(p.motionLoad ?? p.load),
        open: clamp(bagOpen.x), full: clamp(bagFull.x), grow: 1 + GROW * clamp(bagFull.x), wide: wide.x, deep: deepBy.x, lay: lays.x > 0.001 ? bodyTurn.clone().multiply(q1.identity().slerp(laid, clamp(lays.x))).multiply(bodyTurnBack) : null, at: sackAt.clone().applyMatrix4(body), yaw: atan2(2 * (bodyTurn.w * bodyTurn.y), 1 - 2 * bodyTurn.y ** 2) + around, lean: sway, dt, floor: p.y, inside, strap: [w(2.2, -2.4, 2.4), w(1.45, -3.6, -0.55), w(-0.2, -5.7, -1.05), w(-1.9, -7.4, -0.75).lerp(neck, 0.35), null] });
    };
    if (kind === "loot") { const F = foodAt(plan, act.t); drawSack(F); out = stowing(plan, act.t, F, L ?? sackFor(plan, act.t, tableOf(plan), feet)); }
    else if (kind === "out") { plan.out = true; plan.kindOfAct = kind; const F = foodAt(plan, su); drawSack(F); out = loot(plan, su); }
    else if (kind === "throw") { drawSack(null); out = toss(plan, act.t); if (act.item.inHand) { const o = food.get(act.item.name), F = out.food; o.position.copy(F.p).applyMatrix4(body); o.quaternion.copy(bodyTurn).multiply(F.q); o.scale.setScalar(1); } }
    else if (kind === "full") {
      plan.kindOfAct = kind; const u = full(act.t), F = foodAt(plan, u), o = food.get(plan.name);
      drawSack(null); out = loot(plan, u);
      o.position.copy(F.p).applyMatrix4(body); o.quaternion.copy(bodyTurn).multiply(F.q); o.scale.setScalar(F.s);
    } else drawSack(null);
    // Out of his hand it does not jump to where the rules have it.
    for (const it of game.items) {
      const o = food.get(it.name); if (!o) continue;
      if (it.inHand) { freed[it.name] = { p: o.position.clone(), q: o.quaternion.clone(), on: true }; continue; }
      const l = freed[it.name]; if (!l) continue;
      if (it.bagged || it.home) { delete freed[it.name]; continue; }
      if (l.on) (l.on = false), l.p.sub(o.position), l.q.multiply(o.quaternion.clone().invert()), (l.t = 0);
      l.t += dt; const e = 1 - ease(0, 0.18, l.t); if (e <= 0) { delete freed[it.name]; continue; }
      o.position.addScaledVector(l.p, e); o.quaternion.premultiply(h.identity().slerp(l.q, e));
    }
    // Packed items stay at the scale of their grid, including idle inspection.
    for (const it of game.items) if (!it.inHand && !(it.bagged && (kind || packs))) { const o = food.get(it.name); if (o && o.scale.x !== 1) o.scale.setScalar(min(1, o.scale.x + dt * 2)); }
    // The end of the bone comes up with his hand.
    const ham = p.carrying?.dragging ? p.carrying : kind === "seize" ? act.item : null;
    hamRise.go(p.carrying?.dragging ? 0.2 + 0.045 * sin(2 * pace) * clamp(p.speed / 0.08) : 0, 0.22, dt);
    const lying = ham ?? game.items.find((i) => i.dragging && !i.home);
    if (lying?.name === "ham" && hamRise.x > 0.001 && !lying.home) { const o = food.get(lying.name); o.quaternion.multiply(turn(V(0, 1, 0), 0.05 * sin(pace) * clamp(p.speed / 0.08) * hamRise.x * 5)).multiply(turn(V(0, 0, 1), hamRise.x)); o.position.y += 0.02 * hamRise.x; }
    // In both arms: the hands stay at its sides, whichever way it lay.
    const arms = kind === "lid" || (kind === "seize" && ARMS.has(act.item.name))
      ? act.item.name : kind ? null : inArms ?? lowering?.name;
    if (arms) {
      const o = food.get(arms), grips = sides(arms, food, both);
      // The handles are the near arc of the actual pot. Its tilt
      // travels in the yaw frame of the goods, even during a turn.
      const q = new Quaternion();
      if (o.userData.lean) {
        const room = bodyTurnBack.clone().multiply(o.quaternion);
        q.copy(room).multiply(o.userData.lean).multiply(room.invert());
      }
      const F = { p: toBody(o.position.clone()), q, s: 1 };
      const off = lowering ? ease(0.805, 1, lowering.t) : 0;
      key = "hold";
      vessel.at.copy(o.position);
      vessel.name = arms;
      vessel.open = kind === "lid";
      vessel.down = lowering?.t ?? 0;
      vessel.press = vessel.open ? 0.42 * ease(0.14, 0.3, act.t) * (1 - ease(0.48, 0.6, act.t))
        : (kind ? ease(0.52, 0.73, act.t) : 1) * (1 - off);
      vessel.weight = sizes[arms].weight;
      task.vessel = vessel;
      if (vessel.open) {
        F.lid = o.userData.lid;
        out = dish.open(plan, p, F, act.t);
      } else {
        out = {};
        for (const hand of both)
          out[hand.s] = dish.palms(hand, grips[hand.s], F, plan, act?.t, off, arms === "pie");
      }
    } else if (kind === "seize") {
      planHam(act.item.name, food);
      knob.side = 1; const t = act.t, k = onKnob(food.get(act.item.name)), e = ease(0.02, 0.52, t), S = plan.start.R;
      k.p.y += 0.008 * (1 - ease(0.35, 0.52, t));
      const go = { p: S.p.clone().lerp(k.p, e), q: S.q.clone().slerp(k.q, ease(0.06, 0.5, t)), curl: S.curl, thumb: S.thumb };
      out = { R: shaped(shaped(go, FINGERS.open, ease(0.05, 0.4, t)), k, (i, j) => ease(0.5 + 0.02 * i, 0.68 + 0.012 * i, t)), L: seizeLeft(t, food.get(act.item.name)) };
    } else if (p.carrying?.dragging && game.mode === "play") {
      // Backwards with both hands, or walking off with it behind him in one.
      planHam(p.carrying.name, food);
      const o = food.get(p.carrying.name), ahead = V(-1, 0, 0).applyQuaternion(turnOf(o)).dot(V(-sin(yaw), 0, -cos(yaw)));
      if (ahead > 0.35) knob.side = 1; else if (ahead < -0.05) knob.side = -1;
      const held = onKnob(o);
      // Gone over an edge, the thing stays behind: he lets go of it.
      if (held.p.distanceTo(cm(2.35, -3.9, 0.9)) < (o.userData.end ? 0.14 : 0.1)) (key = "drag" + knob.side), (out = { R: held, L: knob.side > 0 ? onKnob(o, left) : restPose(left, p) });
    }
    else if (key.startsWith("climb")) out = climb(plan, clamp(p.climbing.t));
    else if (game.mode === "caught") { key = "caught"; out = {}; for (const hand of both) { const k = hand.k, w = 0.4 * sin(time * 9 + k); out[hand.s] = pose(cm(k * (2.6 + 0.3 * w), -4.9 + 0.5 * w, -3.9), V(-k * 0.3, -0.12, -1), V(-k * 0.2, -1, 0.1), hand, w > 0 ? FINGERS.flat : FINGERS.flat); } }
    // Optional support on the left tape, with the normal rest pose and
    // the existing arm blend taking over when he needs his hand for work.
    const idle = (hand) => {
      const r = restPose(hand, p);
      if (api.attach || hand !== left || !bag.object.visible || game.mode !== "play") return r;
      const bearing = restOnTape(hand, r, bag.grip, pose, V, toBody, FINGERS, between);
      return between(bearing, r, ease(.21, .64, fear.x));
    };
    // Both fists hold the mouth open, left and right. For what lies under the mouse the right one lets go and reaches down.
    if (inspecting || (packs && !act)) {
      if (inspecting) pack.put(), delete freed[act.item.name];
      const grip = { pose, V, toBody, fingers: FINGERS, between, shaped, tuck, onFood, bodyTurnBack, rest: idle };
      const take = hand => reachAcross(pack, hand, graspRim(pack, bag, hand, grip), grip);
      out = { R: take(right), L: take(left) };
      key = "pack";
    } else if (pack?.raised && !act && !p.climbing && !p.carrying) {
      // The match is as long as his forearm: he holds it like a torch.
      const up = pack.raised, axis = V(-0.16, 1, -0.24 + 0.02 * sin(clock * 1.7)).normalize(), r = pose(V(), V(-0.3, 0.12, -1), V(-0.95, 0.05, 0.28), right, FINGERS.fist), at = V(0.04, -0.07 - 0.05 * (1 - up), -0.115).add(V(0.0015 * sin(clock * 1.3), 0.0012 * sin(clock * 2.1), 0));
      r.p.copy(at).sub(right.palm.clone().applyQuaternion(r.q)); out = { ...(out ?? {}), L: out?.L ?? copy(left.now), R: between(copy(right.now), r, up) }; key = "fire";
      const o = food.get("match"); if (pack.holdsFire) { const q = new Quaternion().setFromUnitVectors(V(1, 0, 0), axis), F = at.clone().add(r.q ? V(0.002, 0, -0.006) : V()).sub(V(-0.024, 0.0035, 0).applyQuaternion(q)); o.position.copy(F).applyMatrix4(body); o.quaternion.copy(bodyTurn).multiply(q); o.visible = true; o.scale.setScalar(1); }
    }
    // Lying at home and getting up, see src/title/title.js.
    const posed = api.pose?.({ pose, V, toBody, fingers: FINGERS, between, left, right, rest: (hand) => restPose(hand, p), feet });
    if (posed) { out = posed; key = "title"; if (posed.lift) bagAt.set(posed.lift); }
    // The shirt hangs from his shoulders; bent over, it bends with him.
    set("trunk", h.copy(bodyTurn).multiply(turn(V(1, 0, 0), 5 * bend.d.x)), packs ? b.set(0, -0.03, 0.12 * clamp(pack.open * 2)).applyQuaternion(bodyTurn).add(eye) : eye);
    pending = !!rig && !api.tight && key !== "pack" && key !== "title" && game.mode !== "caught";
    task.pull = key.startsWith("drag") || !!act?.item?.dragging;
    task.lower = motion.lower;
    task.hold = key === "rest" && game.body.hasSack ? motion.hold : 0;
    task.size = sizes[act?.item?.name]?.size;
    task.fraction = kind === "full" ? su : undefined;
    task.light = key === "fire" ? pack.raised : 0;
    for (const hand of both) {
      const want = out?.[hand.s] ?? (key === "rest" ? idle(hand) : restPose(hand, p)), own = key === "drag-1" && hand === left ? "rest" : key;
      // Dragging: the shoulders work, a haul at every step.
      if (key.startsWith("drag") && out?.[hand.s]) { const haul = 0.5 + 0.5 * sin(2 * pace + 0.4 * hand.k), work = clamp(p.speed / 0.05); hand.load = mix(hand.load, 0.45 + 0.5 * haul * work, 1 - exp(-dt * 8)); hand.ahead.lerp(V(0, -0.004 - 0.003 * haul * work, 0.005 * haul * work), 1 - exp(-dt * 8)); }
      else if (task.vessel) {
        const demand = vessel.weight * vessel.press * (hand === left && arms === "honey" ? 1.5 : 1);
        hand.load = mix(hand.load, demand, 1 - exp(-dt * 22));
        hand.ahead.multiplyScalar(exp(-dt * 16));
      }
      else if (kind !== "loot") hand.ahead.multiplyScalar(exp(-dt * 9)), (hand.load *= exp(-dt * 9));
      follow(hand, own, want, dt);
      // A little unrest in free air, none on a thing.
      const held = kind === "loot" ? ease(0.27, 0.32, act.t) : key.startsWith("drag") || key.startsWith("climb") || key === "hold" ? 1 : 0, sh = (0.00007 + 0.0002 * fear.x * fear.x) * (1 - held), w = { ...hand.now, p: hand.now.p.clone().add(V(sh * shake(time, hand.k), sh * shake(time * 1.1, hand.k + 2), 0)) };
      hand.want = w;
      hand.contact = own === "rest" ? hand === left ? task.hold : 0 : held || out?.[hand.s] ? 1 : 0;
      hand.target.p.copy(w.p).applyMatrix4(body);
      hand.target.q.copy(bodyTurn).multiply(w.q);
      if (!pending) {
        hand.limb.reset();
        putArm(hand, w, dt);
      }
    }
  }
  for (const hand of both) Object.assign(hand.now, copy(restPose(hand, { speed: 0 })));
  const api = { object: root, tuck, update, lean, hands: { left, right }, bones: pos, turns: q, state: () => ({ plan, shapes, body, knob, thought: early && { name: early.name, all: early.total, longest: early.cost, left: early.todo.length } }), bagHem: bag.hem, shoulders: () => [pos.arm1_L, pos.arm1_R], yaw: () => 2 * atan2(bodyTurn.y, bodyTurn.w) };
  api.tapeGrip = bag.grip;
  api.wear = (pose) => { if (bag.object.visible) bag.wear(pose); };
  root.userData.hands = api;
  api.attach = attach;
  api.task = task;
  return api;
}
