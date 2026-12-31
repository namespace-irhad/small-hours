// Combined checkout only. Real pointer and keyboard routes through the built
// game, using the sibling's existing Playwright controls for repeatability.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { controls } = require("../../tests/adventures/controls.cjs");

async function check(page, output) {
  const { STATIONS } = await import("../../src/hearth/den.js");
  const c = controls(page, null);
  const model = () => c.read(() => {
    const { mode, profile, home, cargo, projection, routes, focus } = thief.hearth.model;
    return { mode, profile, home, cargo, projection, routes, focus };
  });
  async function picture(label) {
    await c.frame(null);
    if (output) {
      mkdirSync(output, { recursive: true });
      await page.screenshot({ path: join(output, label + ".jpg"), type: "jpeg", quality: 93 });
    }
  }
  async function touch(station) {
    const [x, y, z] = STATIONS[station];
    await c.face({ x, y, z });
    assert.equal((await model()).focus, station);
    await page.keyboard.press("e");
    await c.time(1 / 60);
  }
  async function through(id) {
    await touch(id);
    await c.time(.43);
    assert.equal((await model()).mode, id);
    assert.equal((await c.sample()).id, id);
    assert.equal(await c.read(() => thief.adventures.standalone), false);
    console.log("On location", id);
  }
  async function back(clue) {
    await c.go(0, 2.51, { run: true });
    await c.use("arch");
    assert.equal(await c.read(() => thief.adventures.current.outcome?.result), "home");
    await c.time(1.82);
    const { profile, mode, home } = await model();
    assert.equal(mode, "home");
    assert.ok(home.clues.includes(clue));
    assert.equal(profile.coins, 0);
    assert.equal(await c.read(() => thief.adventures.current), null);
    console.log("Returned", profile.voyages.at(-1));
  }

  await c.rise();
  await c.time(.15);
  await picture("desk");
  assert.deepEqual((await model()).routes.sort(), ["attic", "cellar", "house"]);
  await through("cellar");
  await c.go(.24, 2.14);
  await c.use("wax");
  assert.deepEqual((await model()).cargo.map((o) => o.itemId), ["wax"]);
  assert.equal((await model()).profile.stock.lining.some(Boolean), false);
  await c.go(0, 1.67);
  await c.go(0, -1.51);
  await c.use("tide_ring");
  await c.go(.24, -1.55);
  await c.use("sluice");
  await c.go(0, -1.50);
  await back("tide_ring");
  assert.equal((await model()).profile.stock.lining[0].itemId, "wax");
  await touch("lens");
  assert.deepEqual((await model()).home.seated, ["tide_ring"]);
  assert.equal((await model()).projection, 0);
  await c.aim(Math.PI, .068);
  await c.time(1.62);
  await picture("partial");

  await through("attic");
  await c.go(-.22, 2.018);
  await c.use("iris");
  await c.go(0, 1.87);
  await c.go(0, -1.849);
  await c.go(1.16, -1.766);
  await c.use("sun_crumb");
  await c.go(0, -1.831);
  await c.go(-.31, -1.56);
  await c.use("wick");
  await c.go(0, -1.52);
  await back("sun_crumb");
  assert.equal((await model()).projection, 0);
  await touch("lens");
  await c.aim(Math.PI, .068);
  await c.time(2.12);
  const both = await model();
  assert.ok(both.projection > 8);
  assert.equal(both.home.storyRevision, 4);
  assert.deepEqual(both.home.seated, ["tide_ring", "sun_crumb"]);
  assert.equal(both.profile.stock.drawer[0].itemId, "wax");
  assert.equal(both.profile.stock.lining.some(Boolean), false);
  await picture("memory");
  await c.time(12);
  assert.equal((await model()).projection, 0);
  await touch("lens");
  assert.ok((await model()).projection > 9);
  assert.equal((await model()).home.storyRevision, 4);
  assert.equal(await c.read(() => thief.night.record.nights), 0);
  assert.equal(await c.read(() => localStorage.getItem("thief-away-v1")), null);
  assert.deepEqual(await c.read(() => JSON.parse(localStorage["thief-hearth"]).home.seated), both.home.seated);
  console.log("PASS · keyboard and mouse through both heists, partial setting, use, fade, replay and save");
}

async function main() {
  const url = new URL(process.env.HEARTH_URL ?? "http://127.0.0.1:4343/");
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname));
  url.search = "?test&manual&seed=137&change=0";
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, headless: true, args: [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage",
  ] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: +(process.env.WIDTH || 704), height: +(process.env.HEIGHT || 396) } });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Failed to load resource")) errors.push(m.text()); });
    await page.goto(url.toString(), { timeout: 180000 });
    await page.waitForFunction(() => window.thief?.ready, null, { timeout: 240000 });
    await page.locator("#first").waitFor({ state: "detached" });
    await page.context().setOffline(true);
    await check(page, process.env.CAPTURE_DIR);
    assert.deepEqual(errors, []);
  } finally {
    if (errors.length) console.error(errors.slice(0, 5));
    await browser.close();
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
