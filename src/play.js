// The whole game: the house as next/rooms draws it, the rules of next/house-rules, the
// one by the fire, the one who walks, and the thief. Made from src/play.js of the first version.
import * as T from "three";
import { connectAdventures } from "./adventures/bridge.js";
import { BOXES, CANDLE, FIRE, FOOD, THIEF, WALLS } from "./layout.js";
import { createGame } from "./rules.js";
import { film } from "./render/film.js";
import { dust } from "./render/dust.js";
import { trails } from "./render/trails.js";
import { loadHands } from "./hands/hands.js";
import { createBody } from "./body.js";
import { loadFigure } from "./figure/figure.js";
import { createHouse } from "./house/house.js";
import { furnish } from "./house/extras.js";
import { homeCandle } from "./house/candle.js";
import { store } from "./home.js";
import { FORM } from "../stash/list.js";
import { createCoal } from "./coal.js";
import { SHINE, createStash, loadThings } from "./stash.js";
import files from "./house/files.js";
import "./house/lamps.js";
import { createHearth } from "./hearth/index.js";
import { createTitle } from "./title/title.js";
import { JAR, createNight, tonight } from "./night/night.js";

// The noise in the soft shadows turns with every picture, so that the average
// over time takes it away. The turn travels in the fraction of the radius.
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment
  .replaceAll("float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;", "float phi = ( interleavedGradientNoise( gl_FragCoord.xy ) + fract( shadowRadius ) * 9.9 ) * PI2;");

export async function run({ loadRoom, loadFire, loadMonster, loadWalker, loadGoods, loadSound }) {
  const ask = new URLSearchParams(location.search), test = ask.has("test");
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = T.AgXToneMapping;
  renderer.info.autoReset = false;
  document.body.prepend(renderer.domElement);
  const canvas = renderer.domElement, say = document.getElementById("say");
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(68, 1, 0.006, 14);
  camera.rotation.order = "YXZ";

  const [room, monster, walker, sound] = await Promise.all([loadRoom(), loadMonster(), loadWalker({ solids: [...BOXES, ...WALLS] }), loadSound()]);
  const fireplace = await loadFire(), thief = await loadHands(), goods = await loadGoods(room), things = await loadThings();
  const figure = await loadFigure(thief); // his own body, src/figure/
  for (const [name, it] of [...goods, ...things]) room.food.set(name, it);
  things.dress(room.food);
  // His lantern is one of the four lamps of the house, see house.js.
  walker.light.removeFromParent();
  scene.add(room.object, monster.object, walker.object, fireplace.object, thief.object);
  // What the food leaves behind, see goods.js.
  const loose = [...goods.loose.values(), ...goods.drops];
  for (const it of [...room.food.values(), ...loose]) scene.add(it), it.traverse((o) => (o.userData.moves = true));

  // One strong light: the fire. The candle does the same for the table.
  const lamps = room.lamps, fire = new T.SpotLight(new T.Color(...lamps.fire.color), 1, 0, 1.31, 0.25, 2);
  fire.position.set(FIRE.x, FIRE.y + 0.12, FIRE.z);
  fire.target.position.set(FIRE.x, 0.62, 1);
  fire.castShadow = true;
  fire.shadow.mapSize.set(2048, 2048);
  fire.shadow.camera.near = 0.12;
  fire.shadow.bias = -0.0006;
  fire.shadow.normalBias = 0.008;
  const candle = new T.SpotLight(new T.Color(...lamps.candle.color), 1, 0, 1.38, 0.35, 2);
  candle.castShadow = true;
  candle.shadow.mapSize.set(1024, 1024);
  scene.add(fire, fire.target, candle, candle.target);

  const picture = film(renderer, scene, camera, fire), motes = dust(), marks = trails();
  scene.add(motes.object, marks.object);
  const house = createHouse({ renderer, scene, camera, kitchen: room, fire, candle, files });
  fireplace.object.traverse((o) => o.layers.set(1));
  house.hall.userData.haze = new T.Vector3(1, 0.5, 0.18).multiplyScalar(0.004);
  house.carried.userData.haze = new T.Vector3(1, 0.5, 0.18).multiplyScalar(0.006);
  picture.lamps.push(house.hall, house.carried);
  const flame = homeCandle(house, candle, lamps.candle);

  const first = tonight(ask), game = createGame(first.seed, first.change);
  game.smooth = true; // between two steps of the rules, see next/walker/rules.cjs
  const input = { handX: 0, handY: 0, over: -1, use: 0, x: 0, z: 0, yaw: 0, pitch: -0.02, run: false, take: false, toss: false, low: false, drop: false, hold: false, look: false };
  const stash = createStash({ things, scene, food: room.food, house, hands: thief, input });
  const coal = createCoal();
  let sackOpen = false;
  const keys = new Set(), body = createBody();
  let air = null, his = null, extras = null;
  let title = null, early = false; // src/title/title.js: how it begins, and what Escape does
  let started = false, eyeY = THIEF.eye, sway = 0, dark = 1, last = 0, clock = 0, tilt = 0, pressed = 0, used = true, was = "play";
  // The night keeps what stays for good, src/record.js.
  const night = await createNight({ game, scene, camera, room, house, picture, walker, items: {} });
  const state = { night, game, input, camera, renderer, picture, scene, fire, candle, monster, walker, room, house, stash, forms: FORM, body, figure, hands: thief, sound, auto: null, free: null, times: [] };
  globalThis.thief = state;

  // At most two small hints, each until it has been understood.
  const known = { move: 0, take: 0, toss: 0, low: 0, drop: 0, look: 0, out: 0, push: 0, again: 0 };
  function hint() {
    let text = "";
    const p = game.player;
    if (!title || title.mode !== "play") text = "";
    else if (game.mode !== "play") text = night.hint(known) ?? "";
    else if (p.purse.looking && known.out < 1 && p.bag.length && p.purse.filled > 0.6) text = "E";
    else if (known.look < 1 && !p.act && (p.purse.refused >= 0 || (p.purse.filled > 0.6 && p.purse.shown <= 0 && p.fear < 0.1))) text = "Tab";
    else if (known.drop < 1 && p.load > 0.25 && p.fear > 0.6 && p.speed > 0.3) text = "hold E";
    else if (known.toss < 1 && p.fear < 0.1 && p.bag.length && !p.act) text = "click";
    text = state.adventures?.hint() || text;
    if (text) say.textContent = text;
    say.style.opacity = text ? 0.75 : 0;
  }
  const fit = () => {
    const ratio = Math.min(devicePixelRatio, 2), most = 2.6e6;
    const w = innerWidth, h = innerHeight, k = Math.min(ratio, Math.sqrt(most / (w * h)));
    renderer.setPixelRatio(k);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", fit);
  fit();
  addEventListener("keydown", (e) => {
    if (!title && !e.repeat) early = true;
    if (title?.key(e)) return void e.preventDefault();
    if (e.code === "Space" || e.code === "Tab") e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (state.adventures?.key(e)) return;
    // Tab: the sack before him on the ground, and up again. Whoever walks off takes it along.
    if (e.code === "Tab") (sackOpen = !sackOpen && game.mode === "play" && stash.room(game.player)), (input.handX = 0), (input.handY = 0);
    if (sackOpen && /^(Key[WASD]|Arrow|Shift|Space)/.test(e.code)) sackOpen = false;
    if (/^(Digit|Numpad)[12]$/.test(e.code)) input.use = +e.code.at(-1);
    if (e.code !== "KeyE") return;
    // A tap takes. Held, with nothing to take, he lets the sack go.
    const p = game.player, sack = game.body.sack, away = p.speed > 0.1 && (keys.has("ShiftLeft") || keys.has("ShiftRight"));
    input.take = !away;
    pressed = clock;
    used = !away && !!(p.act || p.purse.looking || game.near || p.carrying || (!game.body.hasSack && Math.hypot(sack.x - p.x, sack.z - p.z) < 0.2));
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());
  addEventListener("mousemove", (e) => {
    if (document.pointerLockElement !== canvas) return;
    // Some browsers now and then send one huge step.
    if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
    if (state.adventures?.pointing(e)) return;
    if (sackOpen) {
      input.handX = Math.max(-0.07, Math.min(0.07, input.handX + e.movementX * 0.00022));
      input.handY = Math.max(-0.07, Math.min(0.07, input.handY - e.movementY * 0.00026));
      return;
    }
    if (title?.open) return;
    input.yaw -= e.movementX * input.speed;
    input.pitch = Math.max(-1.45, Math.min(1.45, input.pitch - e.movementY * input.speed));
  });
  addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("mousedown", (e) => {
    if (!title) return void (early = true);
    if (title.press(e) || state.adventures?.press(e)) return;
    if (document.pointerLockElement === canvas && sackOpen) return void (e.button === 0 && stash.pick >= 0 && (input.take = true));
    if (document.pointerLockElement === canvas) return void (input.toss = true);
    canvas.requestPointerLock?.()?.catch?.(() => {});
    if (!started) (started = true), sound.start(), picture.forget();
    state.started = true;
  });
  state.begin = () => ((started = true), sound.start(), title.skip());

  const at = new T.Vector3(), face = new T.Vector3(), turn = new T.Quaternion(), held = new T.Quaternion(), q = new T.Quaternion(), m4 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
  function look(dt) {
    const p = game.player;
    if (game.fresh) (input.yaw = night.yaw), (input.pitch = night.under ? 0.04 : -0.02), (game.fresh = false), (eyeY = THIEF.eye), body.forget(), figure.forget(), picture.forget();
    if (state.free) {
      camera.position.set(...state.free.at);
      camera.lookAt(...state.free.to);
      return;
    }
    if (night.under) return void (night.sit(camera, input, clock), held.copy(camera.quaternion));
    if (title?.look()) return void (held.copy(camera.quaternion), (eyeY = THIEF.eye));
    if (game.mode === "caught" && game.walker.grabbed) {
      // Out of the top of his fist, lifted up before his face and a little away from it.
      walker.palm(camera.position);
      const up = Math.min(1, game.since / 1.5), away = at.subVectors(camera.position, walker.eye(face)).setY(0).normalize();
      camera.position.addScaledVector(away, 0.1 * up).y += 0.05 + 0.08 * up;
      m4.lookAt(camera.position, walker.eye(face), UP);
      camera.quaternion.copy(held.slerp(q.setFromRotationMatrix(m4), Math.min(1, dt * 3)));
      return;
    }
    if (game.mode === "caught") {
      // Held in the fist: thrown about, then up before his face.
      const u = Math.min(1, game.since / 0.8), e = u * u * (3 - 2 * u);
      const side = game.monster.taken?.side === "right" ? 1 : -1, h = p, s = Math.exp(-game.since * 1.6);
      at.set(h.x, h.y + 0.1 + 0.135, h.z - 0.02);
      camera.position.lerp(at, game.since < 0.3 ? 0.05 : 0.15 + 0.6 * e);
      face.set(0.3, 1.3, -0.72);
      m4.lookAt(camera.position, face, UP);
      q.setFromRotationMatrix(m4);
      turn.setFromAxisAngle(face.set(0, 0, 1), side * 0.5 * s * Math.sin(game.since * 5));
      camera.quaternion.slerp(q.multiply(turn), Math.min(1, dt * (0.8 + 3.2 * e)));
      return;
    }
    const heavy = p.carrying?.weight ?? 0;
    eyeY += (p.y + THIEF.eye - (p.climbing && !p.climbing.hop ? 0.03 : 0) - 0.012 * heavy - eyeY) * Math.min(1, dt * (p.grounded ? 14 : 30));
    sway += p.speed * dt * (p.speed > 0.35 ? 40 : 62);
    const b = body.update(dt, game, input.yaw);
    game.pulse = b.pulse;
    const k = Math.min(1, p.speed / 0.2) * (p.grounded && !p.climbing ? 1 : 0.2) * (1 - Math.min(1, Math.max(0, b.low)));
    tilt += ((p.climbing && !p.climbing.hop ? -0.16 * Math.sin(Math.PI * Math.min(1, p.climbing.t)) : 0) - tilt) * Math.min(1, dt * 8);
    camera.position.set(p.x + Math.cos(input.yaw) * Math.sin(sway * 0.5) * 0.0022 * k, eyeY + Math.abs(Math.sin(sway * 0.5)) * 0.0028 * k + 0.0009 * Math.sin(clock * 1.7), p.z - Math.sin(input.yaw) * Math.sin(sway * 0.5) * 0.0022 * k);
    // Reaching for something takes the whole body along, see hands.js.
    const lean = thief.lean?.(game, input);
    if (lean) camera.position.add(lean.offset);
    camera.position.add(b.offset);
    camera.position.y += figure.dip(); // the knees take a landing
    const shiver = p.fear * p.fear * 0.0022;
    camera.rotation.set(input.pitch + b.pitch + (lean?.pitch ?? 0) + tilt + shiver * Math.sin(clock * 31), input.yaw + b.yaw + (lean?.yaw ?? 0) + shiver * Math.sin(clock * 27 + 1), 0.004 * k * Math.sin(sway * 0.5) + (p.carrying?.dragging ? -0.02 : 0) + b.roll);
    title?.rising();
    stash.lean(camera, game, dt);
    held.copy(camera.quaternion);
  }
  // Torn off, not turned on a lathe. The hands need a shape with an index.
  const crumb = new T.Mesh(new T.SphereGeometry(0.0065, 9, 7), new T.MeshStandardMaterial({ color: 0x9a6a38, roughness: 0.95 }));
  for (let a = crumb.geometry.attributes.position, i = 0; i < a.count; i++) {
    const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)], k = 0.82 + 0.3 * Math.sin(x * 900 + 1) * Math.sin(z * 700 + y * 500);
    a.setXYZ(i, x * k, y * k * 0.85, z * k);
  }
  crumb.geometry.computeVertexNormals();
  crumb.castShadow = crumb.userData.moves = true;
  room.food.set("crumb", crumb);
  scene.add(crumb);
  function place(dt) {
    for (const it of game.items) {
      const o = room.food.get(it.name);
      if (!o) continue;
      o.visible = !it.bagged && !night.gone(it);
      o.userData.home = it.home;
      if (it.home) stash.store(o, it.name) || store(o, it.name);
      else if (!it.inHand && !it.bagged) {
        o.position.set(it.x, it.y, it.z);
        o.rotation.set(0, it.turn, 0);
      }
    }
    goods.update(dt, game, clock);
    stash.update(dt, game, clock);
    const c = game.crumb;
    crumb.visible = c.inHand || c.flying;
    if (c.flying) crumb.position.set(c.x, c.y + 0.005, c.z), crumb.rotation.set(clock * 9, clock * 6, 0);
  }

  // ---- The one who walks. The rules say where he is and what he does, the body how it looks, the ear gets both.
  const spot = (name) => (o) => { const { x, y, z } = walker[name](face); return Object.assign(o, { x, y, z }); };
  const heard = { nose: spot("nose"), lamp: spot("lamp") }, listener = Object.create(game, { walker: { value: heard } });
  function walks(dt) {
    const w = game.walker, { light } = walker, lamp = house.carried;
    if (was !== game.mode && (was === "caught" || game.mode === "jar")) walker.place(w);
    was = game.mode;
    const m = { x: w.x, z: w.z, heading: w.heading, speed: game.mode === "caught" ? 0 : w.speed, act: w.act, look: w.look, reach: w.reach, grip: w.grip, alert: w.alert };
    night.body(m, dt);
    walker.update(dt, m);
    // Forward and down: the floor before and below him, and what stands along his way. Once he
    // has bent down, the lantern stands on the floor and shines to where he looks.
    const down = walker.act === "peer" ? T.MathUtils.smoothstep(walker.how, 0.35, 0.9) : 0;
    at.set(-Math.sin(w.heading), -1.35, -Math.cos(w.heading));
    if (down) at.lerp(face.set(w.look.x - light.position.x, 0.12, w.look.z - light.position.z).normalize(), down).normalize();
    lamp.position.copy(light.position);
    lamp.target.position.copy(light.position).add(at);
    house.follow(walker.object, w.x, 0.6, w.z, 0.45);
    his?.go(house.roomAt(w.x, 0.6, w.z), dt);
    Object.assign(heard, m, { act: walker.act, how: walker.how, breath: walker.breath, sniffs: walker.sniffs, steps: walker.steps });
    return light.intensity;
  }

  const wish = { ...input };
  function frame(now) {
    if (!state.manual) requestAnimationFrame(frame);
    now /= 1000;
    const dt = Math.min(0.1, Math.max(0.0001, now - last));
    last = now;
    step(dt);
    if (test) state.times.push(dt), state.times.length > 2000 && state.times.shift();
  }
  function think(dt) {
    const p = game.player;
    input.x = (keys.has("KeyD") || keys.has("ArrowRight")) - (keys.has("KeyA") || keys.has("ArrowLeft"));
    input.z = (keys.has("KeyS") || keys.has("ArrowDown")) - (keys.has("KeyW") || keys.has("ArrowUp"));
    input.run = keys.has("ShiftLeft") || keys.has("ShiftRight");
    input.low = keys.has("Space");
    input.hold = keys.has("KeyE"); // held on the pie only the lid comes off
    if (game.mode !== "play" || (sackOpen && (p.act || p.climbing || p.carrying || !game.body.hasSack) && !p.purse.looking)) sackOpen = false;
    input.look = sackOpen;
    input.over = sackOpen ? stash.pick : -1;
    if (input.low) known.low += dt;
    if (title.mode !== "play") Object.assign(input, { x: 0, z: 0, run: false, take: false, toss: false, low: false, drop: false, hold: false, look: false });
    if (known.move > 1.2) title.used("move");
    if (known.take > 1) title.used("take");
    if (known.low > 1) title.used("low");
    if (p.purse.looking) known.look += dt;
    if (p.purse.looking && input.take) known.out++;
    if (!used && keys.has("KeyE") && clock - pressed > 0.25) (used = true), (input.drop = game.body.hasSack), known.drop++;
    if (state.auto) {
      const s = state.auto(dt);
      const off = Math.atan2(Math.sin(s.yaw - input.yaw), Math.cos(s.yaw - input.yaw));
      input.yaw += off * Math.min(1, dt * 5);
      Object.assign(wish, { low: false, drop: false, hold: false, look: false }, s), s.pitch === undefined || s.pitch === input.pitch || (input.pitch += (s.pitch - input.pitch) * Math.min(1, dt * 3));
    } else Object.assign(wish, input);
    if (input.x || input.z) known.move += dt;
    if (input.take && (game.near || p.carrying)) known.take++;
    if (input.toss) known.toss++;
    if (night.under && input.z) known.push += dt;
    if (game.mode === "over" && input.take) known.again += 0.5;
    if (!(state.hearth?.tick(dt, wish) ?? game.update(dt, wish))) (input.take = input.toss = input.drop = false), (input.use = 0);
  }
  // Everything but the picture. A test can let time go by with it alone.
  function live(dt) {
    if (state.adventures?.live(dt)) return;
    clock += dt;
    if (title && !title.stopped) think(dt);
    else game.events.length = 0;
    if (state.hearth?.record !== false) night.think(dt);
    monster.update(dt, game.monster);
    state.power = walks(dt);
    look(dt);
  }
  function step(dt) {
    title?.update(dt);
    if (title?.stopped) dt = 0.0001; // the house holds its breath
    live(dt);
    if (state.adventures?.draw(dt)) return;
    night.update(dt, clock);
    const p = game.player, f = game.fire * night.fuel;
    room.update(dt, f, clock);
    fireplace.update(clock, dt, f, game.crack ?? 0);
    place(dt);
    thief.update(dt, camera, game, clock, room.food);
    if (!state.free) {
      // On his belly on the rug, over his knees, and up: as high as the eye is by then.
      if (title && (title.mode === "lie" || title.mode === "rise")) { const h = camera.position.y - p.y, s = T.MathUtils.smoothstep; figure.want.prone = 1 - s(h, 0.072, 0.105), figure.want.kneel = s(h, 0.072, 0.105) * (1 - s(h, 0.125, 0.16)); }
      if (night.under) figure.want.kneel = 1, figure.place({ x: camera.position.x, y: JAR.y, z: camera.position.z, foot: 1 });
      figure.update(dt, camera, game, wish, 1 - stash.open);
    }
    title?.after(); // the slats hang before the eye where it is now
    for (const o of room.food.values()) if (o.visible) house.follow(o, o.position.x, o.position.y + 0.05, o.position.z, 0.1), house.shade(o, dt);
    let nearest = null, least = Infinity;
    for (const o of loose) if (o.visible) {
      house.follow(o, o.position.x, o.position.y + 0.02, o.position.z, 0.05);
      const d = o.position.distanceToSquared(camera.position);
      if (o.userData.lit) house.shade(o, dt);
      else if (d < least) (least = d), (nearest = o);
    }
    // The drops all wear one material: it takes the light of the place of the nearest.
    if (nearest) drop.position = nearest.position, house.shade(drop, dt);
    fire.intensity = lamps.fire.intensity * f;
    fire.position.set(FIRE.x + 0.02 * Math.sin(clock * 3.7 + 1.6 * Math.sin(clock * 1.3)) + 0.012 * Math.sin(clock * 9.1) + 0.02 * (f - 1), FIRE.y + 0.12 + 0.018 * Math.sin(clock * 6.7 + 1) + 0.01 * Math.sin(clock * 11.3), FIRE.z);
    extras?.update(clock);
    flame.update(dt, camera.position, room.candle, extras?.home ?? 1);
    stash.lamp(candle);
    house.update(dt, state.power);
    stash.light(dt);
    // Short shadows fall away from the lamp that is brightest where he is.
    let most = 0;
    for (const l of house.lamps) { const k = l.reach.has(house.room) ? l.light.intensity / (0.2 + l.light.position.distanceToSquared(camera.position)) : 0; if (k > most) (most = k), picture.toward.copy(l.light.position); }
    air?.go(house.room, dt);
    picture.uniforms.exposure.value = 1.9 * 2 ** (house.stops + house.stopsMore);
    marks.update(game.trail);
    fire.shadow.radius = 5 + (Math.round(clock * 60) % 16) / 16;
    candle.shadow.radius = 4 + (Math.round(clock * 60) % 16) / 16;
    picture.haze.fireLight.value.set(1, 0.42, 0.13).multiplyScalar(0.021 * f);
    picture.haze.candleLight.value.set(1, 0.5, 0.18).multiplyScalar(house.room === "kitchen" ? 0.0011 * room.candle : 0);
    motes.update(clock, camera, house, f);
    const want = title?.stopped ? title.dim : night.dark() ?? 0;
    const caught = game.mode === "caught";
    if (title?.open) dark = title.dim;
    if (want === 1 && game.mode !== "caught" && game.mode !== "home") dark = 1;
    dark += Math.max(-dt * (caught || game.since < 2 ? 1.5 : 0.7), Math.min(dt * (caught && game.since < 1 ? 11 : 3), Math.min(1, want) - dark));
    picture.uniforms.dark.value = Math.max(0, Math.min(1, dark));
    picture.uniforms.fear.value = Math.max(p.fear * 0.6, body.out.strain * 0.85);
    picture.uniforms.soft.value = caught ? 0.25 * Math.max(0, Math.sin(game.since * 2)) : 0;
    sound.frame(dt, camera, listener);
    coal.update(dt, { filled: p.purse.filled, count: p.purse.fresh, open: sackOpen, refused: p.purse.refused >= 0, away: !started || game.mode !== "play" || title?.mode !== "play" });
    hint();
    renderer.info.reset();
    state.hearth?.before(clock);
    picture.render(clock + (title?.still ?? 0));
    state.hearth?.after();
  }
  Object.assign(state, { step, live });
  walker.place(game.walker);
  // What moves has no baked light. It gets the rooms it goes through, see house.js.
  extras = furnish(house);
  await house.load(["walls"], ["hall", "pantry", "bedroom"]); // he needs a while to get as far as the hall
  house.traveller(monster.object, 3), air = house.traveller(thief.object, 1.7), his = house.traveller(walker.object, 1);
  house.follow(monster.object, 0.3, 0.6, -0.5, 0.1);
  for (const [name, o] of room.food) house.carry(o, name, FOOD.find((f) => f.name === name)?.at, { spoon: 1.6, honey: 1.3, ...SHINE }[name]);
  for (const [name, o] of goods.loose) house.carry(o, name, [0, -9, 0]);
  stash.settleIn();
  house.carry(goods.drops[0], "honey-drop", [0, -9, 0]);
  const drop = { position: null, userData: { lit: goods.drops[0].userData.lit } };
  delete goods.drops[0].userData.lit;
  title = state.title = await createTitle({ house, room, camera, scene, canvas, input, sound, picture, game, thief, last: () => (night.record.nights > 0 ? night.record.last : null), begin: (how) => {
    state.hearth?.reset();
    const l = night.record.last;
    how === "last" ? game.begin(l.seed, l.change) : game.begin((Math.random() * 1e9) | 0);
  } });
  if (!ask.has("classic") && !ask.has("adventure")) {
    state.hearth = createHearth(state, ask, () => { keys.clear(); sackOpen = false; used = true; });
  }
  title.lie();
  await picture.prepare();
  step(1 / 60);
  step(1 / 60);
  house.calm();
  state.adventures = connectAdventures({ state, ask, keys, say, coal });
  state.ready = true;
  title.live();
  if (early) title.rise();
  state.adventures.launch();
  if (!ask.has("manual")) requestAnimationFrame((t) => ((last = t / 1000), frame(t)));
  else state.manual = true;
}
