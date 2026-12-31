// A companion's Tab view uses the same inspection code and a second sack.
// Keep the camera, heap, pickup poses and temporary props on their own actor.
import * as T from "three";
import { travellingBag } from "hearth:travel";
import { benchFor, finishPacking } from "./travel-bag.js";
import { asset } from "../render/load.js";
import { createStash } from "../stash.js";
import mouthModel from "hearth:mouth";

// makeSack caches two finishes across every call. A traveller changes the
// environment map on those materials, and createStash attaches the near-hand
// light to every finish it sees. Give the visitor copies *before* either
// happens. Preserve the original cloth shader with its one existing bounce
// term, independent of the linen under the viewer's chin.
function ownMaterials(local, guest) {
  const used = new Set(), copies = new Map();
  local.object.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) used.add(m);
  });
  function copy(m) {
    if (!used.has(m)) return m;
    if (!copies.has(m)) copies.set(m, m.clone());
    return copies.get(m);
  }
  guest.object.traverse((o) => {
    if (o.material) o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
  });
  return () => {
    for (const [original, material] of copies) {
      material.customProgramCacheKey = () => original.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        original.onBeforeCompile.call(material, shader, renderer);
        if (shader.uniforms.uBack) shader.uniforms.uBack = { value: new T.Vector3() };
      };
    }
  };
}

function copyProp(source) {
  const out = source.isMesh ? new T.Mesh(source.geometry, source.material) : new T.Group();
  out.name = source.name;
  out.position.copy(source.position);
  out.quaternion.copy(source.quaternion);
  out.scale.copy(source.scale);
  out.castShadow = source.castShadow;
  out.receiveShadow = source.receiveShadow;
  out.userData.moves = true;
  // Three's default JSON copy loses live vector and quaternion handles.
  const { end, lid, lean } = source.userData;
  if (end) out.userData.end = { p: end.p.clone(), q: end.q.clone() };
  if (lid) out.userData.lid = lid.clone();
  if (lean) out.userData.lean = lean.clone();
  for (const child of source.children) out.add(copyProp(child));
  return out;
}

function travelProps(parent, g, original) {
  const out = new Map();
  for (const it of [...g.items, g.crumb]) {
    // One named model per find in the live adventure. Its grip is indexed by
    // the old item's name, but its shape can be a sun crumb or a watch part.
    const o = parent.children.find((child) => child.name === (it.cargo ?? it.name) && child.userData.moves);
    const source = o ?? original.get(it.name);
    if (!source) continue;
    const prop = copyProp(source);
    prop.position.set(0, 0, 0);
    prop.quaternion.identity();
    prop.scale.setScalar(1);
    out.set(it.name, prop);
  }
  return out;
}

export async function inspection(state, source, hands, root) {
  // linen() writes into its geometry. Decode the mouth again, but reuse the
  // already uploaded linen and food textures. The room still owns the shelf.
  const shell = mouthModel ? await asset(mouthModel) : null;
  const extra = Object.fromEntries(Object.entries(source.things.extra).map(([name, mesh]) => [name, copyProp(mesh)]));
  const things = Object.assign(new Map(source.things), {
    linen: source.things.linen, extra, char: { value: 1 },
    mouth: shell?.getObjectByName("mouth"), bed: shell?.getObjectByName("bed"),
  });
  const props = new Map(), holder = new T.Group(), kitchen = new T.Group();
  for (const [name, o] of state.room.food) props.set(name, copyProp(o));
  const input = { yaw: 0, pitch: 0, handX: 1, handY: 1 };
  const finish = ownMaterials(state.hands, hands);
  const sack = createStash({ things, scene: kitchen, food: props, house: state.house, hands, input });
  finish();
  // A worn bag has an empty packing transform. Give it the same parent as
  // the separate mouth so that both flavours have the same world space.
  if (!sack.nest.parent) kitchen.add(sack.nest);
  extra.tray.visible = extra.rail.visible = false;
  state.house.carry(sack.nest, sack.nest.name, [0, -9, 0]);
  const folded = { open: 0, raised: 0 };
  root.add(holder, kitchen);
  let pack = folded, food = props, travel, airborne;
  const hidden = [];

  function hide() {
    holder.clear();
    if (hands.stash === pack) hands.stash = sack;
    travel?.removeFromParent();
    travel = undefined;
    airborne = undefined;
    kitchen.visible = false;
    sack.on = false;
    sack.open = sack.raised = 0;
    sack.out = null;
    pack = folded;
    food = props;
  }

  function enter(mode, g, scene) {
    hide();
    if (mode === "house") {
      pack = sack;
      kitchen.visible = true;
    } else if (mode !== "home" && travellingBag) {
      travel = new T.Group();
      food = travelProps(scene.parent, g, props);
      const viewer = { stash: sack, hands, input };
      if (travellingBag.length === 5) {
        const kit = benchFor(scene.parent);
        // If a developer assembled the older cuts by hand and skipped the
        // compatibility step, a visitor still has working hands and cloth.
        if (!kit && sack.travelling) pack = finishPacking(sack.travelling(travel, input, g, food), g, food);
        else pack = travellingBag(kit, travel, viewer, kit ? g : { ...g, gear: new Set() }, food);
      } else pack = travellingBag(travel, viewer, g, food);
      airborne = [...g.items, g.crumb];
      root.add(travel);
    }
    for (const prop of food.values()) holder.add(prop);
  }

  function followSelection(g) {
    input.yaw = g.player.yaw;
    input.pitch = g.player.pitch;
    // A selected item index is enough to place the remote hand. Nothing
    // from the viewer's mouse, keyboard, aim or open bag is consulted.
    input.handX = input.handY = 1;
    const item = g.items[g.keep.over];
    if (!item || !pack.open || !g.player.bag.includes(item)) return;
    if (pack === sack || pack.inspection) {
      const pos = pack.lies?.[item.name]?.p;
      if (pos) { input.handX = pos.x; input.handY = -pos.z; }
    } else {
      const pos = food.get(item.name)?.position;
      if (!pos) return;
      const { left, right } = pack;
      const dx = pos.x - (left.x + right.x) * .5, dz = pos.z - (left.z + right.z) * .5;
      const angle = Math.atan2(left.z - right.z, right.x - left.x);
      input.handX = dx * Math.cos(angle) - dz * Math.sin(angle);
      input.handY = -dx * Math.sin(angle) - dz * Math.cos(angle);
    }
  }

  function draw(dt, camera, game, clock) {
    const p = game.player;
    followSelection(game);
    for (const prop of food.values()) prop.visible = false;
    for (const it of airborne ?? game.items) {
      const obj = food.get(it.name);
      if (!obj) continue;
      const carried = p.carrying === it || (it.inHand && (p.act?.item === it || (it.name === "match" && game.keep.lit)));
      // Until it lands, a thrown good is still the thrower's responsibility.
      // The other world's loose copy is hidden until the authoritative release.
      obj.visible = carried || !!(airborne && it.flying);
      if (!it.inHand && !it.bagged && !carried) {
        obj.position.set(it.x, it.y, it.z);
        obj.rotation.set(0, it.turn ?? 0, 0);
        obj.scale.setScalar(1);
      }
      if (pack === sack && carried) {
        // Both Blood records know the hand is occupied. Draw the prop in
        // that hand once, with no lingering copy on the kitchen floor.
        const loose = state.room.food.get(it.name);
        if (loose?.visible) {
          hidden.push(loose);
          loose.visible = false;
        }
      }
    }
    if (pack === sack) {
      pack.lean(camera, game, dt);
      pack.update(dt, game, clock);
      if (pack.nest.visible) state.house.shade(pack.nest, dt);
    } else if (pack !== folded) {
      pack.aim(camera, dt);
      pack.arrange(dt);
    }
    // The legacy hands read the current inspector from the page. Scope this
    // reference to the synchronous pose update. Never lend the first camera.
    const own = state.stash;
    try {
      state.stash = pack;
      hands.update(dt, camera, game, clock, food);
    } finally { state.stash = own; }
    if (pack !== sack && pack !== folded) pack.contents?.();
    return 1 - pack.open;
  }

  return {
    enter, draw, hide,
    get openSack() { return pack === sack ? sack : null; },
    restore() {
      for (const prop of hidden) prop.visible = true;
      hidden.length = 0;
    },
  };
}
