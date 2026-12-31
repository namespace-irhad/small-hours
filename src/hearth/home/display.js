import * as T from "three";
import { LAYER, cord, brass, coats, workshop } from "./workshop.js";
import { routeTable } from "./routes.js";
import { carpentry, FLAMES } from "./carpentry.js";
import { keepsakes } from "./keepsakes.js";
import { find } from "./pieces.js";
import { pinLight } from "./glint.js";
import { openPockets } from "./pocket.js";
import { tracks } from "./traces.js";
import { aperture, lint } from "./optics.js";
import { MEMORY_SECONDS } from "../wire.js";

// Four lamps is the house's shader contract. Borrow them for the exposure of
// this room only. Restore every lamp before the house's next visibility pass.
const MASK = 1 << LAYER | 1;
const candles = FLAMES.map(([x, y, z, , h]) => [x, y + h + 0.031, z]);
const pools = [
  [[0.413, 0.207, 3.578], [0.91, 0.123, 3.404], [1, 0.53, 0.21], 0.122],
  [candles[1], [1.615, 0.112, 3.96], [1, 0.46, 0.17], 0.086],
  [candles[2], [1.045, 0.184, 4.637], [1, 0.59, 0.26], 0.101],
  [[0.012, 0.338, 4.142], [0.71, 0.026, 3.755], [0.38, 0.66, 1], 0.124],
];

function lend({ house, camera, picture, game }) {
  const lamps = house.lamps.map(({ light }) => {
    const { shadow, target } = light, eye = shadow.camera;
    const pos = new T.Vector3(), aim = new T.Vector3(), color = new T.Color();
    let intensity, angle, penumbra, reach, mask, near, far, bias, normal;
    return {
      take(i, flicker, refresh) {
        pos.copy(light.position); aim.copy(target.position); color.copy(light.color);
        intensity = light.intensity; angle = light.angle; penumbra = light.penumbra;
        reach = light.distance; mask = eye.layers.mask; near = eye.near; far = eye.far;
        bias = shadow.bias; normal = shadow.normalBias;
        const [where, toward, tint, power] = pools[i];
        light.position.set(...where);
        target.position.set(...toward);
        light.color.setRGB(...tint);
        light.intensity = power * flicker;
        light.angle = 1.37;
        light.penumbra = 0.42;
        light.distance = 2.15;
        eye.layers.mask = MASK;
        eye.near = 0.011;
        eye.far = 2.15;
        eye.updateProjectionMatrix();
        shadow.bias = -0.00024;
        shadow.normalBias = 0.0009;
        shadow.needsUpdate = refresh || !shadow.map;
      },
      give() {
        light.position.copy(pos); target.position.copy(aim); light.color.copy(color);
        light.intensity = intensity; light.angle = angle; light.penumbra = penumbra;
        light.distance = reach; eye.layers.mask = mask; eye.near = near; eye.far = far;
        shadow.bias = bias; shadow.normalBias = normal;
        eye.updateProjectionMatrix();
      },
    };
  });
  const point = new T.Vector3();
  let frame = 0, next = 0, yaw = 0, pitch = 0;
  return {
    take(levels, clock, company) {
      camera.layers.mask = MASK;
      let strongest = 0;
      for (let i = 0; i < lamps.length; i++) {
        const [at, , , power] = pools[i], d = camera.position.distanceToSquared(point.set(...at));
        const strength = power / (0.04 + d);
        if (strength > strongest) { strongest = strength; picture.toward.set(...at); }
      }
      // The candles vary in intensity, but their positions stay fixed. When
      // a lone thief stands still only slow breathing casts a moving shadow.
      const p = game.player;
      const moving = company || p.speed > .018 || Math.abs(yaw - p.yaw) + Math.abs(pitch - pitch) > .04;
      const due = !frame || moving || clock >= next;
      for (let i = 0; i < lamps.length; i++) lamps[i].take(i, levels[i] ?? 1, !frame || (due && i === frame % 4));
      if (due) {
        yaw = p.yaw; pitch = p.pitch;
        next = clock + .09;
        frame++;
      }
      picture.uniforms.exposure.value = 2.26;
      picture.haze.fireLight.value.set(0, 0, 0);
      picture.haze.candleLight.value.set(0, 0, 0);
    },
    give() { for (const lamp of lamps) lamp.give(); },
    release() {
      frame = 0;
      for (const lamp of house.lamps) lamp.drawn = 0;
      picture.forget();
    },
  };
}

function room(state, coat) {
  let view;
  const shop = workshop(coat);
  const build = carpentry(shop), pins = routeTable(shop, () => view, coat), shelf = keepsakes(shop, coat);
  const draught = lint(shop, candles), dust = tracks(shop);
  const object = shop.assemble("The drawer behind the bed"), light = lend(state);
  state.scene.add(object);
  return {
    object,
    before(clock, model, peer) {
      view = model;
      object.visible = true;
      const company = model.line.other?.online && !model.line.other.away;
      const levels = build(clock, model.online, company);
      const lightOnWall = aperture(model.projection);
      coat.glints.set(levels[0], levels[1], levels[2], lightOnWall);
      coat.tide.value = MEMORY_SECONDS - model.projection;
      draught(clock, lightOnWall, state.renderer.domElement.height);
      pins(clock);
      shelf(model, clock);
      dust.show(clock, model, state.figure.gait.feet, peer?.feet);
      light.take(levels, clock, company);
    },
    after() { light.give(); },
    hide() {
      if (!object.visible) return;
      object.visible = false;
      dust.clear();
      coat.glints.set(1, 1, 1, 0);
      light.release();
    },
  };
}

function litter(state, coat, finds) {
  const holder = new T.Group();
  holder.name = "Above the skirting board";
  state.scene.add(holder);
  const catchLight = pinLight();
  const pieces = finds.map((f, i) => {
    const b = workshop(coat, i + 327, null);
    find(b, f.itemId);
    b.wire([[-0.033, 0.001, -0.012], [-0.019, 0.0017, 0.012], [-0.029, 0.001, 0.032],
      [-0.007, 0.001, 0.032]], 0.0011, cord);
    b.knob([-0.031, 0.002, -0.009], 0.0027, brass);
    const obj = b.assemble(f.itemId);
    let padding;
    if (f.itemId === "silver_spoon" || f.itemId === "brass_key") {
      const c = workshop(coat, i + 79, null);
      if (f.itemId === "silver_spoon") {
        c.knob([-.045, .0065, 0], [.022, .0057, .013], 0xf3cc76, "paint");
        c.knob([.065, .0053, .001], [.01, .0051, .009], 0xffdf90, "paint");
      } else {
        c.knob([.031, .0056, .011], [.014, .0052, .0088], 0xffdf90, "paint");
        c.knob([.024, .0043, .014], [.006, .0038, .0062], 0xf3cc76, "paint");
      }
      padding = c.assemble("wax on the edge");
      obj.add(padding);
    }
    holder.add(obj);
    return { obj, padding, glint: catchLight(obj, i) };
  });
  return { holder, show(items, clock) {
    holder.visible = true;
    pieces.forEach(({ obj, padding, glint }, i) => {
      const f = items[i];
      obj.visible = !f.owner;
      if (!obj.visible) return;
      if (obj.userData.id !== f.id || obj.userData.version !== f.version) {
        obj.userData.id = f.id;
        obj.userData.version = f.version;
        obj.position.set(f.x, f.y + .001 * f.rest + .0004, f.z);
        obj.rotation.y = f.turn ?? .46 * i + .17;
        if (padding) padding.visible = !!f.padded;
        state.house.follow(obj, f.x, f.y + .02, f.z, .079);
      }
      glint(state.camera, clock);
    });
  } };
}

export function displays(state) {
  const coat = coats(state.room.maps);
  const pockets = openPockets(state, coats(state.room.maps, .82));
  let den, items, borrowed = false;
  return {
    before(clock, model, peer) {
      pockets(model, peer?.openSack);
      if (model.mode === "home") {
        den ??= room(state, coat);
        den.before(clock, model, peer);
        borrowed = true;
      } else den?.hide();
      if (model.mode === "house") {
        items ??= litter(state, coat, model.finds);
        items.show(model.finds, clock);
      } else if (items) items.holder.visible = false;
    },
    after() {
      if (borrowed) den.after();
      borrowed = false;
    },
    get object() { return den?.object; },
  };
}
