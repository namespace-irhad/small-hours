import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { THIEF } from "../../src/layout.js";
import { FLOOR, FURNITURE, STATIONS, focus, renderBody, shoeDust, spawn, walkDen } from "../../src/hearth/den.js";
import { SHELF, HOOK, underEye } from "../../src/hearth/home/shelves.js";
import { IDLE, controls, wish } from "../../src/hearth/input.js";
import { company } from "../../src/hearth/hints.js";
import { followSetting, hinges, winding } from "../../src/hearth/home/dial.js";

test("the folding links keep their length and lift each setting clear of the watch", () => {
  const p = new Vector3(), right = new Vector3(1, 0, 0);
  const arm = Array.from({ length: 5 }, () => new Vector3());
  for (const i of [0, 1]) for (let tick = 0; tick <= 120; tick++) {
    const t = tick / 120, angle = followSetting(i, t, p);
    if (t > .4 && t < .78) assert.ok(p.z > .06);
    const low = i ? .016 : .004 + .044 * Math.abs(Math.cos(angle - .29));
    assert.ok(p.applyAxisAngle(right, -.29).y + .133 - low >= .0689);
    hinges(i, t, arm);
    for (let j = 1; j <= 4; j++)
      assert.ok(Math.abs(arm[j].distanceTo(arm[j-1]) - .046) < 1e-6);
  }
  for (const i of [0, 1]) {
    const watch = winding();
    const ids = ["tide_ring", "sun_crumb"];
    watch.press(ids[i]);
    watch.press(ids[1-i]);
    watch.advance(.43);
    assert.ok(watch.progress(i) > .5 && watch.progress(1-i) < 0);
    watch.advance(.59);
    assert.ok(watch.progress(i) > 1 && watch.progress(1-i) > 0);
    watch.reset();
    assert.ok(watch.progress(0) > 1 && watch.progress(1) > 1);
  }
});

test("the drawer gives the right find from both heights and only for its owner", () => {
  const p = { x: 1.02, z: 4.197 };
  const profile = { gear: [], stock: { drawer: [], lining: [] } };
  function look(x, y, z) {
    p.yaw = Math.atan2(p.x - (1.69-z), p.z - (4.217+x));
    p.pitch = Math.atan2(y - THIEF.eye + .068*p.low, Math.hypot(1.69-z-p.x, 4.217+x-p.z));
    return underEye(profile, p);
  }
  for (const low of [0, 1]) {
    p.low = low;
    for (const [itemId, x, y] of SHELF) {
      const gaze = () => look(x, y+.018, .142);
      assert.equal(gaze(), undefined);
      profile.stock.lining.push({ itemId });
      assert.deepEqual(gaze(), { itemId, from: "lining", at: 0 });
      profile.stock.drawer.push(null, { itemId });
      assert.deepEqual(gaze(), { itemId, from: "drawer", at: 1 });
      profile.stock.lining.length = profile.stock.drawer.length = 0;
    }
    profile.gear = Object.keys(HOOK);
    for (const [fitting, [x,y,z]] of Object.entries(HOOK))
      assert.deepEqual(look(x, y+.015, z+.003), { fitting });
    profile.gear = [];
  }
});

test("dust records the surface and tread pressure without disclosing the return slip", () => {
  const salt = { id: "cellar", result: "home", goods: ["wax"], food: 0 };
  assert.deepEqual(shoeDust(salt, 17), { id: "cellar", deep: false, step: 17 });
  assert.ok(shoeDust({ ...salt, food: 1 }, 18).deep);
  assert.ok(shoeDust({ ...salt, goods: ["brass_key", "copper_wire"] }, 19).deep);
  assert.equal(shoeDust({ ...salt, result: "caught" }, 20), undefined);
});

test("the speaking line distinguishes split parties, lost connections and matching pins", () => {
  const line = { status: "online" }, model = { mode: "home", line };
  assert.match(company(model), /Waiting/);
  line.other = { online: true, away: true };
  assert.match(company(model), /still out/);
  model.mode = "house";
  assert.match(company(model), /together/);
  line.other.away = false;
  assert.match(company(model), /back home/);
  model.mode = "home";
  line.other.vote = "cellar";
  assert.match(company(model), /The Standing Sea/);
  line.other.online = false;
  assert.match(company(model), /disconnected/);
  line.status = "stalled";
  assert.match(company(model), /interrupted/);
});

test("both starts face the House. Every station can be approached, sighted and left", () => {
  for (const key of ["a", "b"]) assert.equal(focus(spawn(key)), "house");
  for (const [id, [x, y, z]] of Object.entries(STATIONS)) {
    const p = spawn(), input = { ...IDLE, z: -1 };
    let chosen;
    for (let i = 0; i < 700; i++) {
      input.yaw = Math.atan2(p.x - x, p.z - z);
      input.pitch = Math.atan2(y - THIEF.eye, Math.hypot(p.x - x, p.z - z));
      walkDen(p, 1 / 120, input);
      chosen = focus(p);
      if (chosen === id) break;
    }
    assert.equal(chosen, id);
    const body = { player: {}, body: {} };
    renderBody(body, p);
    assert.equal(body.player.x, p.x);
    assert.equal(body.player.speed, p.speed);
    assert.equal(body.body.low, p.low);
  }
});

test("the drawer floor and furniture hold at low render rates and feel consistent on diagonals", () => {
  for (let angle = 0; angle < 2 * Math.PI; angle += 0.1) {
    const p = spawn(), input = { ...IDLE, z: -1, x: 1, yaw: angle, run: true, low: angle > Math.PI };
    for (let i = 0; i < 64; i++) {
      walkDen(p, 0.1, input);
      assert.ok(p.x >= FLOOR.left + THIEF.radius && p.x <= FLOOR.right - THIEF.radius);
      assert.ok(p.z >= FLOOR.front + THIEF.radius && p.z <= FLOOR.back - THIEF.radius);
      assert.ok(p.speed <= 0.62 + 1e-12);
      for (const [l, r, f, b] of Object.values(FURNITURE)) {
        assert.ok(p.x <= l - THIEF.radius || p.x >= r + THIEF.radius || p.z <= f - THIEF.radius || p.z >= b + THIEF.radius);
      }
    }
  }
});

test("invalid input is clamped. One-off edges survive into only one ordered tick", () => {
  assert.deepEqual(wish({ x: Infinity, z: NaN, yaw: "8", take: 7, over: 999, use: true }), IDLE);
  assert.equal(wish({ x: 500 }).x, 1);
  const keys = controls();
  assert.equal(keys.receive(1, { x: 1, take: true, use: 1, look: true }, 1), true);
  assert.equal(keys.receive(2, { x: -1, look: true, yaw: 0.3 }, 1.015), true);
  assert.equal(keys.receive(1, { x: 1, drop: true }, 1.02), false);
  assert.equal(keys.receive(2, null, 1.03), false);
  const one = keys.read(1.04), two = keys.read(1.05), idle = keys.read(1.6);
  assert.equal(one.take, true);
  assert.equal(one.drop, false);
  assert.equal(one.use, 1);
  assert.equal(two.take, false);
  assert.equal(two.use, 0);
  assert.equal(two.x, -1);
  assert.equal(two.look, true);
  assert.equal(idle.x, 0);
  assert.equal(idle.look, false);
  assert.equal(idle.yaw, one.yaw);
});

test("hand-built far and near finds have finite metre-scale bounds and one geometry per finish", async () => {
  const { workshop } = await import("../../src/hearth/home/workshop.js");
  const { find } = await import("../../src/hearth/home/pieces.js");
  const { FINDS } = await import("../../src/hearth/catalog.js");
  for (const id of Object.keys(FINDS)) {
    const shop = workshop((name) => name);
    find(shop, id);
    const item = shop.assemble(id);
    assert.ok(item.children.length <= 3 && item.children.length);
    for (const mesh of item.children) {
      const g = mesh.geometry;
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), id);
      assert.ok(g.boundingSphere.radius < 0.1, id);
      g.computeBoundingBox();
      assert.ok(g.boundingBox.min.y > -0.005, id);
      assert.ok(g.boundingBox.max.y < 0.05, id);
    }
  }
});
