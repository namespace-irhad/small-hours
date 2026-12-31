import * as T from "three";
import { THIEF, clamp, smooth } from "../measure.js";
import { workshop } from "./craft.js";
import { night, motes } from "./night.js";
import { makeFloor } from "./floor.js";
import { fixtures } from "./fixtures.js";
import { setting as memorySetting } from "./enamel.js";
import { shore } from "./shore.js";
import { works } from "./works.js";
import { danger } from "./dangers.js";
import { cargo } from "./cargo.js";
import { travellingBag } from "./bag.js";
import { glass } from "./glass.js";

function lights(k, scene, g) {
  const { sea } = k;
  const sky = new T.HemisphereLight(sea ? 0x75a3db : 0xb3d3ff, sea ? 0x2a4964 : 0x5c3b49);
  const key = new T.DirectionalLight(sea ? 0xbde5ff : 0xffdda3);
  key.position.set(sea ? -3.15 : .677, sea ? 3.75 : 3.38, sea ? -3.45 : -3.56);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { near: .15, far: 13, left: -4.2, right: 4.2, top: 4.2, bottom: -4.2 });
  key.shadow.camera.layers.enableAll();
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .0032;
  key.shadow.bias = -.00037;
  key.shadow.radius = 2;
  const light = new T.PointLight(sea ? 0xff9b42 : 0xffbc56, .37, 1.78);
  const shore = new T.PointLight(sea ? 0x65dce7 : 0xffc63c, .12, 2.1);
  const warm = new T.PointLight(0xffae5e, .01, .52);
  const flame = new T.PointLight(sea ? 0x64dcfd : 0xff812d, .028, .53);
  scene.add(key, key.target, sky, light, shore, warm, flame);
  light.position.set(-.139, .206, 2.34);
  const at = g.level.pickups[0];
  shore.position.set(at.x, at.y + (sea ? .143 : .211), at.z);
  k.own(key.shadow);
  return (eye) => {
    const t = g.night.clock, day = g.night.day;
    const changed = g.level.cooled ? 1 : g.changed ? smooth(.07, 2, (g.tick - g.changedAt) / 120) : 0;
    const shutter = !sea && g.open("iris");
    k.furnace.value = shutter ? 1.18 : 1 - changed * .87;
    sky.intensity = (sea ? .51 : .961) + 1.24 * day;
    key.intensity = (sea ? 1.49 : 3.78 + 3.13 * k.furnace.value) + 3.2 * day;
    light.intensity = (sea ? .242 : .162) * (1 + .09 * Math.sin(t * 7.7) * Math.sin(t * 43.1) + .045 * Math.sin(t * 14.7));
    shore.intensity = (sea ? .148 : .119) * (1 - changed * .95);
    warm.position.copy(eye.position).y += .071;
    warm.intensity = sea ? .0062 : .0091;
    const p = g.threat;
    const pos = p.strike ?? (p.warning && !p.active ? p.next : p.head);
    flame.position.set(pos.x, pos.y + .084, pos.z);
    flame.intensity = p.active ? (sea ? .029 : .024) : p.warning ? .017 : 0;
    if (p.strike) flame.intensity = .075;
  };
}

// Reuse the exact house camera, hands, pose and breath systems. While away
// they draw only in this scene. Public room.food and kitchen objects stay in
// place for the instant the thief is back in the wall way.
export function makeView(state, run) {
  const { camera, room, title, renderer, body, hands, figure, input } = state;
  const g = run.game, p = g.player, sea = g.id === "cellar", kit = workshop(sea);
  const scene = new T.Scene(), root = kit.group(scene), setting = kit.group(scene);
  root.name = "Visitors";
  scene.fog = new T.FogExp2(sea ? 0x153444 : 0x352837, sea ? .085 : .072);
  const before = {
    near: camera.near, far: camera.far, mask: camera.layers.mask,
    at: camera.position.clone(), facing: camera.quaternion.clone(),
    hands: hands.object.parent, visible: hands.object.visible, title: title.near.parent,
  };
  const sky = night(kit, scene, g), illumination = lights(kit, scene, g);
  const floor = makeFloor(kit, scene, g);
  const devices = fixtures(kit, setting, scene, g);
  const place = (sea ? shore : works)(kit, setting, scene, g);
  const remember = memorySetting(kit, setting, g);
  kit.batch(setting);
  const signs = danger(kit, scene, g);
  const air = motes(kit, scene, g);
  const load = cargo(kit, scene, g, room);
  const bag = travellingBag(scene, state, g, load.food);
  const film = glass(renderer, scene, camera, g);
  scene.add(hands.object, title.near);
  camera.layers.enableAll();
  camera.near = .004;
  camera.far = 36;
  camera.updateProjectionMatrix();
  body.forget();
  figure.forget();
  let eye = p.y + THIEF.eye, sway = 0, tilt = 0, wish = {};
  const centre = new T.Vector3();

  function look(dt, choice) {
    wish = choice;
    dt = Math.min(dt, .1);
    if (state.free) {
      camera.position.set(...state.free.at);
      camera.lookAt(...state.free.to);
      return;
    }
    const climbing = p.climbing && !p.climbing.hop;
    eye += (p.y + THIEF.eye - (climbing ? .03 : 0) - eye) * Math.min(1, dt * (p.grounded ? 14 : 30));
    sway += p.speed * dt * (p.speed > .35 ? 40 : 62);
    const b = body.update(dt, g, input.yaw);
    g.pulse = b.pulse;
    const stride = clamp(p.speed / .2) * (p.grounded && !climbing ? 1 : .2) * (1 - clamp(b.low));
    tilt += ((climbing ? -.16 * Math.sin(Math.PI * p.climbing.t) : 0) - tilt) * Math.min(1, dt * 8);
    const step = Math.sin(sway * .5) * stride;
    camera.position.set(p.x + Math.cos(input.yaw) * step * .0022,
      eye + Math.abs(step) * .0028 + .0009 * Math.sin(g.night.clock * 1.7),
      p.z - Math.sin(input.yaw) * step * .0022);
    const lean = hands.lean?.(g, input);
    if (lean) camera.position.add(lean.offset);
    camera.position.add(b.offset);
    camera.position.y += figure.dip();
    const shiver = p.fear * p.fear * .0022;
    camera.rotation.set(input.pitch + b.pitch + (lean?.pitch ?? 0) + tilt + shiver * Math.sin(g.night.clock * 31),
      input.yaw + b.yaw + (lean?.yaw ?? 0) + shiver * Math.sin(g.night.clock * 27 + 1), .004 * step + b.roll);
    bag.aim(camera, dt);
    if (g.mode === "caught") {
      const t = smooth(.02, 1.23, g.since);
      camera.position.y -= .062 * t;
      camera.rotateZ(t * (sea ? -.38 : .4));
    }
    // A slab should stop his head just as it stopped his feet. This also
    // covers the camera lean on a pickup at the mouth of a low passage.
    if (!bag.open && !climbing) {
      centre.set(camera.position.x, p.y, camera.position.z);
      const top = Math.min(g.space.roof(p), g.space.roof(centre, .012));
      camera.position.y = Math.max(p.y + .033, Math.min(camera.position.y, p.y + top - .009));
      centre.set(p.x, camera.position.y, p.z);
      for (let i = 0; i < 4 && !g.space.clear(centre, camera.position, .006); i++)
        camera.position.lerp(centre, .5);
    }
  }
  function draw(dt) {
    dt = Math.min(.1, dt);
    hands.object.visible = !state.free;
    load.update();
    bag.arrange(dt);
    if (!state.free) {
      hands.update(dt, camera, g, g.night.clock, load.food);
      figure.update(dt, camera, g, wish, 1 - bag.open);
    }
    title.after();
    illumination(camera);
    sky(camera);
    air(renderer.domElement.height);
    floor();
    devices(dt);
    place(dt);
    remember();
    signs(camera);
    film.draw(dt, title);
  }
  function dispose() {
    before.hands.add(hands.object);
    hands.object.visible = before.visible;
    before.title.add(title.near);
    camera.near = before.near;
    camera.far = before.far;
    camera.layers.mask = before.mask;
    camera.position.copy(before.at);
    camera.quaternion.copy(before.facing);
    camera.updateProjectionMatrix();
    root.clear();
    scene.clear();
    kit.dispose();
    film.dispose();
    body.forget();
    figure.forget();
  }
  return { root, bag, draw, look, dispose };
}
