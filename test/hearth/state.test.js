import test from "node:test";
import assert from "node:assert/strict";
import { createGame, CHANGES } from "../../src/rules.js";
import { BYTES, fields, encoder, decoder } from "../../src/hearth/state.js";

test("the mirror accepts each compiled Blood variation, clearing old smoothing and preserving references", () => {
  const a = createGame(2), b = createGame(3);
  const player = b.player;
  const send = encoder(), read = decoder();
  for (let i = 0; i < CHANGES; i++) {
    a.begin(3 + i, i);
    b.begin(3 + i, i);
    b.smooth = true;
    b.update(0.02, { x: 1, z: 0, yaw: 0 });
    for (let step = 0; step < 50; step++) {
      a.update(1 / 30, { x: 1, z: -1, yaw: step * 0.02 });
      b.restore(read(send(a.bytes())));
      assert.strictEqual(b.player, player);
      assert.equal(player.x, a.player.x);
      assert.deepEqual(b.bytes(), a.bytes());
    }
  }
  assert.throws(() => b.restore(new Uint8Array(BYTES - 1)));
  assert.equal(send(a.bytes()).length, 0);
});

test("only chosen records cross the boundary, including array elements and booleans", () => {
  const a = createGame(2), b = createGame(3);
  a.player.x = 2;
  a.monster.arousal = 0.8;
  a.monster.hasTaken = true;
  a.night.orders[0].done = true;
  a.night.orders[1].done = true;
  a.body.hasSack = false;
  a.items[0].x = 0;
  const take = fields("monster night.orders.0 body.hasSack items.0");
  take(a, b);
  assert.notEqual(a.player.x, b.player.x);
  assert.equal(b.monster.arousal, 0.8);
  assert.equal(b.monster.hasTaken, true);
  assert.equal(b.night.orders[0].done, true);
  assert.equal(b.night.orders[1].done, false);
  assert.equal(b.body.hasSack, false);
  assert.equal(b.items[0].x, 0);
  assert.throws(() => fields("items.60"));
  assert.throws(() => fields("bad"));
});

test("bounded deltas handle sparse, empty, alternating, full and disconnected baselines", () => {
  const data = new Uint32Array(BYTES / 4), raw = new Uint8Array(data.buffer);
  const send = encoder(), read = decoder();
  for (const stride of [13, 2, 1, 50]) {
    for (let i = 0; i < data.length; i += stride) data[i] = 0xffffffff - stride - i;
    const bytes = send(raw);
    assert.ok(bytes.length <= BYTES + 4);
    assert.deepEqual(read(bytes), raw);
    assert.deepEqual(decoder()(encoder()(raw)), raw);
  }
  assert.throws(() => read(new Uint8Array([1, 2, 3])));
  assert.throws(() => read(new Uint8Array(8)));
  assert.throws(() => read(new Uint8Array([1, 0, 255, 255, 0, 0, 0, 0])));
  assert.throws(() => read(new Uint8Array([2, 0, 0, 0, 1, 0, 0, 0])));
});
