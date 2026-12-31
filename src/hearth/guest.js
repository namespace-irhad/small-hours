// The same hands, figure, sack and breath as the local thief. Give this
// instance its own camera and prop transforms. No rig internals or local bag
// coordinates cross the network.
import * as T from "three";
import { loadHands } from "../hands/hands.js";
import { loadFigure } from "../figure/figure.js";
import { createBody } from "../body.js";
import { THIEF } from "../layout.js";
import { LAYER } from "./home/workshop.js";

function copyProp(source) {
  const out = source.isMesh ? new T.Mesh(source.geometry, source.material) : new T.Group();
  out.name = source.name;
  out.position.copy(source.position);
  out.quaternion.copy(source.quaternion);
  out.scale.copy(source.scale);
  out.castShadow = source.castShadow;
  out.receiveShadow = source.receiveShadow;
  out.userData.moves = true;
  // Three.js JSON clones would turn these handles into plain objects.
  const { end, lid, lean } = source.userData;
  if (end) out.userData.end = { p: end.p.clone(), q: end.q.clone() };
  if (lid) out.userData.lid = lid.clone();
  if (lean) out.userData.lean = lean.clone();
  for (const child of source.children) out.add(copyProp(child));
  return out;
}

async function actor(state) {
  const hands = await loadHands(), figure = await loadFigure(hands);
  figure.faceless(false);
  const air = state.house.traveller(hands.object, 1.7);
  const camera = new T.PerspectiveCamera(68, 1, .006, 14), body = createBody();
  camera.rotation.order = "YXZ";
  const root = new T.Group(), food = new Map();
  root.name = "The other thief";
  root.add(hands.object);
  for (const [name, source] of state.room.food) {
    const prop = copyProp(source);
    food.set(name, prop);
    root.add(prop);
  }
  const folded = Object.freeze({ open: 0, raised: 0 });
  function props(g) {
    for (const obj of food.values()) obj.visible = false;
    for (const it of g.items) {
      const obj = food.get(it.name);
      if (!obj) continue;
      obj.visible = !!(it.inHand || g.player.carrying === it);
      if (!obj.visible && !it.bagged) {
        obj.position.set(it.x, it.y, it.z);
        obj.rotation.set(0, it.turn ?? 0, 0);
      }
    }
  }
  let current;
  function draw(mode, g, dt, clock) {
    const atHome = mode === "home", house = mode === "house";
    const scene = atHome || house ? state.scene : state.adventures?.root;
    if (!scene) return;
    if (current !== g || root.parent !== scene) {
      current = g;
      scene.add(root);
      root.userData.mask = null;
      if (!house) root.traverse((o) => o.layers.set(atHome ? LAYER : 0));
      body.forget();
      figure.forget();
    }
    const p = g.player;
    root.visible = Math.hypot(p.x - state.camera.position.x, p.z - state.camera.position.z) > .063 ||
      Math.abs(p.y + THIEF.eye - state.camera.position.y) > .22;
    if (!root.visible) return;
    if (house) state.house.follow(root, p.x, p.y + .1, p.z, .15);
    const room = house ? state.house.roomAt(p.x, p.y + .1, p.z) : atHome ? "walls" : "kitchen";
    air.go(room, dt);
    const look = { run: p.speed > .3, yaw: p.yaw, pitch: p.pitch };
    const motion = body.update(dt, g, p.yaw), lean = hands.lean(g, look);
    camera.position.set(p.x, p.y + THIEF.eye + figure.dip(), p.z);
    camera.position.add(motion.offset).add(lean.offset);
    camera.rotation.set(p.pitch + motion.pitch + lean.pitch, p.yaw + motion.yaw + lean.yaw, motion.roll);
    props(g);
    // The legacy hands read the page's current first-person sack inspector.
    // Scope a closed receiver to this synchronous call so opening my sack
    // cannot move another actor's hands to my screen-space handles.
    const own = state.stash;
    try {
      state.stash = folded;
      hands.update(dt, camera, g, clock, food);
    } finally { state.stash = own; }
    figure.update(dt, camera, g, look);
  }
  return { root, draw, hide() { current = null; root.removeFromParent(); } };
}

export function guest(state, warn) {
  let ready, loading;
  function prepare() {
    loading ??= actor(state).then((a) => { ready = a; }).catch((error) => {
      console.error("Guest figure", error);
      warn("Could not load your companion’s figure.");
    });
    return loading;
  }
  return {
    get object() { return ready?.root; },
    prepare,
    hide() { ready?.hide(); },
    draw(mode, g, dt, clock) {
      if (!g) return ready?.hide();
      if (!ready) { prepare(); return; }
      ready.draw(mode, g, dt, clock);
    },
  };
}
