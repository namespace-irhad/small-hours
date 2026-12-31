// Browser and relay clocks advance by request. Each client uses a separate
// process for real pointer lock, a fresh profile and the standard /hearth
// socket. Only the server's existing tick() determines positions or results.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { mkdirSync } = require("node:fs");
const { once } = require("node:events");

const sweep = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const capture = process.env.CAPTURE_DIR;
const requested = process.env.HEARTH_FRAMES?.split(",");
const args = [
  "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
  "--disable-renderer-backgrounding", "--disable-dev-shm-usage",
];

async function player(url, name, browsers) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, headless: true, args });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: {
    width: +(process.env.WIDTH || 640), height: +(process.env.HEIGHT || 360),
  } });
  page.setDefaultTimeout(30000);
  const errors = [], sockets = [];
  let mx = 0, my = 0;
  const read = (fn, arg) => page.evaluate(fn, arg);
  const wait = (fn, arg) => page.waitForFunction(fn, arg);
  const key = (k) => page.keyboard.press(k);
  const button = (what) => page.locator('[data-action="' + what + '"]').click();
  page.on("websocket", (ws) => sockets.push(ws));
  page.on("pageerror", (e) => errors.push(e.stack));
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  const check = () => assert.deepEqual(errors, [], name + " browser errors · " + errors.slice(0, 2));
  const status = () => read(() => {
    const { hearth: h, adventures, game, input, title } = thief, m = h.model;
    const g = adventures?.game ?? game, p = g.player;
    return {
      title: title.mode, mode: m.mode, menu: m.menu, hand: g.near?.cargo ?? g.intent?.name ?? g.intent?.action,
      phase: g.mode, grounded: p.grounded, climb: !!p.climbing, act: p.act?.kind, pinned: g.pinned, stunned: p.stunned,
      votes: m.votes, count: m.countdown, focus: m.focus, line: m.line.status, id: m.line.id,
      step: h.views?.step, clock: g.night.clock, x: p.x, y: p.y, z: p.z, speed: p.speed,
      yaw: input.yaw, pitch: input.pitch, peer: !!h.views?.guest, visitor: !!h.visitor?.visible,
      goods: m.cargo.map((v) => v.itemId), note: m.note, projection: m.projection,
    };
  });
  async function locked() {
    await wait(() => document.pointerLockElement === thief.renderer.domElement);
    await page.mouse.move(mx, my);
  }
  async function draw(label, frames = 1) {
    const stats = await read((n) => {
      thief.picture.forget();
      for (let i = 0; i < n; i++) thief.step(1 / 30);
      const { calls, triangles } = thief.renderer.info.render;
      return { calls, triangles };
    }, frames);
    if (label && capture && (!requested || requested.includes(label))) {
      mkdirSync(capture, { recursive: true });
      await page.screenshot({ path: join(capture, name + "-" + label + ".jpg"), type: "jpeg", quality: 93, timeout: 150000 });
    }
    check();
    return stats;
  }
  const live = (steps = 1) => read((n) => {
    for (let i = 0; i < n; ++i) {
      if (thief.title.mode !== "play") thief.title.update(1 / 60);
      thief.live(1 / 60);
    }
  }, steps);
  async function rise() {
    await page.waitForFunction(() => window.thief?.ready, null, { timeout: 240000 });
    await page.locator("#first").waitFor({ state: "detached" });
    assert.equal((await status()).title, "lie");
    await key("Enter");
    await locked();
    await live(94);
    await draw();
    await live(72);
    assert.equal((await status()).title, "play");
    assert.ok(await read(() => thief.game.body.hasSack));
    check();
  }
  async function aim(yaw, pitch = -.06) {
    const current = () => read(() => {
      const { yaw, pitch, speed } = thief.input;
      return { yaw, pitch, speed };
    });
    for (let i = 0; i < 3; i++) {
      const k = await current();
      const x = Math.round(-sweep(yaw - k.yaw) / k.speed), y = Math.round((k.pitch - pitch) / k.speed);
      if (!x && !y) break;
      mx += x;
      my += y;
      await page.mouse.move(mx, my, { steps: Math.ceil(Math.max(Math.abs(x), Math.abs(y)) / 220) });
    }
    const k = await current();
    assert.ok(Math.abs(sweep(yaw - k.yaw)) < .005 && Math.abs(pitch - k.pitch) < .006,
      name + " could not aim at " + [yaw, pitch] + " from " + [k.yaw, k.pitch]);
  }
  async function face([x, y, z]) {
    const p = await status(), d = Math.hypot(p.x - x, p.z - z);
    await aim(Math.atan2(p.x - x, p.z - z), Math.max(-1.42, Math.min(1.42, Math.atan2(y - p.y - .172, d))));
  }
  await page.goto(url, { timeout: 180000 });
  await rise();
  // Exercise the ordinary 160 ms keepalive for held keys without depending
  // on the speed of the graphics driver. Socket traffic is real on loopback.
  await page.clock.install();
  assert.equal(sockets.length, 0);
  return {
    name, page, read, wait, key, button, status, live, draw, aim, face, locked, check, rise, sockets,
    down: (k) => page.keyboard.down(k), up: (k) => page.keyboard.up(k),
    profile: () => read(() => thief.hearth.model.profile),
    home: () => read(() => thief.hearth.model.home),
    async send() { await page.clock.fastForward(200); await live(); check(); },
  };
}

function navigatorFor(c, advance) {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  return async function go(x, z, dash = false) {
    const origin = await c.status();
    let active = false, running = false, stuck = 0, previous = Infinity;
    const diagnostic = (p) => "Going to " + [x, z] + " from " + JSON.stringify(p);
    for (let part = 0; part < 200; ++part) {
      const p = await c.status(), d = Math.hypot(x - p.x, z - p.z);
      // A deposit in the House takes a few seconds at the original table.
      if (p.mode === "house" && p.phase === "home") {
        if (active) await c.up("w");
        if (running) await c.up("ShiftLeft");
        active = running = false;
        await advance(42);
        continue;
      }
      assert.ok(p.mode === origin.mode && p.phase === "play" && !p.pinned, diagnostic(p));
      if (d < .024 && p.grounded && !p.climb) {
        if (active) await c.up("w");
        if (running) await c.up("ShiftLeft");
        if (!active && p.speed < .04) return;
        active = running = false;
        await advance(30);
        continue;
      }
      const heading = Math.atan2(p.x - x, p.z - z);
      if (Math.abs(wrap(p.yaw - heading)) > .008) await c.aim(heading, -.13);
      const fast = dash && d > .22;
      if (fast !== running) {
        if (fast) await c.down("ShiftLeft");
        else await c.up("ShiftLeft");
        running = fast;
      }
      if (!active) await c.down("w");
      active = true;
      if (Math.abs(d - previous) < .0001 && !p.climb && !p.stunned) ++stuck;
      else stuck = 0;
      assert.ok(stuck < 9, diagnostic(p));
      previous = d;
      // Stop a little short. His momentum will finish the step.
      const n = 120 * (d - (fast ? .18 : .015)) / (fast ? .62 : .21);
      await advance(Math.min(42, Math.max(4, Math.floor(n))));
    }
    assert.fail(diagnostic(await c.status()));
  };
}

async function together(test, { invitation = false } = {}) {
  const { createRelay } = await import("../../server/relay.js");
  const { loadAdventures } = await import("../../server/crossing.js");
  const { STATIONS } = await import("../../src/hearth/den.js");
  const relay = createRelay({ adventures: await loadAdventures(), manual: true });
  const sockets = [];
  relay.http.on("upgrade", (_req, socket) => sockets.push(socket));
  relay.http.listen(0, "127.0.0.1");
  await once(relay.http, "listening");
  const url = "http://127.0.0.1:" + relay.http.address().port + "/Small-Hours.html?manual&test";
  const browsers = [], all = [];
  const both = (f) => Promise.all(all.map(f));
  let room;
  try {
    let a, b, accepted;
    if (invitation) {
      a = await player(url, "keeper", browsers);
      accepted = await host();
      b = await player(url + "#join=" + accepted, "visitor", browsers);
    } else {
      [a, b] = await Promise.all(["keeper", "visitor"].map((name) => player(url, name, browsers)));
    }
    all.push(a, b);
    console.log(invitation ? "Invitation read before joining" : "Two title screens, two sacks, no outgoing socket");
    async function host() {
      await a.key("h");
      await a.button("host");
      await a.wait(() => !!thief.hearth.model.line.room);
      const code = await a.page.locator("[data-room]").textContent();
      const invite = new URL(await a.page.locator("[data-link]").inputValue());
      assert.equal(invite.hash, "#join=" + code);
      assert.equal(invite.search, "");
      room = relay.rooms.get(code);
      assert.ok(room);
      await a.key("Escape");
      await a.locked();
      return code;
    }
    async function joinRoom(code = room.code) {
      if (invitation) {
        assert.ok((await b.status()).menu);
        assert.equal(await b.page.locator("[data-code]").inputValue(), code);
        await b.page.locator('button[type="submit"]').click();
      } else {
        await b.key("h");
        await b.page.locator("[data-code]").fill(code.toLowerCase());
        await b.key("Enter");
      }
      await b.locked();
      await both((c) => c.wait(() => !!thief.hearth.model.line.other?.online && !!thief.hearth.visitor));
      assert.equal((await a.status()).id, "a");
      assert.equal((await b.status()).id, "b");
      for (const c of [a, b]) {
        const disjoint = await c.read(() => {
          const personal = new Set();
          const add = (o) => [].concat(o.material ?? []).forEach((m) => personal.add(m));
          thief.hands.object.traverse(add);
          let ok = true;
          thief.hearth.visitor.traverse((o) => {
            if ([].concat(o.material ?? []).some((m) => personal.has(m))) ok = false;
          });
          return ok;
        });
        assert.ok(disjoint, "The other thief must have independent material state");
      }
    }
    async function advance(steps, players = all) {
      const each = (f) => Promise.all(players.map(f));
      while (steps > 0) {
        const n = Math.min(42, steps);
        steps -= n;
        const before = room.present.map((s) => [s, s.keys.sequence]);
        await each((p) => p.send());
        // Let both socket handlers take their turn before advancing one
        // shared tick. This makes same-tick grabs repeatable.
        const unsent = () => before.some(([s, seq]) => s.keys.sequence === seq);
        for (let i = 0; i < 20 && unsent(); ++i) await each((p) => p.status());
        assert.ok(!unsent(), "missing a command at tick " + room.step);
        for (let i = 0; i < n; i++) relay.tick();
        if (room.step % 6) for (const seat of room.present) room.frame(seat);
        await each((p) => p.wait((step) => thief.hearth.views?.step >= step, room.step));
        await each((p) => p.live(Math.ceil(n / 2)));
      }
    }
    async function pin(c, id) {
      await c.face(STATIONS[id]);
      await c.key("e");
    }
    // Use each scene's normal Tab handler, hand models and packing code.
    // The owner sees the inspection, the observer keeps their own hands free.
    async function inspect(carrier, observer, label, expected) {
      const [p, q] = await Promise.all([carrier.status(), observer.status()]);
      await carrier.face([q.x, q.y + .13, q.z]);
      await observer.face([p.x, p.y + .088, p.z]);
      await advance(12);
      await carrier.key("Tab");
      await advance(76);
      await carrier.draw(label + "-rim", 2);
      assert.ok(await carrier.read(() => thief.stash.open > .95), JSON.stringify(await carrier.status()));
      const worn = await carrier.read(() => {
        const pack = thief.stash, hands = thief.hands;
        if (!pack.inspection) return null;
        const at = pack.inspection.centre;
        const edge = angle => hands.bagHem(angle, at.clone());
        const own = hands.stash.forGame?.(thief.adventures?.game ?? thief.game) ?? hands.stash;
        return { same: (hands.inspector ?? own) === pack, width: edge(0).distanceTo(edge(Math.PI)),
          seats: pack.nest.children.map(o => o.name), spread: pack.inspection.spread };
      });
      if (worn) {
        console.log("Worn opening", worn);
        assert.ok(worn.same && worn.spread > .95);
        assert.deepEqual(worn.seats, worn.seats.length ? ["mouth-centre", "bed"] : []);
        assert.ok(worn.width > .068 && worn.width < .14);
      }
      const cloth = (c) => c.read((local) => {
        const names = [];
        let lining = false, faces = 0;
        (local ? thief.hands.object : thief.hearth.visitor).traverseVisible((n) => {
          if (n.name) names.push(n.name);
          if (n.name === "lining") lining = true;
          // Character can pack its panels into one indexed mesh. In that
          // version the draw range, not a child name, exposes the lining.
          const cut = n.geometry?.userData.pattern?.lining;
          if (cut && n.userData.sack) {
            const { start, count } = n.geometry.drawRange;
            faces = Math.max(0, Math.min(cut.length, start + count - cut.first));
            lining = start <= cut.first && cut.length > 0 && faces === cut.length;
          }
        });
        return { names, own: thief.stash.open, other: thief.hearth.views.guest.keep.open, lining, faces };
      }, c === carrier);
      console.log("Inspecting from across the room", label, await observer.draw(label, 2));
      const open = await cloth(observer);
      assert.equal(open.own, 0);
      assert.ok(open.other > .95 && open.names.includes("nest"), "Other sack " + open.other + " · " + open.names.join(", "));
      if (worn) {
        const own = await cloth(carrier);
        assert.ok(open.lining && own.lining, "Both sides of the worn lining are visible");
        assert.equal(open.faces, own.faces);
        console.log("Worn lining indices", own.faces || "individual panel");
      }
      if (expected) assert.ok(open.names.includes(expected), open.names.join(", "));
      if (p.mode === "house" && p.goods.length) {
        for (const [c, name] of [[carrier, "My lining"], [observer, "Other lining"]]) {
          const pieces = await c.read(([name, held]) => {
            const names = [];
            thief.scene.getObjectByName(name)?.traverseVisible(o => { if (held.includes(o.name)) names.push(o.name); });
            return names.sort();
          }, [name, p.goods]);
          assert.deepEqual(pieces, [...new Set(p.goods)].sort());
        }
        assert.deepEqual(await observer.read(() => thief.hearth.model.otherPocket.map(f => f.itemId)), p.goods);
      }
      await carrier.key("Tab");
      await advance(70);
      await carrier.draw();
      await observer.draw();
      assert.equal(await carrier.read(() => thief.stash.open), 0);
      const closed = await cloth(observer);
      assert.ok(!closed.names.includes("nest"));
      if (worn) {
        const own = await cloth(carrier);
        assert.ok(!closed.lining && !own.lining);
        assert.equal(closed.faces + own.faces, 0);
      }
      if (p.mode === "house") {
        assert.ok(!await carrier.read(() => thief.scene.getObjectByName("My lining")?.visible));
        assert.ok(!await observer.read(() => thief.hearth.model.otherPocket || thief.scene.getObjectByName("Other lining")?.visible));
      }
    }
    async function leaveFor(id, players = all) {
      await Promise.all(players.map((p) => pin(p, id)));
      await advance(24, players);
      assert.ok(room.count > 0);
      await advance(138, players);
      assert.equal(room.run.id, id);
      for (const c of players) assert.equal((await c.status()).mode, id);
    }
    async function drop(c, socket) {
      const count = c.sockets.length;
      const close = c.sockets.at(-1).waitForEvent("close");
      sockets[socket].destroy();
      await close;
      await c.page.clock.fastForward(310);
      await both((p) => p.wait(() => thief.hearth.model.line.other?.online && !!thief.hearth.views?.position));
      assert.equal(c.sockets.length, count + 1);
    }
    if (invitation) await joinRoom(accepted);
    await test({ a, b, all, both, relay, host, joinRoom, get room() { return room; }, pin, inspect, leaveFor, advance, drop });
    all.forEach((c) => c.check());
  } catch (error) {
    for (const c of all) console.error(c.name, await c.status().catch(() => "disconnected"));
    console.error("Relay", room?.run?.id, room?.step, room?.present.map((s) => [s.id, s.keys.sequence]));
    throw error;
  } finally {
    await Promise.all(browsers.map((browser) => browser.close()));
    await relay.close();
  }
}

module.exports = { together, navigatorFor };
