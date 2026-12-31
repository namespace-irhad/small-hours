// The precious and the useful things: how they look, and in his nook; the sack held open before him and
// the heap in it; the thread that hangs from an edge and the burning match. What is where say the
// rules (stash/stash.blood), here it is only drawn. The models: models/things.py.
import { Box3, BufferAttribute, Group, MathUtils, SRGBColorSpace, Vector3 } from "three";
import { FORM, KEPT, RAIL, THINGS, TRAY } from "../stash/list.js";
import { BOXES, WALLS } from "./layout.js";
import { contents, travelling } from "./character/contents.js";
import { space } from "./character/space.js";
import { asset, loadAll } from "./render/load.js";
import { roomMaterial, shared } from "./room/material.js";
import { candleFlame } from "./room/fire.js";
import model from "../assets/stash/things.glb.gz";
import foodModel from "../assets/stash/food2.glb.gz";
import foodColor from "../assets/stash/food2-color.webp";
import foodShape from "../assets/stash/food2-shape.webp";
import color from "../assets/stash/things-color.webp";
import shape from "../assets/stash/things-shape.webp";

const FILL = [[0.004, 0.0015, 0.0004], [0.006, 0.005, 0.006]], { min, max, sin, cos, PI } = Math;
export const SHINE = { ring: 1.6, coin: 1.3, thimble: 1.6, key: 0.9, watch: 1.4, needle: 1.4, marble: 1.2, button: 0.5 };

const neutral = (g) => { const n = g.attributes.position.count, c = new Float32Array(n * 4).fill(Math.SQRT1_2); g.setAttribute("color", new BufferAttribute(c, 4)); if (!g.attributes.uv1) g.setAttribute("uv1", new BufferAttribute(new Float32Array(n * 2), 2)); return g; };
export async function loadThings() {
  const [meshes, better, [map, relief, map2, relief2]] = await Promise.all([asset(model), asset(foodModel), loadAll([color, shape, foodColor, foodShape], false)]), all = new Map();
  map.colorSpace = map2.colorSpace = SRGBColorSpace;
  map.anisotropy = relief.anisotropy = map2.anisotropy = relief2.anisotropy = 8;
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
const slow = (from, to, dt, time) => from + (to - from) * (1 - Math.exp(-dt / time));
export function createStash({ things, scene, food, house, hands, input }) {
  const { rail, tray, line, knot } = things.extra, lines = [], flame = candleFlame();
  // Bent over the sack his own arms get the little light that the cloth throws back.
  const back = { value: new Vector3() }, seen = new Set();
  hands.object.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (!seen.has(m)) { seen.add(m); const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s) => (old.call(m, s), (s.uniforms.uBack = back), (s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uBack;").replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse = max(reflectedLight.indirectDiffuse, diffuseColor.rgb * uBack * (.55 + .45 * normal.z));\n#include <aomap_fragment>"))); m.customProgramCacheKey = () => key + "-near"; m.needsUpdate = true; } });
  for (let i = 0; i < 9; i++) { const l = line.clone(); lines.push(l); }
  const own = [rail, tray, knot, ...lines];
  for (const o of own) (o.visible = false), scene.add(o), o.traverse((k) => (k.userData.moves = true));
  flame.object.visible = false;
  scene.add(flame.object);
  rail.position.set(...RAIL); tray.position.set(...TRAY); tray.rotation.y = 0.04;
  for (const o of [rail, tray]) (o.visible = true), (o.userData.home = true);

  const v = new Vector3(), w = new Vector3(), facing = new Vector3(0, 0, -1);
  const camp = (c) => c.position.z > 2.1 && c.position.x > 0;
  const walls = [...BOXES, ...WALLS], search = space(walls), trips = new WeakMap();
  let borrowed = null, now = 0;
  const state = contents(food, input, (p, of) => {
    const loose = [];
    for (const [name, o] of food) {
      const q = o.position;
      if (!o.visible || state.near.includes(o) || !FORM[name]) continue;
      if (q.y <= p.y - .03 || q.y >= p.y + .12 || Math.abs(q.x - p.x) >= .6 || Math.abs(q.z - p.z) >= .6) continue;
      const { size } = of(name, o);
      loose.push({ x: q.x, z: q.z, r: max(size.x, size.z) * .4 });
    }
    return search(p, p.yaw, .17, loose);
  });
  hands.stash = state;
  return Object.assign(state, {
    things, own, walls, homely: [],
    // Optional travelling inspectors. Index by the actual journey, not by
    // a global player, so the companion keeps a separate rig and camera.
    travelling(root, controls, g, props, adapters) {
      const pack = travelling(controls, g, props, adapters);
      trips.set(g, pack);
      root.add(pack.nest);
      return pack;
    },
    forGame(g) { return trips.get(g) ?? state; },
    settleIn() { for (const o of own) house.carry(o, o.name, [0, -9, 0], o === rail ? .4 : 0); },
    update(dt, game, clock) {
      now = clock;
      facing.set(-sin(p0(game)), 0, -cos(p0(game)));
      state.arrangeAt(dt, game, clock);
      const k = game.keep;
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
      // look() runs before place(). Sample the rule on this very frame.
      state.aimAt(camera, game, dt);
    },
    light(dt) {
      for (const o of own) if (o.visible) house.follow(o, o.position.x, o.position.y + 0.02, o.position.z, 0.05), house.shade(o, dt);
      // Preserve the room's highlights. Set a floor for the narrow strip
      // of light reflected off the linen. Let it fall away with the hands
      // before the item is handed back to its normal world lighting.
      if (state.open) for (const o of state.near) {
        const over = state.out?.m === o ? 1 - MathUtils.smoothstep(state.out.phase, .42, .84) : 1;
        const k = .057 * state.open * over;
        for (const f of o.userData.lit?.own ?? []) {
          const c = f.uFillCold.value;
          c.set(max(c.x, k), max(c.y, k * .86), max(c.z, k * .72));
        }
      }
      // His own shelf he knows by heart: candlelight thrown back from the earth walls.
      for (const o of [rail, tray, ...state.homely]) for (const f of o.userData.lit?.own ?? []) { const c = f.uFillCold.value; c.set(max(c.x, 0.03), max(c.y, 0.016), max(c.z, 0.007)); }
      state.homely.length = 0;
      back.value.set(0.075, 0.062, 0.05).multiplyScalar(state.open); if (state.raised > 0) back.value.set(0.34, 0.165, 0.06).multiplyScalar(state.raised * state.fire); // the match before him shines on his hand
      if (state.fire > 0) {
        flame.object.layers.mask = ~0;
        shared.uCarried.value.copy(state.flame); shared.uCarriedLight.value.set(1, 0.52, 0.2).multiplyScalar((borrowed ? 0.35 : 1.6) * state.fire);
        house.rooms.get(house.room)?.reach.value.setW(1);
      }
    },
    // Where his things lie at home.
    store(o, name) { const s = KEPT[name]; if (!s) return false; state.homely.push(o); o.position.set(...s[0]); o.rotation.set(...s[1], "YXZ"); return true; },
  });
}
