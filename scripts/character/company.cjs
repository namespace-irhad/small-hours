// Run in a disposable combined checkout with Hearth's loopback relay.
// The two private Chromium processes and both real mouse paths come from
// Hearth's driver. End the session before saving any profile.
const { together } = require("../../test/hearth/players.cjs");
const assert = require("node:assert/strict");
const { writeFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const out = process.env.CAPTURE_DIR;
if (!out) throw Error("Set CAPTURE_DIR to a folder outside the checkout");
mkdirSync(out, { recursive: true });

async function shot(observer, name) {
  const frame = await observer.read(() => {
    const s = thief, v = s.hearth.visitor, g = s.hearth.views.guest;
    s.step(1 / 30);
    const image = s.renderer.domElement.toDataURL("image/png").split(",")[1];
    const { calls, triangles } = s.renderer.info.render;
    return { visible: v.visible, carried: v.getObjectByName("sack").parent.visible,
      mode: s.hearth.model.mode, open: g.keep.open, calls, triangles, image };
  });
  const { image, ...stats } = frame;
  console.log(name, stats);
  assert.ok(stats.visible);
  writeFileSync(join(out, name + ".png"), Buffer.from(image, "base64"));
}

together(async t => {
  const { a, b, host, joinRoom, advance } = t;
  await joinRoom(await host());
  await advance(12);
  const keeper = await a.status(), guest = await b.status();
  assert.ok(keeper.peer && guest.peer);
  await b.face([keeper.x, keeper.y + .166, keeper.z]);
  await a.face([guest.x, guest.y + .098, guest.z]);
  await advance(36);
  await a.draw(null, 3);
  // Read the actual canvas in the same task as the draw. Browsers can
  // reclaim the default framebuffer before the next evaluation.
  await shot(a, "company");
});
