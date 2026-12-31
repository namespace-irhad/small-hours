// Run npm run build first. Use an existing Playwright installation or
// expose one via NODE_PATH. No browser packages are bundled with the game.
const { chromium } = require("playwright");
const { createServer } = require("node:http");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { controls } = require("./controls.cjs");

const output = process.env.CAPTURE_DIR;
const mode = process.argv[2] || "doors";
const width = Number(process.env.WIDTH || 704), height = Number(process.env.HEIGHT || 396);

async function pause(page, c) {
  const before = await c.sample();
  await page.keyboard.press("Escape");
  await c.time(0.46);
  await c.frame("slats");
  assert.equal((await c.sample()).title, "stop");
  assert.equal((await c.sample()).tick, before.tick);
  await page.keyboard.press("Enter");
  await c.locked();
  assert.equal((await c.sample()).title, "play");
}

async function acrossSalt(page, c) {
  await c.go(0.24, 2.14);
  assert.deepEqual((await c.use("wax")).bag, ["wax"]);
  await page.keyboard.press("Tab");
  await c.time(0.58);
  await c.frame(null);
  assert.equal(await c.read(() => thief.adventures.game.keep.open), 1);
  assert.equal(await c.read(() => thief.stash.over), "cork");
  await page.keyboard.press("Tab");
  await c.time(0.55);
  await c.go(0, 1.67);
  await c.go(0, -0.13);
  await c.aim(3.1, -0.23);
  const here = await c.sample();
  assert.ok(here.active && here.warning && here.hasSack);
  if (output) await c.frame(null, .087);
  await c.frame("trace");
  await c.go(0, -1.51);
  if (output) await c.frame(null, .087);
  assert.deepEqual((await c.use("tide_ring", "ring")).bag, ["wax", "tide_ring"]);
  await c.go(0.24, -1.55);
  await c.use("sluice");
  assert.ok(await c.read(() => thief.adventures.game.open("sluice")));
  await c.go(0, -1.50);
  if (mode === "cellar") {
    await c.go(0, -1.19);
    await c.face({ x: .34, y: .14, z: -1.423 });
    assert.ok(await c.read(() => {
      const g = thief.adventures.game;
      return g.open("sluice") && g.threat.marks.length === 0 && !g.threat.active;
    }));
    if (output) await c.frame(null, .087);
    await c.frame("sluice");
  }
  await c.go(0, 2.51, { run: true });
  await c.use("arch");
  const o = await c.read(() => thief.adventures.current.outcome);
  assert.equal(o.result, "home");
  assert.deepEqual(o.extracted, [{ id: "cellar:137:stem", itemId: "wax", quantity: 1 }]);
  assert.deepEqual(o.clues, ["tide_ring"]);
  await c.time(1.72);
  assert.equal((await c.sample()).id, "house");
}

async function dodge(c) {
  await c.go(0, .93);
  await c.aim(0, -.285);
  const ready = await c.read(() => {
    const h = thief.adventures.game.threat;
    for (let i = 0; i < 300 && h.near > .54 && !h.strike; i++) thief.live(1 / 60);
    return h.connected && h.active && h.dents.length > 0;
  });
  assert.ok(ready);
  await c.frame("hollow");
  assert.ok(await c.read(() => {
    const h = thief.adventures.game.threat;
    for (let i = 0; i < 180 && !h.strike; i++) thief.live(1 / 60);
    return !!h.strike;
  }));
  await c.time(.25);
  await c.go(0, 1.98, { run: true });
  assert.ok(await c.read(() => {
    const g = thief.adventures.game;
    return !g.pinned && g.body.hasSack && g.threat.dents.some(d => d.deep);
  }));
}

async function castLight(c) {
  if (mode === "attic") await dodge(c);
  await c.go(-0.22, 2.018);
  await c.use("iris");
  await c.go(0, 1.87);
  await c.go(0, 0.93);
  assert.ok(await c.read(() => {
    const g = thief.adventures.game;
    return g.open("iris") && !g.threat.connected && !g.threat.active;
  }));
  await c.go(0, -1.849);
  await c.aim(-Math.PI / 2, 0.18);
  await c.go(1.16, -1.766);
  assert.equal((await c.sample()).y, 0.839);
  assert.deepEqual((await c.use("sun_crumb", "sun")).bag, ["sun_crumb"]);
  await c.go(0, -1.831);
  await c.go(-0.31, -1.56);
  await c.aim(-3.12, -0.46);
  await c.frame("shade");
  const connected = () => c.read(() => thief.adventures.game.threat.ways.list.filter((e) => e.live).length);
  const before = await connected();
  assert.ok(await c.read(() => thief.adventures.game.changed));
  await c.use("wick");
  await c.go(0, -1.52);
  await c.aim(-Math.PI, -0.43);
  await c.frame("lamp");
  assert.ok((await connected()) < before);
  await c.go(0, 2.51, { run: true });
  await c.use("arch");
  const o = await c.read(() => thief.adventures.current.outcome);
  assert.equal(o.result, "home");
  assert.deepEqual(o.clues, ["sun_crumb"]);
  assert.deepEqual(o.extracted, []);
  await c.time(1.74);
  assert.equal((await c.sample()).id, "house");
}

async function later(c, id) {
  // Start a second night with the public adapter and the local memory earned
  // on the first. Never pass an inventory, position or progression override.
  assert.ok(await c.read((id) => !!thief.adventures.enter({ id, seed: 137 }), id));
  await c.time(1.05);
  if (id === "cellar") {
    await c.go(0, .15);
    await c.go(2.172, .15);
    await c.aim(Math.PI, -.21);
    await c.frame("drum");
    await c.go(2.172, .593, { low: true });
    await c.use("mirror_shard");
    await c.go(2.172, 1.487, { low: true });
    await c.go(2.172, 2.313);
    await c.go(0, 2.314);
  } else {
    await c.go(-.712, 1.803);
    await c.go(-.91, 1.552);
    await c.go(-1.211, 1.559);
    await c.go(-1.208, 1.088);
    await c.go(-1.21, .237);
    assert.equal((await c.sample()).y, .57);
    await c.aim(-.23, -.23);
    await c.frame("shutter");
    await c.go(-1.21, -.154);
    await c.go(-.788, -.164);
    await c.use("egg");
    await c.go(-1.218, -.157);
    await c.go(-1.211, 1.564);
    await c.go(-.83, 1.561);
    await c.go(-.709, 1.821);
  }
  await c.go(0, 2.52);
  await c.use("arch");
  const o = await c.read(() => thief.adventures.current.outcome);
  assert.equal(o.result, "home");
  assert.deepEqual(o.clues, []);
  if (id === "cellar") assert.equal(o.extracted[0].itemId, "mirror_shard");
  else assert.equal(o.food, 3);
  await c.time(1.74);
}

async function mistakes(page, c) {
  await c.door("cellar");
  await c.go(0.24, 2.14);
  await c.use("wax");
  await c.go(0, 1.48);
  await c.aim(0.24, -0.95);
  await c.read(() => {
    for (let i = 0; i < 8 * 60 && thief.adventures.game.body.hasSack; i++) thief.live(1 / 60);
  });
  const caught = await c.sample();
  assert.ok(!caught.hasSack && !caught.bag.length && caught.hand === "lift");
  await c.frame("torn");
  await page.keyboard.press("e");
  await c.time(0.12);
  assert.deepEqual((await c.sample()).bag, ["wax"]);
  await c.go(0, 2.51, { run: true });
  await c.use("arch");
  assert.equal(await c.read(() => thief.adventures.current.outcome.result), "home");
  await c.time(1.8);
  await c.door("attic");
  await c.go(0, 0.89);
  await c.aim(Math.PI / 4, -0.61);
  await c.read(() => {
    for (let i = 0; i < 8 * 60 && !thief.adventures.game.pinned; i++) thief.live(1 / 60);
  });
  assert.ok((await c.sample()).pinned);
  await c.frame("pinned");
  await c.time(2.2);
  assert.equal(await c.read(() => thief.adventures.current.outcome.result), "caught");
  await c.frame("caught");
  await c.time(2.47);
  assert.equal((await c.sample()).id, "house");
  // A relay can own the clock and outcome. The scene forwards input edges
  // once and does not fabricate an outcome when it is dismissed.
  const after = await c.read(() => {
    window.sent = [];
    const b = thief.adventures, previous = b.state;
    b.standalone = false;
    const r = b.enter({
      id: "attic", seed: 91, actorId: "guest.2",
      progression: { storyRevision: 3, soldIds: ["brass_key"], equippedIds: ["spool"], clues: [] },
      drive({ run, input, paused }) { sent.push([input.z, input.take, paused, run.game.tick]); },
    });
    return { previous, hint: b.hint(), id: b.id, actorId: r.actorId };
  });
  assert.deepEqual([after.id, after.actorId, after.hint], ["attic", "guest.2", ""]);
  await page.keyboard.down("w");
  await page.keyboard.press("e");
  await c.time(2 / 60);
  await page.keyboard.up("w");
  const result = await c.read(() => {
    const b = thief.adventures;
    b.leave();
    b.leave();
    return { sent, events: heists.filter((e) => e.actorId === "guest.2").map((e) => e.type),
      after: b.state, id: b.id };
  });
  assert.deepEqual(result.sent, [[-1, true, false, 0], [-1, false, false, 0]]);
  assert.deepEqual(result.events, ["start", "return"]);
  assert.deepEqual(result.after, after.previous);
  assert.equal(result.id, "house");
}

async function runChecks(page, c) {
  assert.ok(await c.read(() => thief.manual && thief.adventures));
  await c.read(() => {
    window.heists = [];
    thief.adventures.onEvent((e) => {
      if (["start", "return", "outcome"].includes(e.type)) heists.push(e);
    });
  });
  if (mode === "stations") {
    await c.rise();
    return require("./stations.cjs").stations(page, c);
  } else if (mode === "tin") {
    await c.rise();
    return require("./tin.cjs").tin(page, c);
  } else if (mode === "cargo" || mode === "thread") {
    await c.rise();
    return require("./cargo.cjs")[mode](page, c);
  } else if (mode === "doors" || mode === "mistakes") {
    await c.rise();
    await c.go(0.717, 2.369, { pitch: -0.21 });
    await c.frame("doors");
  } else {
    await page.mouse.click(width / 2, height / 2);
    await c.locked();
    await c.time(1.05);
  }
  if (mode === "mistakes") return mistakes(page, c);
  const store = () => c.read(() => localStorage.getItem("thief"));
  const record = await store();
  if (mode === "doors" || mode === "cellar") {
    if (mode === "doors") await c.door("cellar");
    assert.equal((await c.sample()).id, "cellar");
    await c.frame("sea");
    await pause(page, c);
    await acrossSalt(page, c);
  }
  if (mode === "doors" || mode === "attic") {
    if (mode === "doors") await c.door("attic");
    assert.equal((await c.sample()).id, "attic");
    await c.frame("foundry");
    await castLight(c);
  }
  if (mode === "cellar" || mode === "attic") await later(c, mode);
  assert.equal(await store(), record);
  if (mode === "doors") {
    const state = await c.read(() => JSON.parse(localStorage.getItem("thief-away-v1")));
    assert.equal(state.nights, 2);
    assert.deepEqual(state.clues, ["tide_ring", "sun_crumb"]);
    const events = await c.read(() => heists.map((e) => e.type + "-" + e.actorId));
    const one = ["start-solo", "outcome-solo", "return-solo"];
    assert.deepEqual(events, [...one, ...one]);
    await c.door("cellar");
    assert.equal(await c.read(() => thief.adventures.game.items.some((i) => i.memory)), false);
    await c.go(0, 2.51);
    await c.use("arch");
    assert.equal(await c.read(() => thief.adventures.current.outcome.result), "retreat");
    await c.time(1.75);
    assert.deepEqual(await c.read(() => thief.adventures.state.clues), state.clues);
  }
  assert.equal((await c.sample()).id, "house");
  await c.frame("returned");
}

async function main() {
  const modes = ["doors", "cellar", "attic", "mistakes", "cargo", "thread", "stations", "tin", "live"];
  assert.ok(modes.includes(mode), "expected one of " + modes.join(", "));
  const file = path.resolve("Small-Hours.html"), size = fs.statSync(file).size;
  if (output) fs.mkdirSync(output, { recursive: true });
  const server = createServer((req, res) => {
    if (req.url.split("?")[0] !== "/Small-Hours.html") return res.writeHead(204).end();
    res.writeHead(200, { "Content-Type": "text/html", "Content-Length": size });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const host = "http://127.0.0.1:" + server.address().port;
  const errors = [];
  let browser;
  try {
    const software = process.env.SWIFTSHADER === "1";
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM,
      args: software ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [],
    });
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (error) => { errors.push(error); console.error(error); });
    page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
    page.on("request", (req) => {
      if (/^https?:/.test(req.url()) && !req.url().startsWith(host + "/")) errors.push("external request");
    });
    page.setDefaultTimeout(180000);
    const query = mode === "cellar" || mode === "attic" ? "&adventure=" + mode : "";
    await page.goto(host + "/Small-Hours.html" + (mode === "live" ? "" : "?test&manual&seed=137" + query));
    await page.waitForFunction(() => window.thief?.ready);
    const c = controls(page, output);
    console.log({ mode, width, height, size, software });
    if (mode === "live") {
      await require("./live.cjs").live(page, output);
      assert.deepEqual(errors, []);
      return;
    }
    try { await runChecks(page, c); }
    catch (e) { console.error(await c.sample()); throw e; }
    assert.deepEqual(errors, []);
    const log = await c.read(() => heists.filter((e) => e.type === "outcome")
      .map((e) => [e.destination, e.tick, e.outcome.result, e.outcome.food, e.outcome.clues, e.outcome.extracted]));
    console.log("PASS", JSON.stringify(log));
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
