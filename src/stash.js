// The precious and the useful things: how they look, and in his nook; the sack held open before him and
// the heap in it; the thread that hangs from an edge and the burning match. What is where say the
// rules (stash/stash.blood), here it is only drawn. The models: models/things.py.
import { Box3, BufferAttribute, Euler, Group, MathUtils, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import { FORM, KEPT, RAIL, THINGS, TRAY } from "../stash/list.js";
import { BOXES, WALLS } from "./layout.js";
import { linen } from "./sack-open.js";
import { createPile, SMALL } from "./pile.js";
import { settler } from "./settle.js";
import { asset, loadAll } from "./render/load.js";
import { roomMaterial, shared } from "./room/material.js";
import { candleFlame } from "./room/fire.js";
import model from "../assets/stash/things.glb.gz";
import sackModel from "../assets/stash/mouth.glb.gz";
import foodModel from "../assets/stash/food2.glb.gz";
import foodColor from "../assets/stash/food2-color.webp";
import foodShape from "../assets/stash/food2-shape.webp";
import linenColor from "../assets/sack/linen-color.webp";
import linenShape from "../assets/sack/linen-normal.webp";
import color from "../assets/stash/things-color.webp";
import shape from "../assets/stash/things-shape.webp";

const FILL = [[0.004, 0.0015, 0.0004], [0.006, 0.005, 0.006]], { min, max, hypot, sin, cos, PI } = Math;
export const SHINE = { ring: 1.6, coin: 1.3, thimble: 1.6, key: 0.9, watch: 1.4, needle: 1.4, marble: 1.2, button: 0.5 };

const neutral = (g) => { const n = g.attributes.position.count, c = new Float32Array(n * 4).fill(Math.SQRT1_2); g.setAttribute("color", new BufferAttribute(c, 4)); if (!g.attributes.uv1) g.setAttribute("uv1", new BufferAttribute(new Float32Array(n * 2), 2)); return g; };
export async function loadThings() {
  const [meshes, sack, better, [map, relief, map2, relief2, weave, weave2]] = await Promise.all([asset(model), asset(sackModel), asset(foodModel), loadAll([color, shape, foodColor, foodShape, linenColor, linenShape], false)]), all = new Map();
  map.colorSpace = map2.colorSpace = SRGBColorSpace;
  map.anisotropy = relief.anisotropy = map2.anisotropy = relief2.anisotropy = 8;
  weave.colorSpace = SRGBColorSpace; for (const t of [weave, weave2]) (t.wrapS = t.wrapT = RepeatWrapping), (t.anisotropy = 8);
  all.linen = { map: weave, normalMap: weave2 };
  const make = (name) => {
    const mesh = meshes.getObjectByName(name), group = new Group(), material = roomMaterial({ map, shape: relief, fill: FILL }), old = material.onBeforeCompile;
    neutral(mesh.geometry);
    if (name === "match") all.char = { value: 1 };
    material.normalScale.set(1, -1);
    // Which part of it is metal stands in the second picture place: nothing here has baked light.
    material.metalness = 1;
    material.onBeforeCompile = (s) => (old(s), (s.fragmentShader = s.fragmentShader.replace("#include <metalnessmap_fragment>", "float metalnessFactor = vLight.x;"))); 
    material.customProgramCacheKey = () => "thing";
    if (name === "match") { // burnt from the head downwards, red where it is just burning
      const plain = material.onBeforeCompile;
      material.onBeforeCompile = (s) => { plain(s); s.uniforms.uChar = all.char; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAlong;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlong = position.x;");
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAlong; uniform float uChar;").replace("diffuseColor.rgb *= vColor.rgb;", "diffuseColor.rgb *= vColor.rgb; float burnt = smoothstep(uChar - .004, uChar + .003, vAlong); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .011, .010), burnt);").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .16, .02) * exp(-pow((vAlong - uChar) / .0022, 2.)) * step(uChar, .5) * .9;"); };
      material.customProgramCacheKey = () => "thing-match";
    }
    mesh.material = material;
    mesh.castShadow = mesh.receiveShadow = true;
    group.name = name;
    group.add(mesh);
    group.traverse((o) => (o.userData.moves = true));
    return group;
  };
  for (const { name } of THINGS) all.set(name, make(name));
  all.extra = Object.fromEntries(["rail", "tray", "line", "knot"].map((n) => [n, make(n)]));
  all.mouth = sack.getObjectByName("mouth");
  all.bed = sack.getObjectByName("bed");
  // Loaf and wheel for the eye right above them, in the place of the older ones.
  all.dress = (food) => {
    for (const name of ["loaf", "wheel"]) {
      let old = null; food.get(name)?.traverse((o) => { if (o.isMesh) old ??= o; }); if (!old) continue;
      // The older one stands turned or scaled in its group: measured as it stands there, the new one is made for it.
      old.updateMatrix(); const before = old.material.userData.fill, a = new Box3().setFromBufferAttribute(old.geometry.attributes.position).applyMatrix4(old.matrix), g = neutral(better.getObjectByName(name).geometry), b = new Box3().setFromBufferAttribute(g.attributes.position), c = a.getCenter(new Vector3()).sub(b.getCenter(new Vector3()));
      g.translate(c.x, a.min.y - b.min.y, c.z); old.position.set(0, 0, 0); old.quaternion.identity(); old.scale.set(1, 1, 1);
      const m = roomMaterial({ map: map2, shape: relief2, fill: [before.uFillFire.value.toArray(), before.uFillCold.value.toArray()] }); m.normalScale.set(1, -1);
      old.geometry = g; old.material = m;
    }
  };
  return all;
}

const BURNS = 11, p0 = (game) => game.player.yaw; // BURNS as in stash.blood
const slow = (from, to, dt, time) => from + (to - from) * (1 - Math.exp(-dt / time)), box = new Box3(), size = new Vector3(), e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), v = new Vector3(), w = new Vector3(), UP = new Vector3(0, 1, 0);
export function createStash({ things, scene, food, house, hands, input }) {
  const { rail, tray, line, knot } = things.extra, lines = [], flame = candleFlame();
  // The same cloth as the sack at his side.
  const cloth = things.linen;
  const nest = new Group(), bed = linen(things.bed, cloth, roomMaterial, FILL), pile = createPile(food);
  nest.add(linen(things.mouth, cloth, roomMaterial, FILL), bed);
  nest.name = "nest";
  // Bent over the sack his own arms get the little light that the cloth throws back.
  const back = { value: new Vector3() }, seen = new Set();
  hands.object.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (!seen.has(m)) { seen.add(m); const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s) => (old.call(m, s), (s.uniforms.uBack = back), (s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uBack;").replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse = max(reflectedLight.indirectDiffuse, diffuseColor.rgb * uBack * (.55 + .45 * normal.z));\n#include <aomap_fragment>"))); m.customProgramCacheKey = () => key + "-near"; m.needsUpdate = true; } });
  for (let i = 0; i < 9; i++) { const l = line.clone(); lines.push(l); }
  const own = [nest, rail, tray, knot, ...lines];
  for (const o of own) (o.visible = false), scene.add(o), o.traverse((k) => (k.userData.moves = true));
  flame.object.visible = false;
  scene.add(flame.object);
  rail.position.set(...RAIL); tray.position.set(...TRAY); tray.rotation.y = 0.04;
  for (const o of [rail, tray]) (o.visible = true), (o.userData.home = true);

  const state = { open: 0, hand: new Vector3(), left: new Vector3(), right: new Vector3(), at: new Vector3(), yaw: 0, over: null, reach: 0, on: false, near: [], homely: [], pick: -1 }, right = new Vector3(), ahead = new Vector3();
  const known = {}, facing = new Vector3(0, 0, -1), camp = (c) => c.position.z > 2.1 && c.position.x > 0;
  let borrowed = null, now = 0;
  function of(name, o) {
    if (known[name]) return known[name];
    const p = o.position.clone(), r = o.quaternion.clone(), s = o.visible; const k0 = o.scale.x; o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.setScalar(1); o.updateMatrixWorld(true);
    box.makeEmpty(); o.traverse((k) => { if (k.geometry) { k.geometry.computeBoundingBox(); box.union(new Box3().copy(k.geometry.boundingBox).applyMatrix4(k.matrixWorld)); } });
    o.position.copy(p); o.quaternion.copy(r); o.scale.setScalar(k0); o.visible = s; box.getSize(size);
    const c = box.getCenter(new Vector3());
    return (known[name] = { mid: new Vector3(c.x, box.min.y, c.z), size: size.clone() });
  }
  // A free piece of ground before him, see settle.js. Without one he does not open it.
  const search = settler([...BOXES, ...WALLS]); let found = null;
  const loose = (p) => { const l = []; for (const [n, o] of food) if (o.visible && !state.near.includes(o) && o.position.y > p.y - 0.03 && o.position.y < p.y + 0.12 && Math.abs(o.position.x - p.x) < 0.6 && Math.abs(o.position.z - p.z) < 0.6 && FORM[n]) l.push({ x: o.position.x, z: o.position.z, r: Math.max(of(n, o).size.x, of(n, o).size.z) * 0.4 }); return l; };
  function settle(p) {
    const r = found; found = null; if (!r) return;
    state.yaw = r.yaw; state.roof = r.roof; state.at.set(r.x, r.y, r.z);
    right.set(cos(r.yaw), 0, -sin(r.yaw)); ahead.set(-sin(r.yaw), 0, -cos(r.yaw));
  }
  // Metres from the middle of the mouth, to the right and ahead, into the house.
  const into = (to, x, y, z) => to.copy(state.at).addScaledVector(right, x).addScaledVector(ahead, z).setY(state.at.y + y);
  const RIM = 0.092, WALL = 0.071;

  return Object.assign(state, {
    things, known, own, nest,
    // Once the rooms are there: what shines needs their picture.
    settleIn() { for (const o of own) house.carry(o, o.name, [0, -9, 0], o === rail ? 0.4 : 0); },
    // So much is in it now that the heap need not be made when he opens it.
    ready(names) { pile(names); },
    // Is there room for it where he stands? Asked before he puts it down.
    room: (p) => !!(found = search(p, p.yaw, 0.17, loose(p))),
    // The thing between his hands on its way out, at the share a.t of the movement.
    lift(a) {
      const o = state.out, m = food.get(o.act), t = a.t, u = min(1, max(0, (t - 0.14) / 0.7)), S = MathUtils.smoothstep, k = SMALL + (1 - SMALL) * S(u, 0.15, 0.9), over = state.at.y + RIM + 0.014 + o.half, go = S(u, 0.25, 0.92), up = S(u, 0, 0.5), down = S(u, 0.58, 1);
      const c = w.set(a.from.x, a.from.y + o.half, a.from.z), y = o.c.y + (max(over, o.c.y) - o.c.y) * up; c.y = y + (c.y - y) * down; c.x = o.c.x + (c.x - o.c.x) * go; c.z = o.c.z + (c.z - o.c.z) * go; c.addScaledVector(ahead, 0.03 * sin(PI * go));
      const r = q.copy(o.q).slerp(q2.setFromAxisAngle(UP, a.turn ?? a.from.turn ?? 0), S(u, 0.1, 0.85));
      if (t < 0.86) { m.position.copy(c).sub(v.copy(o.mid).multiplyScalar(k).applyQuaternion(r)); m.quaternion.copy(r); m.scale.setScalar(k); m.visible = true; state.near.push(m); o.last = { p: m.position.clone(), q: r.clone(), s: k }; } else o.last = null;
      // The right hand on top of it, the left at its side if it is a big one.
      state.reach = t < 0.86 ? max(state.reach, S(t, 0, 0.12)) : 1 - S(t, 0.86, 1); state.both = o.both ? S(u, 0, 0.2) * (1 - S(t, 0.84, 0.98)) : 0;
      state.hand.copy(o.grip).lerp(v.copy(right).multiplyScalar(o.wide * 0.45).setY(o.half * 0.75), S(u, 0.1, 0.6)).add(c); state.other = (state.other ?? new Vector3()).copy(c).addScaledVector(right, -o.wide * 0.8 * k).addScaledVector(ahead, -o.wide * 0.3 * k).setY(c.y + o.half * 0.3);
    },
    // The same place once more, after the hands have had their say.
    put() { const l = state.out?.last, m = l && food.get(state.out.act); if (m) m.position.copy(l.p), m.quaternion.copy(l.q), m.scale.setScalar(l.s), (m.visible = true); },
    // Before everything is lit. True while the sack lies open before him.
    update(dt, game, clock) {
      now = clock; facing.set(-sin(p0(game)), 0, -cos(p0(game)));
      const k = game.keep, p = game.player, name = (i) => game.items[i]?.name;
      if (k.open > 0 && !state.on) (found ??= search(p, p.yaw, 0.17, loose(p))), settle(p), (state.shown = null);
      state.on = k.open > 0 && game.mode === "play";
      // He turns to where it stands, so that his arms come from the right side.
      if (state.on) input.yaw += Math.atan2(sin(state.yaw - input.yaw), cos(state.yaw - input.yaw)) * (1 - Math.exp(-dt / 0.08));
      const t = state.on ? k.open : 0, s = (state.open = MathUtils.smoothstep(t, 0, 1)), wide = MathUtils.smoothstep(t, 0.45, 1);
      for (const o of state.near) o.scale.setScalar(1);
      state.near.length = 0;
      nest.visible = t > 0.35;
      if (state.on) {
        // Round from his left side, low over the ground, then the mouth goes open.
        const swing = 1 - MathUtils.smoothstep(t, 0.2, 0.85);
        into(nest.position, -0.075 * swing, 0.03 * swing + 0.018 * sin(PI * s) * swing, -0.07 * swing); nest.rotation.set(0.35 * swing, state.yaw + 0.9 * swing, 0.3 * swing, "YXZ");
        nest.scale.set(0.42 + 0.58 * wide, 0.86 + 0.14 * wide, 0.5 + 0.5 * wide); nest.updateMatrixWorld();
        const names = p.bag.filter((i) => p.act?.item !== i && food.get(i.name)).map((i) => i.name), heap = pile(names);
        // Full is up to the edge. The bottom comes up as far as that needs.
        const rags = state.at.y < 0.02 && state.at.z > 2.38 && state.at.x > 0.35 && state.at.x < 1.05, goal = max(rags ? 0.02 : 0.004, 0.012 + (RIM - 0.012) * min(1.06, p.purse.filled) - heap.high); state.bed = state.shown === null || state.shown === undefined ? goal : slow(state.bed, goal, dt, 0.12); state.shown = names.length;
        bed.position.y = state.bed; bed.visible = true;
        if (t > 0.5) for (const i of heap.list) {
          const o = food.get(i.name), was = (state.lies ??= {})[i.name], to = v.set(i.x, state.bed + i.y, i.z);
          // One is gone from below them: the others sink, they do not jump.
          const at = was && was.on ? was : (state.lies[i.name] = { p: to.clone(), q: i.q.clone(), on: true }); if (was) { const e = 1 - Math.exp(-dt / 0.09); at.p.lerp(to, e); at.q.slerp(i.q, e); }
          o.position.copy(at.p).applyMatrix4(nest.matrixWorld); o.quaternion.copy(nest.quaternion).multiply(at.q); o.scale.setScalar(SMALL * (0.6 + 0.4 * wide)); o.visible = true; state.near.push(o);
        }
        for (const n in state.lies) if (!names.includes(n)) delete state.lies[n];
        // What comes out: up over the edge, round before him and down beside the sack.
        const a = p.act?.kind === "out" && food.has(p.act.item.name) ? p.act : null;
        if (a && state.out?.act !== a.item.name) {
          delete known[a.item.name]; const l = state.gone?.[a.item.name] ?? { p: new Vector3(0, state.bed + 0.03, 0), q: new Quaternion() }, k = of(a.item.name, food.get(a.item.name)), mid = k.mid.clone().setY(k.mid.y + k.size.y / 2), c = l.p.clone().add(v.copy(mid).multiplyScalar(SMALL).applyQuaternion(l.q)).applyMatrix4(nest.matrixWorld);
          state.out = { act: a.item.name, mid, c, q: nest.quaternion.clone().multiply(l.q), grip: state.reach > 0.3 ? state.hand.clone().sub(c) : new Vector3(0, k.size.y * SMALL * 0.4, 0), half: k.size.y / 2, wide: max(k.size.x, k.size.z) / 2, both: max(k.size.x, k.size.z) > 0.1 };
        } else if (!a) state.out = null;
        state.gone = { ...state.lies };
        // What lies under his hand, and that is what he reaches for.
        const x = input.handX, z = input.handY, under = t > 0.8 && !p.act ? heap.at(x, -z) : null; state.pick = under ? game.items.findIndex((i) => i.name === under.name) : -1; state.over = under?.name ?? null;
        state.reach = slow(state.reach, under ? 1 : 0, dt, 0.07); if (under) into(w, under.x, state.bed + under.y, -under.z), state.hand.lerp(w, state.reach < 0.1 ? 1 : 1 - Math.exp(-dt / 0.05));
        v.set(-WALL, RIM + 0.008, 0).applyMatrix4(nest.matrixWorld), state.left.copy(v); v.set(WALL, RIM + 0.008, 0).applyMatrix4(nest.matrixWorld), state.right.copy(v);
        if (state.out) this.lift(a); else state.both = 0;
        if (!under && !state.out && state.reach < 0.02) state.hand.copy(state.right);
      } else (state.lies = {}), (state.pick = -1), (state.over = null), (state.reach = 0);
      // The thread at its edge.
      const long = k.line.y - k.foot, down = k.lineOn && long > 0;
      knot.visible = down;
      if (down) knot.position.set(k.line.x, k.line.y + 0.001, k.line.z);
      lines.forEach((l, i) => {
        const y = i * 0.1; if (!(l.visible = down && y < long)) return;
        const part = min(0.1, long - y), sway = (h) => 0.004 * sin(clock * 0.9 + h * 5) * h;
        l.position.set(k.line.x + sway(y), k.foot + y, k.line.z + sway(y + 1) - sway(1)); l.scale.set(1, part / 0.1, 1); l.rotation.y = i * 0.2;
      });
      // The match.
      flame.object.visible = k.flare > 0;
      if (k.flare > 0) {
        // It burns down the stick. In his hand it stands up before him.
        const m = food.get("match"), { place, kind } = flame.object.geometry.attributes, up = min(1, (BURNS - k.flare) * 7, k.flare * 1.4) * (0.9 + 0.35 * MathUtils.smoothstep(k.flare, BURNS - 0.5, BURNS)), along = 0.041 - 0.046 * (1 - k.flare / BURNS);
        things.char.value = along; state.holdsFire = !!game.items.find((i) => i.name === "match").inHand;
        v.set(along, 0.003, 0).applyQuaternion(m.quaternion).add(m.position);
        place.array.set([v.x, v.y - 0.004, v.z, 0.03 * up]); kind.array[1] = 0.05 * up; place.needsUpdate = kind.needsUpdate = true;
        flame.update(clock * 1.7); state.fire = up; state.flame = w.copy(v);
      } else (state.fire = 0), (state.holdsFire = false), (things.char.value = 1);
      state.raised = slow(state.raised ?? 0, state.holdsFire ? 1 : 0, dt, 0.09); if (state.raised < 0.01) state.raised = 0;
    },
    // The lamp of the candle on the table burns at the match while he is where that candle does not reach.
    lamp(candle) {
      const own = state.fire > 0 && house.room !== "kitchen" && !(house.room === "walls" && camp(candle));
      if (!own) return void (borrowed && ((candle.position.distanceTo(borrowed.set) < 1e-4) && (candle.position.copy(borrowed.at), candle.target.position.copy(borrowed.to), candle.color.copy(borrowed.color), (candle.shadow.camera.near = borrowed.near), candle.shadow.camera.updateProjectionMatrix(), (house.lamps[1].drawn = 0), house.reach(house.lamps[1])), (borrowed = null)));
      if (!borrowed) borrowed = { at: candle.position.clone(), to: candle.target.position.clone(), color: candle.color.clone(), near: candle.shadow.camera.near, set: new Vector3() };
      const flick = 1 + 0.08 * sin(now * 23) * sin(now * 7.1) + 0.06 * sin(now * 41);
      candle.position.copy(state.flame); candle.position.y += 0.006 + 0.002 * sin(now * 17); candle.position.x += 0.0015 * sin(now * 13); borrowed.set.copy(candle.position);
      candle.target.position.copy(candle.position).addScaledVector(facing, 1); candle.target.position.y -= 0.25; candle.color.setRGB(1, 0.5, 0.18); candle.intensity = 0.42 * state.fire * flick;
      if (candle.shadow.camera.near !== 0.012) (candle.shadow.camera.near = 0.012), candle.shadow.camera.updateProjectionMatrix();
      house.lamps[1].drawn = 0; house.reach(house.lamps[1]);
    },
    // Down on one knee and his head over the mouth.
    lean(camera, game, dt = 1 / 60) {
      // It does not go in: he shakes his head.
      const no = game?.player.purse.refused >= 0; if (no && !state.no) state.shake = 0.9; state.no = no; state.shake = max(0, (state.shake ?? 0) - dt);
      if (state.shake > 0) camera.rotateY(0.055 * sin((0.9 - state.shake) * 15) * Math.sin(PI * min(1, state.shake / 0.9)));
      if (!state.open) return;
      const s = state.open, tall = min(0.172, max(0.135, state.roof - 0.014));
      into(v, -0.004 + 0.0012 * sin(now * 1.1), tall + 0.0012 * sin(now * 1.7) - 0.022 * sin(PI * s), -0.074);
      camera.position.lerp(v, s);
      e.set(-0.93, state.yaw, 0, "YXZ"); camera.quaternion.slerp(q.setFromEuler(e), s);
    },
    light(dt) {
      for (const o of own) if (o.visible) house.follow(o, o.position.x, o.position.y + 0.02, o.position.z, 0.05), house.shade(o, dt);
      // Right before his eyes he makes out more in the dark than across a room.
      if (state.open) for (const o of [nest, ...state.near]) for (const f of o.userData.lit?.own ?? []) { const c = f.uFillCold.value, k = 0.045 * state.open; c.set(max(c.x, k), max(c.y, k * 0.86), max(c.z, k * 0.72)); }
      // His own shelf he knows by heart: candlelight thrown back from the earth walls.
      for (const o of [rail, tray, ...state.homely]) for (const f of o.userData.lit?.own ?? []) { const c = f.uFillCold.value; c.set(max(c.x, 0.03), max(c.y, 0.016), max(c.z, 0.007)); }
      state.homely.length = 0;
      back.value.set(0.075, 0.062, 0.05).multiplyScalar(state.open); if (state.raised > 0) back.value.set(0.34, 0.165, 0.06).multiplyScalar(state.raised * state.fire); // the match before him shines on his hand
      if (state.fire > 0) {
        flame.object.layers.mask = nest.layers.mask | ~0;
        shared.uCarried.value.copy(state.flame); shared.uCarriedLight.value.set(1, 0.52, 0.2).multiplyScalar((borrowed ? 0.35 : 1.6) * state.fire);
        house.rooms.get(house.room)?.reach.value.setW(1);
      }
    },
    // Where his things lie at home.
    store(o, name) { const s = KEPT[name]; if (!s) return false; state.homely.push(o); o.position.set(...s[0]); o.rotation.set(...s[1], "YXZ"); return true; },
  });
}
