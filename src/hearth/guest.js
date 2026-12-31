// The same hands, figure, sack and breath as the local thief. Give this
// instance its own camera and prop transforms. No rig internals or local bag
// coordinates cross the network.
import * as T from "three";
import { loadHands } from "../hands/hands.js";
import { loadFigure } from "../figure/figure.js";
import { createBody } from "../body.js";
import { THIEF } from "../layout.js";
import { inspection } from "./inspection.js";
import { witness } from "./glass.js";
import { LAYER } from "./home/workshop.js";
import { denFloor } from "./home/surface.js";

async function actor(state, source) {
  const hands = await loadHands(), figure = await loadFigure(hands);
  figure.faceless(false);
  const camera = new T.PerspectiveCamera(68, 1, .006, 14), body = createBody();
  camera.rotation.order = "YXZ";
  const root = new T.Group();
  root.name = "The other thief";
  root.add(hands.object);
  const receiver = await inspection(state, source, hands, root);
  const glass = witness(state.night);
  const air = state.house.traveller(hands.object, 1.7);
  let current;
  function draw(mode, g, dt, clock) {
    const atHome = mode === "home", house = mode === "house";
    const scene = atHome || house ? state.scene : state.adventures?.root;
    if (!scene) return;
    if (current !== g || root.parent !== scene) {
      current = g;
      scene.add(root);
      receiver.enter(mode, g, scene);
      root.userData.mask = null;
      if (!house) root.traverse((o) => o.layers.set(atHome ? LAYER : 0));
      body.forget();
      figure.useGround?.(atHome ? denFloor : undefined);
      figure.forget();
    }
    const p = g.player;
    if (house) glass(g, dt);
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
    const standing = receiver.draw(dt, camera, g, clock);
    if (house && g.mode === "jar") {
      figure.want.kneel = 1;
      figure.place({ x: p.x, y: p.y, z: p.z, foot: 1 });
    }
    figure.update(dt, camera, g, look, standing);
  }
  return {
    root, draw, restore: receiver.restore,
    get feet() { return current && root.visible ? figure.gait.feet : null; },
    get openSack() { return current && root.visible ? receiver.openSack : null; },
    hide() {
      if (current) { receiver.hide(); glass(null); }
      current = null;
      root.removeFromParent();
    },
  };
}

export function guest(state, warn) {
  const source = state.stash;
  let ready, loading;
  function prepare() {
    loading ??= actor(state, source).then((a) => { ready = a; }).catch((error) => {
      console.error("Guest figure", error);
      warn("Could not load your companion’s figure.");
    });
    return loading;
  }
  return {
    get object() { return ready?.root; },
    get feet() { return ready?.feet; },
    get openSack() { return ready?.openSack; },
    prepare,
    hide() { ready?.hide(); },
    restore() { ready?.restore(); },
    draw(mode, g, dt, clock) {
      if (!g) return ready?.hide();
      if (!ready) { prepare(); return; }
      ready.draw(mode, g, dt, clock);
    },
  };
}
