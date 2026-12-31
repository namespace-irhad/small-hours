import assert from "node:assert/strict";
import test from "node:test";
import { EventEmitter, once } from "node:events";
import { createLine, invite } from "../../src/hearth/line.js";
import { createRelay } from "../../server/relay.js";
import { newProfile, publicHome } from "../../src/hearth/ledger.js";

const cache = () => {
  const values = new Map();
  return {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, val) => values.set(name, val),
    removeItem: (name) => values.delete(name),
  };
};

function page(location, store = cache()) {
  const received = new EventEmitter(), log = [];
  const line = createLine({
    location, storage: () => store,
    profile: (owner) => ({ home: owner ? publicHome(newProfile()) : undefined, routes: ["house"], equippedIds: [] }),
    hear(m) { if (m.type !== "frame") log.push(m); received.emit("message", m); },
  });
  function wait(type, check = () => true) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { received.off("message", take); reject(Error("No " + type)); }, 5200);
      function take(m) {
        if (m.type !== type || !check(m)) return;
        received.off("message", take);
        clearTimeout(timeout);
        resolve(m);
      }
      received.on("message", take);
    });
  }
  return { line, wait, log };
}

test("a file or unavailable socket has no implicit connection and a safe fallback", () => {
  const p = page(new URL("file:///Games/Small-Hours.html"));
  assert.equal(p.line.status, "apart");
  assert.equal(p.line.resume(), false);
  assert.equal(p.line.join("?!"), false);
  assert.equal(p.line.status, "apart");
  p.line.host();
  assert.equal(p.line.status, "apart");
  assert.match(p.log.at(-1).text, /solo/);
  assert.equal(invite(new URL("http://localhost:4343/#join=abc234")), "ABC234");
  assert.equal(invite(new URL("http://localhost:4343/#join=not-a-code")), "");
});

test("the actual browser transport connects lazily by invitation, moves and resumes in a new instance", async (t) => {
  const relay = createRelay();
  relay.http.listen(0, "127.0.0.1");
  await once(relay.http, "listening");
  t.after(() => relay.close());
  const here = new URL("http://127.0.0.1:" + relay.http.address().port + "/Small-Hours.html?test");
  const store = cache();
  const a = page(here), b = page(here, store);
  assert.equal(relay.rooms.size, 0);
  a.line.host();
  await a.wait("room");
  const url = new URL(a.line.link);
  assert.equal(url.search, "");
  assert.ok(invite(url));
  b.line.join(invite(url));
  await b.wait("room");
  assert.notEqual(a.line.id, b.line.id);
  const pending = b.wait("frame", (m) => m.ack === 1 && m.bodies.find((it) => it.id === "b").pose.x > 0.97);
  b.line.input({ x: 1 });
  await pending;
  assert.ok(b.line.latency.length);
  const newer = page(here, store);
  assert.equal(newer.line.resume(), true);
  await newer.wait("room");
  assert.equal(newer.line.code, a.line.code);
  assert.equal(newer.line.id, "b");
  assert.equal(newer.line.status, "online");
  newer.line.leave();
  a.line.leave();
  assert.equal(a.line.code, "");
});
