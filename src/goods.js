// The food that is not on the kitchen table: the models of next/food in the places of the layout.
import * as T from "three";
import { FOOD } from "./layout.js";
import { loadGoods as load } from "./food/load.js";
import { roomMaterial } from "./room/material.js";
import { asset, loadAll } from "./render/load.js";
import model from "../assets/food/more.glb.gz";
import color from "../assets/food/more-color.webp";
import rough from "../assets/food/more-shape.webp";

// The string at home: along the back of the plank and down its end.
const STRING = [[0.655, 0.0365, 2.925], [0.759, 0.0365, 2.928], [0.862, 0.0365, 2.925], [0.965, 0.0365, 2.918], [1.012, 0.0365, 2.83], [1.02, 0.0365, 2.73]].map(([x, y, z]) => ({ x, y, z }));
export async function loadGoods() {
  const all = await load([[0.004, 0.0015, 0.0004], [0.006, 0.005, 0.006]]), goods = new Map(FOOD.filter((f) => all.has(f.name)).map((f) => [f.name, all.get(f.name)]));
  // The wheel of cheese and the pear: made here, art/shapes.py.
  const [meshes, [map], [shape]] = await Promise.all([asset(model), loadAll([color]), loadAll([rough])]);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = shape.anisotropy = 8;
  for (const name of ["wheel", "pear"]) {
    const mesh = meshes.getObjectByName(name), group = new T.Group();
    mesh.material = roomMaterial({ map, shape, fill: [[0.004, 0.0015, 0.0004], [0.006, 0.005, 0.006]] });
    mesh.castShadow = mesh.receiveShadow = true;
    group.name = name;
    group.add(mesh);
    goods.set(name, group);
  }
  goods.update = foods(goods, all);
  return goods;
}

// What the rules say of them, drawn: the string knot by knot, the pot that leans, the lid, the
// broken egg, the drops. After next/food-rules/room/foods.js.
const THICK = 0.0135, LINK = 0.104, LID = 0.046; // the knob of the lid above its rim
function foods(goods, all) {
  const q = new T.Quaternion(), axis = new T.Vector3(), UP = new T.Vector3(0, 1, 0), last = new T.Vector3();
  const string = goods.get("sausages"), pot = goods.get("honey"), pie = goods.get("pie"), lid = pie.children[1], up = lid.position.y, apple = goods.get("apple");
  // The fish lies along x in its file. It hangs by the tail, and so he holds it.
  const fish = goods.get("fish"), hung = new T.Group();
  hung.add(...fish.children), fish.add(hung);
  // It rolls about its middle, not about its foot.
  const core = new T.Group(), ball = apple.children[0];
  apple.add(core), core.add(ball), (core.position.y = 0.035), (ball.position.y = -0.035);
  // What leans in his arms, so that the hands stay where they are.
  const leans = new T.Group();
  leans.add(...pot.children), pot.add(leans);
  pot.userData.lean = leans.quaternion;
  // They are carried through the rooms like the food, see play.js.
  const open = new T.Group(), mess = all.get("egg-broken"), one = all.get("honey-drop"), drops = [];
  goods.loose = new Map([["lid", open], ["egg-broken", mess]]);
  for (let i = 0; i < 60; i++) { const d = one.clone(); d.rotation.y = i * 2.4; d.scale.setScalar(1.5 + 0.8 * Math.abs(Math.sin(i * 7.3))); drops.push(d); }
  goods.drops = drops;
  for (const o of [open, mess, ...drops]) o.visible = false;
  for (const o of [hung, core, leans, open]) o.userData.moves = true;
  const end = (string.userData.end = { p: new T.Vector3(), q: new T.Quaternion() }), turned = new T.Euler();
  pie.userData.lid = new T.Vector3();
  let rise = 0, slide = 0, shown = -1, swing = 0;
  return function update(dt, game, clock) {
    const g = game.goods, item = (n) => (item[n] ??= game.items.find((i) => i.name === n));
    const it = item("sausages");
    if (string.visible) {
      // At home the string hangs over the edge of the plank, else from its nail or behind his hand.
      let at = it.home ? STRING : g.down ? g.knots : Array.from({ length: 6 }, (_, i) => ({ x: it.x, y: it.y + LINK * i, z: it.z }));
      // He holds the last one up; the others follow it over the floor.
      rise += ((it.held ? 1 : 0) - rise) * Math.min(1, dt * 6);
      if (rise > 0.01 && !it.home && g.down) {
        const p = game.player, k = rise * Math.max(0, 1 - 0.08 / (Math.hypot(p.x - at[0].x, p.z - at[0].z) || 1)); // as far as his arm goes
        at = at.map(({ x, y, z }) => ({ x, y, z }));
        (at[0].x += (p.x - at[0].x) * k), (at[0].z += (p.z - at[0].z) * k), (at[0].y += 0.07 * rise);
        for (let i = 1; i < 6; i++) {
          const a = at[i - 1], b = at[i], y = Math.max(b.y, a.y - LINK * 0.8), d = Math.sqrt(Math.max(1e-6, LINK ** 2 - (y - a.y) ** 2)) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
          at[i] = { x: a.x + (b.x - a.x) * d, y, z: a.z + (b.z - a.z) * d };
        }
      }
      // Where the hand takes it, with the rest towards -x. On the nail: away from him.
      const a0 = at[0], b0 = at[1], far = Math.hypot(b0.x - a0.x, b0.z - a0.z), p0 = game.player;
      end.p.set(a0.x, a0.y + THICK, a0.z);
      far > 0.02 ? axis.set(a0.x - b0.x, a0.y - b0.y, a0.z - b0.z) : axis.set(p0.x - a0.x, 0, p0.z - a0.z);
      end.q.setFromEuler(turned.set(0, Math.atan2(-axis.z, axis.x), Math.atan2(axis.y, Math.hypot(axis.x, axis.z)), "YXZ"));
      string.position.set(at[0].x, at[0].y, at[0].z), string.rotation.set(0, 0, 0);
      string.children.forEach((m, i) => {
        const a = at[i], b = at[i + 1], flat = Math.hypot(b.x - a.x, b.z - a.z);
        m.position.set(a.x - at[0].x, a.y - at[0].y + THICK, a.z - at[0].z);
        m.rotation.set(0, Math.atan2(a.z - b.z, b.x - a.x), Math.atan2(b.y - a.y, flat), "YXZ");
      });
    }
    const f = item("fish"), held = game.player.act, laid = game.keep.open > 0 && (f.bagged || (held?.kind === "out" && held.item.name === "fish")), stands = !laid && !(fish.userData.flat && (held?.kind === "loot" || held?.kind === "full") && held.item.name === "fish") && (f.home || f.inHand || (f.bagged && !game.keep.open) || (f.asleep && Math.hypot(f.x - f.at[0], f.y - f.at[1], f.z - f.at[2]) < 0.01)), flat = f.bagged && game.keep.open > 0;
    hung.position.y = stands ? 0.124 : 0;
    hung.rotation.z = stands ? Math.PI / 2 : 0;
    const a = item("apple"), way = Math.hypot(a.x - last.x, a.z - last.z);
    if (way > 1e-5 && way < 0.2 && !a.bagged && !a.home && !a.inHand) {
      axis.set(a.z - last.z, 0, last.x - a.x).normalize().applyQuaternion(q.setFromAxisAngle(UP, -apple.rotation.y));
      core.quaternion.premultiply(q.setFromAxisAngle(axis, way / 0.036));
    }
    last.set(a.x, 0, a.z);
    swing = g.tilt;
    leans.rotation.set(-0.35 * swing * (1 + Math.sin(clock * 6.7)) * 0.7, 0, 0.55 * swing * Math.sin(clock * 5.1));
    for (const e of game.events) if (e.type === "clink") slide = 1;
    slide = Math.max(0, slide - dt * 3);
    if (g.lidOff && lid.parent !== open) open.add(lid), lid.position.set(0, 0, 0);
    if (!g.lidOff && lid.parent === open) pie.add(lid);
    if ((open.visible = g.lidOff && !item("pie").home)) open.position.set(g.lid.x, g.lid.y, g.lid.z);
    if (!g.lidOff) lid.position.set(0.006 * slide * Math.sin(clock * 37), up + 0.003 * slide * Math.abs(Math.sin(clock * 29)), 0.005 * slide * Math.cos(clock * 31));
    // His hand takes it off and lays it beside the dish, where the rules will have it, see src/holds.js.
    const act = game.player.act;
    if (act?.kind === "lid" && !g.lidOff) {
      const s = Math.sin(game.player.yaw), c = Math.cos(game.player.yaw), t = T.MathUtils.smoothstep(act.t, 0.3, 0.85);
      axis.set(c * 0.17, 0, -s * 0.17).applyQuaternion(q.copy(pie.quaternion).invert()).multiplyScalar(t);
      lid.position.x += axis.x, lid.position.z += axis.z, lid.position.y += -up * t + 0.06 * Math.sin(Math.PI * t);
    }
    lid.updateWorldMatrix(true, false);
    lid.localToWorld(pie.userData.lid.set(0, LID, 0));
    if ((mess.visible = g.broken)) mess.position.set(g.mess.x, g.mess.y + 0.001, g.mess.z), (goods.get("egg").visible = false);
    const wet = game.trail.filter((m) => m.kind === "honey").slice(-drops.length);
    if (shown !== wet.length || wet.length === drops.length) drops.forEach((d, i) => { const m = wet[i]; if ((d.visible = !!m)) d.position.set(m.x, m.y + 0.0005, m.z); });
    shown = wet.length;
  };
}
