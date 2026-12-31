// The first picture: he lies on his rug at home and looks through the hole at the one by the fire. The
// name is cut into the beam over it. The same four slats that hang there are held before his eyes when
// the game is stopped. Nothing here is drawn on the picture: all of it stands or hangs in his home.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector2, Vector3 } from "three";
import { asset } from "../render/load.js";
import { roomMaterial as wayMaterial } from "../walls/material.js";
import { roomMaterial } from "../room/material.js";
import candle from "../walls/light.json";
import fills from "../house/fills.json";
import model from "../../assets/title.glb.gz";
import { ways } from "./ways.js";

export const BED = { x: 0.76, z: 2.735, eye: 0.065, yaw: 0.10, pitch: 0.185, roll: 0.035 };
const HANG = [0.900, 0.197, 2.424], GAP = 0.031, REACH = 0.058, RISE = 2.6;
const ease = (a, b, x) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The candle stands under the beam and shines along it. That light is worked out from the flame itself,
// not from the lamp of the house, whose shadow picture is far too coarse for cuts of three millimetres.
function lit(material, lamp) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, lamp);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLampAt, uLampColor; uniform float uLampSoft;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        { vec3 way = uLampAt - vPlace; float off2 = dot(way, way); IncidentLight own; own.visible = true; own.direction = normalize((viewMatrix * vec4(way, 0.)).xyz);
          own.color = uLampColor / (off2 + uLampSoft); RE_Direct(own, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }`);
  };
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-lamp";
  return material;
}

export async function createTitle({ house, room, camera, scene, canvas, input, sound, picture, game, thief, begin, last }) {
  const parts = await asset(model), walls = house.rooms.get("walls"), some = walls.object.children.find((o) => /wood/.test(o.userData.name ?? o.name)), { uFillFire, uFillCold, uBaked, uGrainScale, ...light } = [some.material].flat()[0].userData.fill;
  const flame = new Vector3(...candle.candle.at), glow = new Vector3(...candle.candle.color).multiplyScalar(candle.candle.intensity);
  const lamp = (soft = 0.02) => ({ uLampAt: { value: flame.clone() }, uLampColor: { value: glow.clone() }, uLampSoft: { value: soft } });
  const home = lamp(), wood = (fill, own) => lit(wayMaterial({ ...room.maps.wood, fill, light }), own), DIM = [[0.0012, 0.0006, 0.0002], [0.020, 0.0072, 0.0024]];
  const slats = new Map(), keys = new Map(), hung = new Group(), near = new Group(), group = walls.object, mask = walls.object.children[0].layers.mask, looks = {
    beam: () => wood([[0.0010, 0.0005, 0.0002], [0.042, 0.0160, 0.0060]], home), wood: () => wood([[0.010, 0.0042, 0.0013], [0.016, 0.0062, 0.0024]], home), end: () => lit(wayMaterial({ ...room.maps.end, fill: DIM, light }), home),
    earth: () => lit(wayMaterial({ ...room.maps.earth, fill: [[0.020, 0.0086, 0.0027], [0.007, 0.0034, 0.0020]], light }), home),
    collar: () => roomMaterial({ ...room.maps.plaster, fill: fills.collars.kitchen[0].fill }),
  };
  const strings = [];
  let peg;
  for (const mesh of [...parts.children]) {
    const [kind, name] = mesh.name.split("-");
    mesh.receiveShadow = true;
    if (kind === "slat") {
      const own = lamp(0.02), one = { name, mesh: new Group(), own, wood: mesh, lift: 0, swing: 0, bright: 1 };
      mesh.material = wood(DIM, own);
      one.mesh.add(mesh);
      slats.set(name, one);
    } else if (kind === "peg") peg = mesh;
    else if (kind === "strings") strings.push(mesh), (mesh.material = wood(DIM, slats.get("sound")?.own ?? home));
    else if (kind === "key") keys.set(name, mesh), (mesh.material = wood(DIM, home)), (mesh.receiveShadow = false);
    else { mesh.material = looks[kind](); mesh.castShadow = kind !== "beam"; }
    if (["key", "beam", "wood", "end", "earth", "collar"].includes(kind)) group.add(mesh);
  }
  for (const [name, one] of slats) if (name === "sound" || name === "mouse") {
    one.peg = peg.clone();
    one.peg.material = wood(DIM, one.own);
    one.mesh.add(one.peg);
  }
  for (const s of strings) s.material = wood(DIM, slats.get("go").own), hung.add(s);
  for (const one of slats.values()) hung.add(one.mesh);
  scene.add(near);
  group.add(hung);
  for (const o of [group, near]) o.updateMatrixWorld(true);
  // The keys are laid onto the wood of the post beside the hole, point by point.
  const ray = new Raycaster(), at = new Vector3(), back = new Vector3(0, 0, -1);
  ray.layers.mask = -1;
  // Only the few triangles of that post: the whole wood of the ways would take a second.
  const face = new BufferGeometry(), post = [], corner = [0, 1, 2].map(() => new Vector3());
  for (const { geometry: g, matrix } of [some]) for (let i = 0; i < g.index.count; i += 3) {
    let on = true;
    for (let k = 0; k < 3 && on; k++) { corner[k].fromBufferAttribute(g.attributes.position, g.index.getX(i + k)).applyMatrix4(matrix); on = Math.abs(corner[k].x - 0.6) < 0.06 && corner[k].z > 2.2 && corner[k].z < 2.26; }
    if (on) for (const c of corner) post.push(c.x, c.y, c.z);
  }
  face.setAttribute("position", new BufferAttribute(new Float32Array(post), 3));
  const posts = [new Mesh(face, new MeshBasicMaterial({ side: DoubleSide }))];
  for (const mesh of keys.values()) {
    const p = mesh.geometry.attributes.position, free = new Float32Array(p.count * 3);
    let front = 2.2205;
    for (let i = 0; i < p.count; i++) {
      at.fromBufferAttribute(p, i).applyMatrix4(mesh.matrix);
      if (i % 3 === 0) { ray.set(new Vector3(0.6 + at.x, 0.185 + at.y, 2.26), back); ray.far = 0.06; const hit = ray.intersectObjects(posts, false)[0]; if (hit) front = hit.point.z; }
      free.set([0.6 + at.x, 0.185 + at.y, front + 0.0005], i * 3);
    }
    mesh.geometry.setAttribute("position", new BufferAttribute(free, 3));
    mesh.position.set(0, 0, 0); mesh.scale.setScalar(1); mesh.quaternion.identity(); mesh.updateMatrix(); mesh.geometry.computeBoundingSphere(); mesh.geometry.computeBoundingBox();
  }
  for (const o of [group, near]) o.traverse((c) => { if (!c.isMesh || c.layers.mask === 1) c.layers.mask = mask; });

  // ---- What he can choose
  const kept = ways(), order = ["go", "new", "sound", "mouse"];
  let mode = "lie", since = 0, still = 0, chosen = 0, drag = null, time = 0, shown = 0, wait = null, over = false, untouched = true; // untouched: the night the page began with has not been played
  // Lying there, GO ON (last night once more) hangs lowest: the picture before it has only the other three.
  const listed = () => (mode === "stop" ? order : last() ? ["new", "sound", "mouse", "go"] : ["new", "sound", "mouse"]);
  const values = { sound: kept.sound, mouse: kept.mouse };
  function set(name, v) {
    values[name] = kept[name] = MathUtils.clamp(v, 0, 1);
    if (name === "sound") sound.setVolume(values.sound ** 1.6 * 1.6);
    else input.speed = 0.0021 * 4 ** (values.mouse * 2 - 1);
    kept.save();
  }
  set("sound", values.sound); set("mouse", values.mouse);
  function hang(where) {
    (where === "near" ? near : group).add(hung);
    const list = listed();
    order.forEach((n) => (slats.get(n).mesh.visible = list.includes(n)));
    chosen = Math.min(chosen, list.length - 1);
    hung.scale.setScalar(1);
    if (where !== "near") hung.position.set(...HANG), hung.rotation.set(0, -0.3, 0);
  }
  hang("home");
  const grab = () => canvas.requestPointerLock?.()?.catch?.(() => {});
  function lie() {
    mode = "lie"; since = 0; chosen = 0;
    hang("home");
    for (const [name, mesh] of keys) mesh.visible = !kept.known[name];
    Object.assign(game.player, { x: BED.x, y: 0, z: BED.z });
    game.fresh = false;
    game.body.hasSack = false;
    Object.assign(game.body.sack, { x: 0.845, y: 0, z: 2.70 });
    input.yaw = BED.yaw; input.pitch = -0.02;
    // His eyes are used to the dark here from the first picture on.
    house.stops = walls.data.eye;
    picture.forget();
  }
  // The picture that stood in for all this while it was loading goes over into the real thing.
  const first = document.getElementById("first");
  function live() {
    sound.start(); // built now, under the picture. The browser lets it be heard from the first press on.
    if (!first) return;
    first.style.animation = "none";
    first.style.opacity = 0;
    setTimeout(() => first.remove(), 900);
  }
  function rise() {
    if (mode !== "lie") return;
    mode = "rise"; since = 0; untouched = false;
    sound.start();
    grab();
  }
  // For the tests, thief.begin(): he stands there already, with the sack.
  function skip() { if (mode === "lie" || mode === "rise") (mode = "play"), (since = 0), (game.body.hasSack = true); }
  function stop() { if (mode !== "play") return; mode = "stop"; since = 0; chosen = 0; hang("near"); document.exitPointerLock?.(); }
  function resume() { if (mode !== "stop") return; mode = "play"; since = 0; hang("home"); grab(); }
  function choose(name) {
    if (name === "go") return mode === "stop" ? resume() : (begin("last"), lie(), rise());
    if (name !== "new") return;
    if (mode === "lie") { if (!untouched) begin("new"), lie(); return rise(); }
    begin("new"); lie(); rise();
  }
  const turn = (name, by) => (name === "sound" || name === "mouse") && set(name, values[name] + by);

  // ---- Mouse and keys
  const aim = new Vector2(), box = new Vector3(), inv = new Matrix4();
  function under(e) {
    aim.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(aim, camera); ray.far = 9;
    const list = listed().map((n) => slats.get(n)), hit = ray.intersectObjects(list.map((s) => s.wood), false)[0];
    return hit && { one: list.find((s) => s.wood === hit.object), x: box.copy(hit.point).applyMatrix4(inv.copy(hit.object.parent.matrixWorld).invert()).x };
  }
  const open = () => mode === "lie" || mode === "stop";
  addEventListener("pointermove", (e) => {
    if (!open()) return;
    if (drag) {
      // Along the slat, wherever the mouse is above or below it.
      const o = drag.mesh, a = at.set(0.004, 0, 0).applyMatrix4(o.matrixWorld).project(camera).x, b = box.set(0.004 + REACH, 0, 0).applyMatrix4(o.matrixWorld).project(camera).x;
      return set(drag.name, ((e.clientX / innerWidth) * 2 - 1 - a) / (b - a));
    }
    const u = under(e);
    over = !!u;
    if (u) chosen = listed().indexOf(u.one.name);
    document.body.style.cursor = u ? "pointer" : "default";
  });
  addEventListener("pointerup", () => (drag = null));
  // true: this press belonged to the title.
  function press(e) {
    if (mode === "play") return false;
    if (!open()) { if (document.pointerLockElement !== canvas) grab(); return true; }
    const u = under(e);
    if (!u) { if (mode === "lie") choose(listed()[0]); else resume(); return true; }
    chosen = listed().indexOf(u.one.name);
    if (u.one.peg) { drag = u.one; if (u.x > -0.004) set(u.one.name, (u.x - 0.004) / REACH); sound.start(); } else choose(u.one.name);
    return true;
  }
  function key(e) {
    if (e.code === "Escape") { if (mode === "play") stop(); else if (mode === "stop" && since > 0.3) resume(); return true; }
    if (!open()) return false;
    if (e.metaKey || e.ctrlKey || e.altKey || /^(Shift|Meta|Control|Alt|F\d|Caps)/.test(e.code)) return true;
    const list = listed(), way = { ArrowDown: 1, ArrowUp: -1 }[e.code], push = { ArrowRight: 1 / 16, ArrowLeft: -1 / 16 }[e.code];
    if (way) chosen = (chosen + way + list.length) % list.length;
    else if (push) turn(list[chosen], push);
    else if (e.repeat) return true;
    else if (e.code === "Enter" || e.code === "Space" || e.code === "NumpadEnter") slats.get(list[chosen]).peg ? 0 : choose(list[chosen]);
    else if (mode === "lie") choose(list[0]);
    return true;
  }
  // The browser takes Escape for itself while it holds the mouse. Then this is how one hears of it.
  document.addEventListener("pointerlockchange", () => { if (document.pointerLockElement !== canvas && mode === "play") stop(); });
  addEventListener("blur", () => mode === "play" && document.pointerLockElement === canvas && stop());

  // ---- Every picture
  const still_ = /[?&]still/.test(location.search), drift = (t, n) => Math.sin(t * 0.61 + n) * 0.6 + Math.sin(t * 1.37 + n * 2.1) * 0.4, wander = drift, from = new Vector3();
  function update(dt) {
    time += dt; since += dt;
    if (mode === "stop") still += dt;
    // The flame leans, and with it the light in the cuts.
    const f = house.flicker.home.value, lean = wander(time * 2.1, 1), duck = 1 - f;
    home.uLampAt.value.set(flame.x + 0.007 * lean, flame.y + 0.006 * (f - 0.9) - 0.02 * duck, flame.z + 0.006 * wander(time * 1.7, 4));
    home.uLampColor.value.copy(glow).multiplyScalar(f * f);
    const list = listed();
    for (const [name, one] of slats) {
      const on = open() && list[chosen] === name, i = list.indexOf(name), k = 1 - Math.exp(-dt * 9);
      one.lift += ((on ? 1 : 0) - one.lift) * k;
      const w = 0.012 * wander(time * 0.9, i * 2.3);
      one.mesh.position.set(0.0012 * wander(time * 0.7, i), -GAP * i, 0.006 * one.lift);
      one.mesh.rotation.set(w - 0.10 * one.lift, w * 0.6, 0.008 * Math.sin(i * 2.7 + 1) + w * 0.3);
      const o = one.own, held = mode === "stop";
      if (held) o.uLampAt.value.set(-0.10, -0.05, -0.09).applyMatrix4(camera.matrixWorld), o.uLampColor.value.copy(glow).multiplyScalar((0.75 + 1.35 * one.lift) * (0.96 + 0.04 * wander(time * 5, 2)));
      else o.uLampAt.value.copy(home.uLampAt.value), o.uLampColor.value.copy(home.uLampColor.value).multiplyScalar(1.5 + 2.6 * one.lift);
      if (one.peg) one.peg.position.set(0.004 + REACH * values[name], 0.0004, 0.0004);
    }
    for (const [name, mesh] of keys) if (mode === "play" && kept.known[name] && mesh.visible && house.room !== "walls") mesh.visible = false;
    shown = mode === "stop" ? Math.min(1, shown + dt / 0.35) : 0;
  }
  // Where the eye is while he lies, gets up, or holds the slats. true: play.js leaves the camera alone.
  function look() {
    if (mode === "lie") {
      const calm = still_ ? 0 : ease(0.5, 6, since), wander = (t, n) => calm * drift(t, n), breath = (n) => calm * Math.sin(time * 1.5 + n);
      camera.position.set(BED.x + 0.0006 * wander(time * 0.5, 3), BED.eye + 0.0011 * breath(0) + 0.0004 * wander(time, 8), BED.z);
      camera.rotation.set(BED.pitch + 0.002 * wander(time * 0.4, 1) + 0.0016 * breath(-0.5), BED.yaw + 0.003 * wander(time * 0.33, 6), BED.roll + 0.002 * wander(time * 0.3, 2));
      return true;
    }
    return false;
  }
  // On top of what play.js made of the camera: from the rug up into where he stands. Slow, not even, and
  // put right at the end: the head goes forward and down over his hands before it comes up.
  function rising() {
    if (mode !== "rise") return;
    const u = since / RISE, up = ease(0.10, 0.62, u) * 0.74 + ease(0.58, 0.98, u) * 0.26, lie_ = 1 - ease(0.02, 0.9, u), push = Math.sin(Math.PI * ease(0.05, 0.6, u)), slip = Math.sin(Math.PI * ease(0.5, 0.95, u));
    from.set(BED.x, BED.eye, BED.z);
    camera.position.lerpVectors(from, at.copy(camera.position), up);
    camera.position.z -= 0.016 * push; camera.position.x -= 0.007 * slip; camera.position.y -= 0.004 * slip;
    camera.rotation.x += lie_ * (BED.pitch + 0.02) - 0.62 * push - 0.03 * slip;
    camera.rotation.z += lie_ * BED.roll + 0.045 * push - 0.02 * slip;
    if (u >= 1) mode = "play", (since = 0);
  }
  // His hands meanwhile: flat on the rug, then the right one goes for the strap of the sack. See hands.js.
  function hands({ pose, V, toBody, fingers, between, left, right, rest, feet }) {
    if (mode === "lie") return { L: rest(left), R: rest(right), low: 1 };
    if (mode !== "rise") return null;
    const u = since / RISE, on = ease(0.0, 0.16, u), off = ease(0.44, 0.62, u), out = {};
    for (const hand of [left, right]) {
      const k = hand.k, flat = pose(toBody(V(BED.x + k * 0.040 - 0.004, 0.017, BED.z - 0.078 + 0.006 * k)), V(-k * 0.24, 0.10, -1), V(k * 0.10, -1, -0.08), hand, fingers.flat);
      out[hand.s] = between(between(rest(hand), flat, on), rest(hand), hand === left ? off : ease(0.80, 1, u));
      if (hand === right) {
        const strap = pose(toBody(V(0.842, 0.036, 2.688)), V(0.35, -0.55, -0.75), V(-0.2, -0.85, -0.45), hand, fingers.hook);
        const drawn = pose(V(0.004, feet + 0.125, -0.052), V(-0.55, -0.25, -0.8), V(-0.2, -0.75, 0.55), hand, fingers.fist);
        const go = between(flat, strap, ease(0.38, 0.52, u));
        out.R = between(out.R, u < 0.38 ? out.R : between(between(go, drawn, ease(0.58, 0.76, u)), rest(hand), ease(0.80, 1, u)), ease(0.36, 0.40, u));
      }
    }
    if (u > 0.56 && !game.body.hasSack) game.body.hasSack = true, (out.lift = toBody(V(0.845, 0.04, 2.70)));
    return out;
  }
  function used(name) { if (!kept.known[name]) kept.known[name] = true, kept.save(); }
  thief.pose = hands;
  return {
    lie, live, rise, skip, stop, resume, press, key, update, look, rising, used, slats, keys, set, near,
    get mode() { return mode; }, get still() { return still; }, get since() { return since; }, get lying() { return mode === "lie"; }, get stopped() { return mode === "stop"; }, get open() { return open(); },
    // After play.js has placed the camera: the slats before his eyes.
    after() {
      if (mode !== "stop") return;
      const e = ease(0, 1, shown);
      near.position.copy(camera.position); near.quaternion.copy(camera.quaternion);
      hung.position.set(-0.004, 0.046 + 0.11 * (1 - e), -0.175); hung.rotation.set(0.06 * (1 - e), 0.05, 0.012);
      near.updateMatrixWorld(true);
    },
    get dim() { return mode === "stop" ? 0.42 * ease(0, 1, shown) : mode === "lie" ? 0.09 : 0; },
  };
}
