// Use the game's body, arms and full figure in play order. Each actor owns
// a camera, a simulation and the one prop it can interact with in its take.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, SRGBColorSpace, Vector3 } from "three";
import { loadFigure } from "../../src/figure/figure.js";
import { loadHands } from "../../src/hands/hands.js";
import { createBody } from "../../src/body.js";
import { loadGoods } from "../../src/goods.js";
import { loadThings } from "../../src/stash.js";
import { asset, loadAll } from "../../src/render/load.js";
import { THIEF, BOXES } from "../../src/layout.js";
import { thiefDriver } from "./thief-clips.js";
import model from "../../assets/models/food.glb.gz";
import pigment from "../../assets/textures/food-color.webp";

async function prop(clip) {
  const name = clip.item;
  if (!name) return;
  if (["ham", "loaf", "crust", "crust2", "cheese"].includes(name)) {
    const [meals, [map]] = await Promise.all([asset(model), loadAll([pigment])]);
    const piece = new Group(), mesh = meals.getObjectByName(name);
    map.colorSpace = SRGBColorSpace;
    mesh.material = new MeshStandardMaterial({ map });
    mesh.castShadow = mesh.receiveShadow = true;
    piece.name = name;
    piece.add(mesh);
    return { item: piece };
  }
  const goods = ["nuts", "apple", "pear", "honey", "pie", "egg", "spoon", "sausages", "fish", "wheel"].includes(name);
  const objects = await (goods ? loadGoods() : loadThings());
  const item = objects.get(name);
  if (!item) throw Error("Unknown prop " + name);
  // These materials normally read the baked room lights. The inspection
  // stage has its own lighting. Keep the surface colour and geometry.
  item.traverse(o => {
    if (!o.isMesh) return;
    o.material = new MeshStandardMaterial({ map: o.material.map, roughness: 0.64 });
  });
  return { item, animate: goods && objects.update, lid: name === "pie" && objects.loose.get("lid") };
}

function scenery(clip, object, player) {
  if (!clip.surface) return;
  const floor = new Group(), material = new MeshStandardMaterial({ color: 0x70543b, roughness: 0.93 });
  const box = (a, b) => {
    const l = new Vector3(...a), r = new Vector3(...b);
    const o = new Mesh(new BoxGeometry(...r.clone().sub(l).toArray()), material);
    o.position.lerpVectors(l, r, 0.5);
    o.receiveShadow = true;
    floor.add(o);
  };
  const { x, z } = player;
  box([x - 1.25, -0.018, z - 1.25], [x + 1.25, 0, z + 1.25]);
  for (const b of BOXES) if (clip.surface.includes(b.name)) box(b.min, b.max);
  object.add(floor);
  return floor;
}

export async function thiefActor(clip, rig = {}, { bind, legsOnly = false } = {}) {
  const [hands, { item, animate, lid } = {}] = await Promise.all([loadHands({ motion: rig }), prop(clip)]);
  const figure = await loadFigure(hands), drive = thiefDriver(clip);
  figure.setMotion?.(rig);
  const camera = new PerspectiveCamera(68, 1, 0.006, 14);
  camera.rotation.order = "YXZ";
  const object = new Group(), food = new Map();
  object.add(hands.object);
  if (item) {
    food.set(clip.item, item);
    object.add(item);
    if (lid) object.add(lid);
  }
  figure.faceless(false);
  // The unobstructed side for a left-hip bag is the right profile.
  const profile = "right";
  const mark = new Vector3();
  let seed = clip.seed ?? 18;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const body = createBody({ random });
  let current = drive(0), eyeY = current.game.player.y + THIEF.eye, sway = 0, tilt = 0;
  const floor = scenery(clip, object, current.game.player);
  const { sin, cos, min, max, abs } = Math;
  let updateMS = 0, armMS = 0;
  const step = dt => {
    current = drive(dt);
    const { game, input, t } = current, p = game.player;
    const time = performance.now();
    // The house camera's walking offsets are upstream of both rigs in
    // src/play.js. Use them here too, including the lag on a step or fall.
    const a = body.update(dt, game, input.yaw), yaw = input.yaw;
    const climb = p.climbing && !p.climbing.hop;
    eyeY += (p.y + THIEF.eye - (climb ? 0.03 : 0) - 0.012 * (p.carrying?.weight ?? 0) - eyeY)
      * min(1, dt * (p.grounded ? 14 : 30));
    sway += p.speed * dt * (p.speed > 0.35 ? 40 : 62);
    const k = min(1, p.speed / 0.2) * (p.grounded && !p.climbing ? 1 : 0.2) * (1 - min(1, max(0, a.low)));
    tilt += ((climb ? -0.16 * sin(Math.PI * min(1, p.climbing.t)) : 0) - tilt) * min(1, dt * 8);
    const x = sin(sway * 0.5) * 0.0022 * k;
    camera.position.set(p.x + cos(yaw) * x,
      eyeY + abs(sin(sway * 0.5)) * 0.0028 * k + 0.0009 * sin(t * 1.7) + figure.dip(), p.z - sin(yaw) * x);
    const lean = hands.lean(game, input), shiver = p.fear * p.fear * 0.0022;
    camera.position.add(lean.offset).add(a.offset);
    camera.rotation.set(input.pitch + a.pitch + lean.pitch + tilt + shiver * sin(t * 31),
      yaw + a.yaw + lean.yaw + shiver * sin(t * 27 + 1), 0.004 * k * sin(sway * 0.5) + (p.carrying?.dragging ? -0.02 : 0) + a.roll);
    if (item) {
      const it = current.item;
      item.visible = !it.bagged && !it.home;
      if (!it.inHand && !it.bagged) {
        item.position.set(it.x, it.y, it.z);
        item.rotation.set(0, it.turn, 0);
      }
      if (animate) animate(dt, current.simulation, t);
    }
    const before = performance.now();
    if (!legsOnly) hands.update(dt, camera, game, t, food);
    else hands.yaw = () => p.yaw;
    armMS = performance.now() - before;
    figure.update(dt, camera, game, input, 1);
    updateMS = performance.now() - time;
  };
  object.updateMatrixWorld(true);
  bind?.(figure, hands);
  step(0);
  return {
    object, hands, figure, camera, floor, item, profile, height: THIEF.height, forward: 0.065, span: clip.item ? 1.25 : 1.01, step,
    get current() { return current; },
    get state() { return current.game; },
    get updateMS() { return updateMS; },
    get armMS() { return armMS; },
    root() {
      const { x, y, z, yaw: heading } = current.game.player;
      return { x, y, z, heading };
    },
    target(aim) {
      if (aim === "feet") return mark.lerpVectors(figure.at.foot_L, figure.at.foot_R, 0.5);
      if (aim === "head") return figure.at.head;
      if (aim === "sack") return hands.bagHem(-2.3, mark);
      if (aim === "prop" && item) return item.position;
      if (aim === "left" || aim === "right") return hands.bones["hand_" + (aim === "left" ? "L" : "R")];
    },
  };
}
