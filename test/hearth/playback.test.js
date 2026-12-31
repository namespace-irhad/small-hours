import assert from "node:assert/strict";
import test from "node:test";
import { createGame } from "../../src/rules.js";
import { playback } from "../../src/hearth/playback.js";
import { IDLE } from "../../src/hearth/input.js";
import { spawn } from "../../src/hearth/den.js";
import { houseFinds } from "../../src/hearth/house-run.js";
import { Room } from "../../server/room.js";

const at = (id, fields = {}) => ({ id, pose: { ...spawn(id), ...fields } });

test("the local eye follows present controls while a visitor takes the short arc across the seam", () => {
  const input = { ...IDLE }, game = createGame(), model = {};
  const pair = playback(model, input, game, "a");
  pair.push({ token: "", step: 50, count: 0, projection: 7, events: [], bodies: [at("a"), at("b", { yaw: 3.1 })] });
  pair.paint(.016);
  assert.equal(game.player.x, .79);
  assert.equal(pair.guest.player.x, .97);
  assert.equal(model.projection, 7);
  input.yaw = .42;
  pair.push({ token: "", step: 56, count: 1, projection: 6.95, events: [],
    bodies: [at("a", { yaw: .14 }), at("b", { yaw: -3.1, x: 1 })] });
  pair.paint(.025);
  assert.equal(model.countdown, 1);
  assert.equal(game.player.yaw, .42);
  assert.equal(Math.abs(pair.guest.player.yaw), Math.PI);
  assert.ok(Math.abs(pair.guest.player.x - .985) < .0001);
  pair.paint(.025);
  assert.equal(pair.guest.player.x, 1);
  pair.push({ token: "", step: 54, bodies: [] });
  assert.equal(pair.step, 56);
  pair.push({ token: "", step: 62, bodies: [at("a")], events: [] });
  assert.equal(pair.guest, null);
});

test("two observers consume both real Blood deltas and deliver a sound only once", () => {
  const room = new Room("ABCDEF", {});
  const open = (op) => {
    const c = { game: createGame(), input: { ...IDLE }, model: {}, writable: () => true, close() {},
      send(data) {
        const msg = JSON.parse(JSON.stringify(data));
        if (msg.type === "start") {
          const t = c.ticket = msg.ticket;
          c.game.begin(t.seed, t.change);
          c.model.finds = houseFinds(t.seed);
          c.read = playback(c.model, c.input, c.game, t.actorId, "house", t);
        } else if (msg.type === "frame" && msg.token) c.read.push(msg);
      } };
    assert.equal(room.connect(c, { op }), null);
    c.receive({ type: "touch", object: "house", aim: spawn(op === "host" ? "a" : "b") });
    return c;
  };
  const a = open("host"), b = open("join");
  const step = (n) => { for (let i = 0; i < n; i++) room.tick(); };
  step(180);
  const token = a.ticket.token;
  assert.equal(token, b.ticket.token);
  for (const [who, x, yaw] of [[a, -1, .19], [b, 1, -.42]])
    who.receive({ type: "input", token, seq: 1, wish: { x, yaw, run: true } });
  step(48);
  a.input.yaw = 1;
  a.read.paint(.1);
  b.read.paint(.1);
  assert.equal(a.game.player.yaw, 1);
  assert.equal(a.game.fresh, false);
  assert.equal(b.game.night.clock, a.game.night.clock);
  assert.equal(a.game.player.x, b.read.guest.player.x);
  assert.notEqual(a.game.player.x, b.game.player.x);
  assert.equal(a.game.player.x, room.members.get("a").actor.game.player.x);
  assert.equal(a.game.walker.x, b.game.walker.x);
  assert.equal(a.game.monster.arousal, b.game.monster.arousal);
  assert.notEqual(a.read.guest, b.game);
  const seat = room.members.get("a");
  room.tell("a", { type: "clink", from: "b" });
  room.frame(seat);
  a.read.paint(.02);
  assert.equal(a.game.events.filter((e) => e.type === "clink").length, 1);
  a.read.paint(.02);
  assert.equal(a.game.events.length, 0);
  const clock = a.game.night.clock;
  a.read.push({ step: 999999, token: "last-time", events: [], bodies: [{ id: "a", patch: "invalid" }] });
  assert.equal(a.game.night.clock, clock);
  room.close();
});
