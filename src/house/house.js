// The house around the kitchen: loads rooms, shows only what is in sight, and lends
// each room the lamps that can reach it. Every room has a layer of its own, so that
// the eye and each lamp can see different rooms in the same scene.
import { seams } from "./seams.js";
import { HOLE } from "../title/wall.js";
import fills from "./fills.json";
import light from "../walls/light.json";
import { FILL } from "../home.js";
import * as T from "three";
import { bytes, picture } from "../asset.js";
import { asset, loadAll } from "../render/load.js";
import { AREAS, LAMP } from "../layout.js";
import { roomMaterial, shared } from "../room/material.js";
import { roomMaterial as wayMaterial } from "../walls/material.js";
import home from "../walls/light.json";
import { CRACKS } from "../walls/plan.js";
import { OPENINGS } from "../night/openings.js";
import { cells, look, sides, touches, where } from "./see.js";

export const LAYER = { kitchen: 1, hall: 2, pantry: 3, bedroom: 4, walls: 5 }, WARM = 30, SHADE = 8;
const NO_SHADOW = ["floor", "earth", "ash", "small", "misc", "plank", "ember"];
const NEXT = { kitchen: ["hall", "walls"], hall: ["kitchen", "pantry", "bedroom", "walls"], pantry: ["hall", "walls"], bedroom: ["hall", "walls"], walls: ["kitchen", "hall", "pantry", "bedroom"] };
const bits = (rooms) => { let mask = 1; for (const r of rooms) mask |= 1 << LAYER[r]; return mask; };

// The cracks one looks through from inside the walls, as openings between the way and the room.
const SLITS = Object.entries(CRACKS).flatMap(([room, list]) => list.map((c) => {
  const [a, b] = { kitchen: [1.9, 2.2], hall: [-2.3, -2.1], bedroom: [0.6, 0.85], pantry: [1.05, 1.4] }[room], mid = c.x ?? c.z, across = [mid - c.w / 2, mid + c.w / 2];
  return { name: "slit", rooms: ["walls", room], x: c.x === undefined ? [a, b] : across, z: c.x === undefined ? across : [a, b], low: c.y - c.h / 2, height: c.y + c.h / 2 };
}));

// files: { hall: ["hall.glb.gz", ...], ... }, as the build script lists them.
export function createHouse({ renderer, scene, camera, kitchen, fire, candle, files, envSize = 64 }) {
  const all = cells([...AREAS, ...SLITS, HOLE]), rooms = new Map(), parts = {}, food = kitchen.food;
  const state = { seen: new Map([["kitchen", 0]]), stops: 0, room: "kitchen", rooms, parts, longest: 0, lampOn: 1, burrow: new T.Vector2(1, 1), stopsMore: 0 };

  // ---- Four lamps, always. Another number of them would mean other shaders.
  const spot = (color, near, far) => {
    const l = new T.SpotLight(color, 0, far * 1.05, 1.31, 0.35, 2);
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.camera.near = near;
    l.shadow.camera.far = far;
    l.shadow.bias = -0.0008;
    l.shadow.normalBias = 0.004;
    l.shadow.radius = 4;
    scene.add(l, l.target);
    return l;
  };
  // Beyond the end of its shadow map a lamp would shine through walls.
  fire.shadow.camera.far = 9;
  candle.shadow.camera.far = 6;
  const hall = spot(new T.Color(1, 0.5, 0.2), 0.05, 7), carried = spot(new T.Color(1, 0.55, 0.22), 0.05, 5);
  carried.penumbra = 1; // no edge of a cone on the walls beside him
  hall.position.set(LAMP.x, LAMP.y, LAMP.z);
  hall.target.position.set(LAMP.x - 0.6, 0, LAMP.z - 0.35);
  const lamps = [fire, candle, hall, carried].map((light) => ({ light, reach: new Set(), rooms: [], fixed: light !== carried }));
  for (const { light } of lamps) light.shadow.autoUpdate = false, light.layers.enableAll();
  const reaches = Object.fromEntries(Object.keys(LAYER).map((n) => [n, n === "kitchen" ? shared.uReach : { value: new T.Vector4() }]));
  const flicker = { fire: shared.uFire, candle: shared.uCandle, hall: { value: 1 }, none: { value: 1 }, home: { value: 1 } };
  let hallPower = 0.5;

  const m = new T.Matrix4(), v = new T.Vector3();
  function reach(lamp) {
    const { light } = lamp, eye = light.shadow.camera;
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    light.shadow.updateMatrices(light);
    lamp.reach = new Set(look(all, light.position.toArray(), sides(m.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).elements), light.distance || eye.far).keys());
    eye.layers.mask = bits(lamp.reach) | (bits(lamp.reach) & ~1) << SHADE;
  }

  // ---- Rooms
  // One plain mesh throws the shadows of a whole room, see next/rooms/finish.mjs. Only
  // the lamps see its layer.
  const plain = new T.MeshBasicMaterial({ side: T.DoubleSide });
  function enter(name, object, reachOf, data) {
    const room = { name, object, data, reach: reachOf, env: null, ready: false, middle: data.probe };
    const shade = object.children.find((o) => o.name === "shadow");
    object.traverse((o) => o.layers.set(LAYER[name]));
    for (const o of object.children) if (o.userData.of) o.layers.set(LAYER[o.userData.of]), delete o.userData.pieces;
    if (shade) {
      for (const o of object.children) if (!o.userData.moves) o.castShadow = false;
      shade.material = plain;
      delete shade.userData.pieces;
      shade.castShadow = true;
      shade.layers.set(LAYER[name] + SHADE);
    }
    // See next/rooms/finish.mjs: a mesh is sorted into pieces, and only those in sight are drawn.
    room.pieces = object.children.filter((o) => o.userData.pieces).map((mesh) => {
      const list = Float32Array.from(mesh.userData.pieces), whole = [{ start: 0, count: mesh.geometry.index.count, materialIndex: 0 }];
      mesh.material = [mesh.material];
      mesh.geometry.groups = whole;
      return { mesh, list, whole };
    });
    rooms.set(name, room);
    return room;
  }
  // Light as plain numbers, measured by next/whole/fills.py. A room shows its light pictures
  // stronger or weaker than the kitchen does, and these have to follow.
  const louder = (name, fill) => { const u = lifts.get(name); return u ? fill.map((c, i) => c.map((v) => v * (i ? u.still : u.lamp))) : fill; }, lifts = new Map();
  const ringOf = (name) => [0, 1].map((i) => [0, 1, 2].map((c) => (fills.collars[name][0].fill[i][c] + (fills.collars[name][1] ?? fills.collars[name][0]).fill[i][c]) / 2));
  const rings = [];
  seams("kitchen", kitchen.object);
  enter("kitchen", kitchen.object, shared.uReach, { eye: 0, probe: [-0.3, 1.0, 0.25], fill: kitchen.fill }).ready = true;

  async function fetchRoom(name, step) {
    const list = files[name], file = (end) => list.find((f) => f === name + end), kind = (f) => (f.endsWith("webp") ? "image/webp" : "image/png");
    const pictures = async (names) => {
      const maps = await loadAll(names.map((f) => picture(name + "/" + f, kind(f))));
      for (const map of maps) await step(() => renderer.initTexture(map));
      return maps;
    };
    const data = JSON.parse(new TextDecoder().decode(bytes(name + "/" + name + ".json")));
    const model = await asset(bytes(`${name}/${name}.glb.gz`)), meals = file("-food.glb.gz") && (await asset(bytes(`${name}/${name}-food.glb.gz`)));
    const sets = { ...kitchen.maps };
    for (const [set, { grain = 0, relief = 1 }] of Object.entries(data.sets ?? {})) {
      const [map, shape] = await loadAll([`-${set}-color.webp`, `-${set}-shape.webp`].map((end) => picture(name + "/" + name + end, "image/webp")));
      map.colorSpace = T.SRGBColorSpace;
      for (const t of [map, shape]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; await step(() => renderer.initTexture(t)); }
      sets[set] = { map, shape, grain, relief };
    }
    const has = ["lamp", "still"].filter((k) => file(`-light-${k}.webp`)), light = Object.fromEntries((await pictures(has.map((k) => `${name}-light-${k}.webp`))).map((map, i) => [has[i], map]));
    const L = data.light ?? {}, from = L.lamp?.from ?? L.still?.from ?? [0.3, 0.75, -1.5];
    if (data.lamps?.hall) {
      const h = data.lamps.hall;
      hall.position.set(...h.at); hall.target.position.set(...h.aim); hall.angle = Math.min(1.31, h.angle ?? 1.31); hall.color.setRGB(...h.color); hallPower = h.intensity;
    }
    // A room may have been baked with a weaker or stronger hall lamp than the hall now has.
    const baked = L.lamp?.follows === "hall" && data.bakedWith?.lamp?.intensity, more = baked ? hallPower / baked : 1;
    lifts.set(name, { lamp: ((L.lamp?.lift ?? 2.6) / 2.6) * more, still: (L.still?.lift ?? 3.2) / 3.2 });
    const u = {
      uFireLight: { value: light.lamp ?? dark }, uColdLight: { value: light.still ?? dark }, uTops: { value: new T.Vector2((L.lamp?.top ?? 0) * more, L.still?.top ?? 0) },
      uLift: { value: new T.Vector2(L.lamp?.lift ?? 2.6, L.still?.lift ?? 3.2) }, uFire: flicker[L.lamp?.follows ?? "none"], uToward: { value: new T.Vector3(...from) }, uReach: reaches[name],
      uWinAt: { value: new T.Vector4(...OPENINGS[name][0]) }, uWinTo: { value: new T.Vector3(...OPENINGS[name][1]).normalize() }, uStill: shared.uStill, uDay: shared.uDay,
    };
    if (data.ways) Object.assign(u, { uStill: { value: state.burrow }, uTime: shared.uTime, uGrain: shared.uGrain, uGlow: shared.uGlow, uCandle: flicker.home, uCarried: shared.uCarried, uCarriedLight: shared.uCarriedLight, uFlame: { value: new T.Vector3(...home.candle.at) } });
    seams(name, model);
    const object = new T.Group();
    for (const mesh of [...model.children]) {
      if (mesh.name === "shadow") { object.add(mesh); continue; }
      let [set, tag, part] = (mesh.userData.name ?? mesh.name).split(".");
      if (data.ways) {
        set = set.split("-")[1];
        if (set.startsWith("collar_")) {
          // The ragged plaster round a hole stands in the light of the room it looks into.
          const of = (mesh.userData.of = set.slice(7));
          mesh.material = roomMaterial({ ...sets.plaster, fill: ringOf(of), light: { uReach: reaches[of] } });
          if (of !== "kitchen") rings.push([of, mesh.material]);
          mesh.receiveShadow = true;
          object.add(mesh);
          continue;
        }
      }
      if (!sets[set]) throw Error(`${name}: no material set "${set}"`);
      mesh.material = (data.ways ? wayMaterial : roomMaterial)({ ...sets[set], light: u });
      mesh.castShadow = tag !== "flat" && !NO_SHADOW.includes(set);
      mesh.receiveShadow = true;
      if (tag === "move") (parts[part] = mesh), (mesh.userData.moves = true);
      object.add(mesh);
    }
    object.updateMatrixWorld(true);
    const [lo, hi] = data.box, room = enter(name, object, u.uReach, { eye: 0, fill: name === "walls" ? FILL : louder(name, fills.rooms[name]), ...data, probe: data.probe ?? [(lo[0] + hi[0]) / 2, Math.min(0.8, hi[1] / 2), (lo[2] + hi[2]) / 2] });
    for (const [key, { at, turn = 0, fill }] of Object.entries(data.food ?? {})) {
      const piece = new T.Group(), mesh = meals.children.find((c) => (c.userData.name ?? c.name).split(".")[0] === key), set = (mesh.userData.name ?? "").split(".")[1] ?? "food";
      mesh.material = roomMaterial({ ...sets[set], fill });
      mesh.castShadow = mesh.receiveShadow = mesh.userData.moves = piece.userData.moves = true;
      piece.name = key; piece.add(mesh); piece.position.set(...at); piece.rotation.y = turn;
      food.set(key, piece); scene.add(piece);
      follow(piece, at[0], at[1], at[2]);
    }
    // One mesh a frame goes to the graphics card, drawn once where nobody sees it.
    // Its layer is what makes it be drawn, the lamps stay as they are.
    for (const mesh of [...object.children]) await step(() => {
      mesh.layers.enable(WARM);
      object.visible = true; scene.add(object);
      warmEye.position.set((lo[0] + hi[0]) / 2, hi[1] / 2, (lo[2] + hi[2]) / 2); warmEye.updateMatrixWorld();
      const culled = mesh.frustumCulled; mesh.frustumCulled = false;
      draw(small, warmEye);
      object.visible = false;
      mesh.frustumCulled = culled; mesh.layers.disable(WARM);
    });
    for (const lamp of lamps) if (lamp.fixed) await step(() => reach(lamp));
    if (envSize) await step(() => (room.env = surroundings(room)));
    for (const [of, { userData: { fill: f } }] of rings) if (lifts.has(of)) { const [a, b] = louder(of, ringOf(of)); f.uFillFire.value.set(...a), f.uFillCold.value.set(...b); }
    room.ready = true;
    return room;
  }
  const dark = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  dark.needsUpdate = true;
  const small = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, depthTexture: new T.DepthTexture(16, 16) }), warmEye = new T.PerspectiveCamera(150, 1, 0.01, 20);
  warmEye.layers.set(WARM);
  function draw(target, eye) {
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(before);
  }

  // ---- What moves takes its soft light from the room it is in. In a doorway, between
  // two walls, there is little of it: there one room's light is exchanged for the other's.
  let maker = null;
  function surroundings(room) {
    const cube = new T.WebGLCubeRenderTarget(envSize, { type: T.HalfFloatType }), eye = new T.CubeCamera(0.02, 9, cube);
    eye.position.set(...room.middle);
    eye.layers.set(LAYER[room.name]);
    // The room as it is with its lamps burning, whatever they do right now.
    const now = lamps.map(({ light }) => light.intensity), full = [kitchen.lamps.fire.intensity, kitchen.lamps.candle.intensity, hallPower, 0];
    lamps.forEach((l, i) => { l.light.intensity = full[i]; l.light.shadow.needsUpdate = !l.light.shadow.map || (full[i] > 0 && l.reach.has(room.name)); });
    lend();
    const shown = room.object.visible;
    room.object.visible = true;
    for (const p of room.pieces) p.mesh.geometry.groups = p.whole;
    scene.add(eye);
    eye.update(renderer, scene);
    scene.remove(eye);
    room.object.visible = shown;
    lamps.forEach((l, i) => (l.light.intensity = now[i]));
    const env = (maker ??= new T.PMREMGenerator(renderer)).fromCubemap(cube.texture);
    cube.dispose();
    return env;
  }
  function traveller(object, strength) {
    const skins = new Set();
    object.traverse((o) => o.material && [].concat(o.material).forEach((c) => skins.add(c)));
    const wear = (name) => { for (const c of skins) c.envMap = rooms.get(name).env.texture; };
    let now = "kitchen", t = 1;
    wear(now);
    for (const c of skins) (c.envMapIntensity = strength), (c.needsUpdate = true);
    return { go(name, dt) {
      const change = name !== now && rooms.get(name)?.env, before = t;
      t = change ? Math.max(0, t - dt / 0.35) : Math.min(1, t + dt / 0.5);
      if (change && t === 0) wear((now = name));
      if (t !== before) for (const c of skins) c.envMapIntensity = strength * (0.35 + 0.65 * t * t * (3 - 2 * t));
    } };
  }

  // ---- Work for between the frames. Before the start all of it is done at once.
  const queue = [];
  let hurry = true;
  const step = (work) => hurry ? Promise.resolve(work()) : new Promise((yes, no) => queue.push(() => { try { yes(work()); } catch (e) { no(e); } }));
  function some(ms) {
    const t = performance.now();
    // At most one heavy thing a frame: what it costs the graphics card shows only later.
    while (queue.length && performance.now() - t < ms) { queue.shift()(); break; }
    state.longest = Math.max(state.longest, performance.now() - t);
  }

  // ---- Every frame
  const roomAt = (x, y, z) => { const c = where(all, [x, y, z]); return (c.find((c) => c.rooms.length === 1) ?? c[0]).rooms[0]; };
  // Things that move belong to the rooms their body reaches into.
  function follow(object, x, y, z, r = 0.1) {
    const at = object.userData.at ??= [x, y, z];
    if (Math.hypot(at[0] - x, at[1] - y, at[2] - z) > 0.001) (object.userData.at = [x, y, z]), bodies.set(object, 30);
    const names = new Set(where(all, [x, y, z], r).flatMap((c) => c.rooms)), mask = bits(names) & ~1;
    if (object.userData.mask === mask) return;
    object.userData.mask = mask;
    object.traverse((o) => o.layers && !o.isLight && (o.layers.mask = mask));
  }
  // Carried things have no light picture. Two plain numbers stand in for it, and they change with the
  // room; as long as a thing lies where it was baked it keeps its own.
  // at: where it lay when the light was measured. shine: how much of the room it mirrors.
  function carry(object, name, at, shine = 0) {
    const own = [];
    object.traverse((o) => { const f = o.material?.userData.fill; if (f) (f.uReach = { value: new T.Vector4(1, 1, 1, 1) }), (f.uStill = { value: new T.Vector2(1, 1) }), own.push(f); });
    object.userData.lit = { own, first: own[0] && [own[0].uFillFire.value.clone(), own[0].uFillCold.value.clone()], from: at ? new T.Vector3(...at) : object.position.clone(), spot: fills.spots[name], home: light.store[name]?.fill ?? FILL, shine, room: null };
    if (shine) object.traverse((o) => { if (o.material) (o.material.envMap = rooms.get("kitchen").env.texture), (o.material.envMapIntensity = shine), (o.material.needsUpdate = true); });
  }
  const warm = new T.Vector3(), cold = new T.Vector3();
  function shade(object, dt) {
    const l = object.userData.lit;
    if (!l?.own.length) return;
    const { x, y, z } = object.position, name = roomAt(x, y + 0.03, z), fill = rooms.get(name)?.data.fill;
    const set = (f) => (warm.set(...f[0]), cold.set(...f[1]));
    if (object.userData.home) set(l.home), cold.multiplyScalar(state.burrow.y).addScaledVector(shared.uDay.value, 0.012);
    else if (l.from.distanceTo(object.position) < 0.02) if (l.spot) set(louder(name, l.spot)); else warm.copy(l.first[0]), cold.copy(l.first[1]);
    else if (fill) warm.set(...fill[0]), cold.set(...fill[1]);
    const k = l.room === null ? 1 : 1 - Math.exp(-dt * 5), env = rooms.get(name)?.env;
    if (l.shine && env && name !== l.room) object.traverse((o) => { if (o.material) o.material.envMap = env.texture; });
    l.room = name;
    for (const f of l.own) f.uReach.value.copy(reaches[name].value), f.uFillFire.value.lerp(warm, k), f.uFillCold.value.lerp(cold, k), object.userData.home ? f.uStill.value.set(1, 1) : f.uStill.value.copy(shared.uStill.value);
  }
  function lend() {
    for (const room of rooms.values()) room.reach.value.set(...lamps.map((l) => (l.reach.has(room.name) ? 1 : 0)));
  }
  let clock = 0, odd = false;
  const bodies = new Map(); // who moved lately, and for how many pictures more that counts
  Object.assign(state, {
    scene, lamps, hall, carried, flicker, reach, carry, shade, follow, roomAt, traveller, some, look: (eye, planes) => look(all, eye, planes),
    // Rooms that must be there before the first picture, then the rest while he plays.
    async load(first, rest = []) {
      for (const lamp of lamps) if (lamp.fixed) reach(lamp);
      lend();
      if (envSize) rooms.get("kitchen").env ??= surroundings(rooms.get("kitchen"));
      await Promise.all(first.filter((n) => files[n]).map((n) => fetchRoom(n, step)));
      state.rest = (async () => { for (const n of rest) if (files[n] && !rooms.has(n)) await fetchRoom(n, step); })();
    },
    calm: () => (hurry = false),
    // power: how bright the walker's lamp is, 0 without him.
    update(dt, power = 0) {
      clock += dt;
      camera.updateMatrixWorld();
      const eye = camera.position, seen = look(all, eye.toArray(), sides(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements));
      state.seen = seen;
      camera.layers.mask = bits(seen.keys());
      for (const [name, room] of rooms) room.object.visible = room.ready, room.object.renderOrder = seen.get(name) ?? 9;
      for (const [name, ways] of seen.ways) for (const { mesh, list } of rooms.get(name)?.pieces ?? []) {
        const groups = []; let last = null;
        for (let i = 0; i < list.length; i += 8) {
          if (!touches(ways, list, i + 2)) continue;
          // A small gap costs less than another call.
          if (last && list[i] - last.start - last.count < 1500) last.count = list[i] + list[i + 1] - last.start;
          else groups.push((last = { start: list[i], count: list[i + 1], materialIndex: 0 }));
        }
        mesh.geometry.groups = groups;
      }
      hall.intensity = rooms.has("hall") ? hallPower * flicker.hall.value * (state.lampOn ? 1 : 0) : 0;
      carried.intensity = power;
      shared.uCarried.value.copy(carried.position);
      shared.uCarriedLight.value.set(carried.color.r, carried.color.g, carried.color.b).multiplyScalar(0.3 * power);
      if (power) reach(lamps[3]); else lamps[3].reach.clear();
      lend();
      hall.shadow.radius = carried.shadow.radius = 4 + (Math.round(clock * 60) % 16) / 16;
      // An eye takes long to get used to the dark and is quick to shut out light.
      const name = (state.room = roomAt(eye.x, eye.y, eye.z)), want = rooms.get(name)?.data.eye ?? 0;
      // A shadow map is only drawn again when it can be seen. Fire and candle
      // seen from outside the kitchen, and the walker's lamp from afar, take turns, one picture each; the lamp on the wall waits until somebody moves in its light.
      odd = !odd;
      lamps.forEach((l, i) => {
        let due = l.light.intensity > 0 && [...l.reach].some((r) => seen.has(r)) && ((i < 2 ? name === "kitchen" : l.light === carried && eye.distanceTo(l.light.position) < 2) || odd === (i % 2 > 0) || !l.drawn);
        if (due && l.light === hall && l.drawn === rooms.size) due = l.reach.has(name) && name !== "kitchen" || [...bodies.keys()].some((b) => b.userData.mask & l.light.shadow.camera.layers.mask & ~1);
        if (due) l.drawn = [...rooms.values()].filter((r) => r.ready).length;
        l.light.shadow.needsUpdate = due;
      });
      for (const [b, n] of bodies) n > 1 ? bodies.set(b, n - 1) : bodies.delete(b);
      state.stops += (want - state.stops) * (1 - Math.exp(-dt * (want > state.stops ? 0.4 : 1.8)));
      some(1.5);
    },
  });
  return state;
}
