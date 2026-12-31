// Compatibility for the first four-way snapshot. Only loaded when the
// disposable integration detects a worn bag plus the old two-mesh traveller.
// Keep Character's own cloth, inspection, pile, hand targets and camera.
// The journey contributes only what can stand on the current landing.
import { Group, MathUtils } from "three";
import { createStash } from "../stash.js";
import { finishPacking } from "./travel-bag.js";
import { settler } from "../settle.js";

function landings(g) {
  let search, bridge;
  return (p, yaw) => {
    if (bridge !== g.level.shortcut.active || !search) {
      bridge = g.level.shortcut.active;
      search = settler(g.level.boxes.filter(b => b.active));
    }
    const around = g.items.filter(i => !i.bagged && !i.away && !i.inHand &&
      i.y >= p.y - .05 && i.y < p.y + .13).map(i => ({
      x: i.x, z: i.z, r: .39 * Math.max(i.size[0], i.size[2]),
    }));
    return search(p, yaw, .172 - .088 * g.body.low, around);
  };
}

export function wornBag(root, state, g, food) {
  const { hands, input } = state;
  // createStash also looks after the kitchen rail, the thread on its edge
  // and the match. Give those inactive props a local parent. The real hands
  // have already been lit in the House and must not receive that shader twice.
  const scene = new Group(), extra = { rail: new Group(), tray: new Group(), line: new Group(), knot: new Group() };
  const pack = createStash({
    things: { extra, char: { value: 1 } }, scene, food, house: state.house,
    hands: { object: new Group() }, input, landing: landings(g),
  });
  root.add(pack.nest);
  pack.nest.visible = false;
  const ordinary = hands.stash;
  hands.stash = pack;
  pack.nest.addEventListener("removed", () => {
    if (hands.stash === pack) hands.stash = ordinary;
  });
  const nativeRoom = pack.room;
  pack.room = () => nativeRoom(g.player);
  // A read-only view leaves the Adventure object and its own open/close
  // clock intact. It has no lit match or House line to run in the background.
  const keep = { line: { y: 0 }, foot: 0, lineOn: false, flare: 0, get open() { return g.keep.open; } };
  const view = Object.assign(Object.create(g), { keep });
  pack.aim = (camera, dt) => {
    pack.lean(camera, view, dt);
    if (g.keep.open) {
      const d = pack.yaw - input.yaw;
      input.yaw = MathUtils.damp(input.yaw, input.yaw + Math.atan2(Math.sin(d), Math.cos(d)), 12.5, dt);
    }
  };
  pack.arrange = dt => pack.update(dt, view, g.night.clock);
  return finishPacking(pack, g, food);
}
