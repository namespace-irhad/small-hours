import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createRelay } from "../../server/relay.js";
import { INVITE, VERSION } from "../../src/hearth/wire.js";

async function network(t, manual = false) {
  const relay = createRelay({ manual });
  relay.http.listen(0, "127.0.0.1");
  await once(relay.http, "listening");
  t.after(() => relay.close());
  const host = "127.0.0.1:" + relay.http.address().port;
  const url = "ws://" + host + "/hearth";
  async function link(op, data = {}) {
    const socket = new WebSocket(url, { origin: "http://" + host });
    const items = [], listeners = new Set();
    socket.on("message", (bytes) => {
      const msg = JSON.parse(bytes.toString());
      for (const take of listeners) if (take(msg)) return;
      if (msg.type !== "frame") items.push(msg);
    });
    socket.on("error", () => {});
    await once(socket, "open");
    const send = (m) => socket.send(JSON.stringify(m));
    function wait(type, check = () => true) {
      const matches = (m) => m.type === type && check(m);
      const old = items.findIndex(matches);
      if (old >= 0) return Promise.resolve(items.splice(old, 1)[0]);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          listeners.delete(take);
          reject(Error("No " + type + " from relay"));
        }, 5000);
        function take(m) {
          if (!matches(m)) return false;
          listeners.delete(take);
          clearTimeout(timer);
          resolve(m);
          return true;
        }
        listeners.add(take);
      });
    }
    send({ type: "hello", op, v: VERSION, ...data });
    return { socket, send, wait };
  }
  return { relay, url, host, link };
}

test("two real sockets choose a night, get the same token and bodies, and share a wick return", async (t) => {
  const { link } = await network(t);
  const a = await link("host");
  const welcome = await a.wait("welcome");
  assert.match(welcome.code, INVITE);
  const b = await link("join", { code: welcome.code.toLowerCase() });
  assert.equal((await b.wait("welcome")).id, "b");
  const two = await a.wait("room", (m) => m.members.length === 2);
  assert.equal(two.members[1].online, true);
  a.send({ type: "touch", object: "house", aim: { yaw: 0 } });
  b.send({ type: "touch", object: "house", aim: { yaw: 0.357 } });
  const [{ ticket: first }, { ticket: second }] = await Promise.all([a.wait("start"), b.wait("start")]);
  assert.equal(first.token, second.token);
  assert.equal(first.seed, second.seed);
  const body = await b.wait("frame", (m) => m.token === first.token);
  assert.deepEqual(body.bodies.map((actor) => actor.id), ["a", "b"]);
  let seq = 0;
  const hold = () => a.send({ type: "input", seq: ++seq, token: first.token, wish: { yaw: 0.55, hold: true } });
  const ongoing = setInterval(hold, 100);
  t.after(() => clearInterval(ongoing));
  hold();
  const [{ receipt: one }, { receipt: twoReceipts }] = await Promise.all([a.wait("slip"), b.wait("slip")]);
  assert.equal(one.result, "home");
  const { trace: keeper, ...ourReturn } = one;
  const { trace: guest, ...theirReturn } = twoReceipts;
  assert.deepEqual(ourReturn, theirReturn);
  assert.deepEqual(keeper[0], [70, 262, 0, 0]);
  assert.deepEqual(guest[0], [84, 262, 0, 0]);
  assert.equal(keeper.at(-1)[2], guest.at(-1)[2]);
  assert.equal(one.token, first.token);
});

test("rooms, resume keys and luggage are isolated even across a socket replacement", async (t) => {
  const { link, relay } = await network(t, true);
  const one = await link("host", { home: { soldIds: ["brass_key"] } });
  const two = await link("host", { home: { soldIds: ["mirror_shard"] } });
  const a = await one.wait("welcome"), b = await two.wait("welcome");
  assert.notEqual(a.code, b.code);
  const other = await link("resume", { code: b.code, secret: a.secret });
  assert.ok((await other.wait("closed")).text);
  const guest = await link("join", { code: b.code });
  const seat = await guest.wait("welcome");
  assert.deepEqual((await guest.wait("room")).home.soldIds, ["mirror_shard"]);
  const extra = await link("join", { code: b.code });
  assert.match((await extra.wait("closed")).text, /in use/);
  const newer = await link("resume", { code: b.code, secret: seat.secret });
  assert.equal((await newer.wait("welcome")).id, "b");
  assert.match((await guest.wait("closed")).text, /another window/);
  const current = await newer.wait("room");
  assert.equal(current.members.length, 2);
  assert.equal(relay.rooms.get(a.code).guests.length, 1);
  assert.ok(relay.rooms.get(b.code).members.get("b").channel);
  newer.send({ type: "profile", home: { soldIds: ["brass_key"] } });
  newer.send({ type: "touch", object: "house", aim: { yaw: 0.357 } });
  const voted = await two.wait("room", (m) => m.members.some((s) => s.vote));
  assert.deepEqual(voted.home.soldIds, ["mirror_shard"]);
  assert.equal(relay.rooms.get(a.code).members.get("a").vote, "");
});

test("wrong origins, bad versions, binary payloads and arbitrary file paths are rejected", async (t) => {
  const { url, host, link } = await network(t);
  const bad = new WebSocket(url, { origin: "https://elsewhere.invalid" });
  const [err] = await once(bad, "error");
  assert.match(err.message, /403/);
  const old = await link("host", { v: VERSION + 1 });
  assert.match((await old.wait("closed")).text, /same build/);
  const binary = await link("host");
  await binary.wait("welcome");
  binary.socket.send(Buffer.from("bad"));
  assert.match((await binary.wait("closed")).text, /signal/);
  for (const route of ["/.git/config", "/src/rules.js", "/package.json", "/hearth"]) {
    assert.equal((await fetch("http://" + host + route)).status, 404);
  }
});
