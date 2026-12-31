// Two outcomes at the front door, followed by the view through the glass.
// Use the same play.js keyboard listener, rules, camera, hands and renderer
// as a normal game. Only the initial locations and attention are staged.
const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { checkHouse } = require("./house.cjs");

async function crossing(page, folder, escape) {
  const { frontDoor } = await import("./fixtures.js");
  const game = await page.evaluateHandle(() => {
    const { night, game } = thief;
    thief.free = null;
    night.begin(18, 0);
    thief.live(1 / 120); // consume the fresh camera reset
    return game;
  });
  await page.evaluate(frontDoor, game);
  await game.dispose();
  await page.evaluate(() => {
    thief.walker.place(thief.game.walker);
    thief.input.yaw = Math.PI;
    thief.input.pitch = 0.47;
    thief.picture.forget();
  });

  // A is world +X while looking towards the walker. On a miss, turn back
  // as soon as he has committed to the landing point and keep running.
  await page.keyboard.down("a");
  try {
    const lock = await page.evaluate(() => {
      const { game, input } = thief;
      let frames = 0;
      while (!game.walker.locked && ++frames < 180) thief.live(1 / 60);
      return { frames, mode: game.mode, wish: input.x, x: game.player.x };
    });
    assert.equal(lock.mode, "play");
    assert.equal(lock.wish, -1);
    assert.ok(lock.frames < 180 && lock.x > -3.4, JSON.stringify(lock));

    if (escape) {
      await page.keyboard.up("a");
      await page.keyboard.down("d");
      await page.keyboard.down("ShiftLeft");
    }
    const mark = await page.evaluate(() => {
      const { game, walker, input } = thief;
      let gap, frame;
      const events = [];
      for (let i = 0; i < 54; i++) {
        thief.live(1 / 60);
        const w = game.walker;
        for (const event of game.events) events.push(event.type);
        if (w.felt || w.grabbed) {
          const hand = walker.palm(walker.light.position.clone());
          gap = hand.distanceTo(w.reach) * 1000;
          frame = i + 1;
          break;
        }
      }
      return { mode: game.mode, frame, events, gap, wish: input.x, run: input.run, caught: game.walker.grabbed };
    });
    console.log(escape ? "escaped" : "caught", JSON.stringify({ lock, ...mark }));
    assert.equal(mark.wish, escape ? 1 : -1);
    assert.equal(mark.run, escape);
    assert.equal(mark.caught, !escape);
    assert.equal(mark.mode, escape ? "play" : "caught");
    assert.ok(mark.events.includes("pat"));
    assert.equal(mark.events.includes("seize"), !escape);
    assert.ok(mark.frame > 20 && mark.frame < 40, JSON.stringify(mark));
    if (!escape) assert.ok(mark.gap < 15);

    async function still(name, frames) {
      const { view, image } = await page.evaluate(frames => {
        const { game, walker, camera, renderer } = thief;
        const dt = 1 / 60;
        for (let i = 0; i < frames; i++) {
          thief.live(dt);
          // Keep the jar mesh and its next contact point current between
          // the rendered frames. The ordinary game calls this in step().
          if (game.mode === "jar") thief.night.update(dt, game.since);
        }
        thief.picture.forget();
        thief.step(dt);
        return {
          view: {
            mode: game.mode, act: game.walker.act, seconds: game.since,
            camera: camera.position.toArray(), palm: walker.palm(camera.position.clone()).toArray(),
          },
          image: renderer.domElement.toDataURL("image/jpeg", 0.9).split(",")[1],
        };
      }, frames);
      console.log(name, JSON.stringify(view));
      assert.ok([...view.camera, ...view.palm].every(Number.isFinite));
      assert.ok(image.length > 8000);
      if (folder) await writeFile(join(folder, name + ".jpg"), image, "base64");
      return view;
    }
    if (escape) {
      assert.equal((await still("miss", 19)).mode, "play");
    } else {
      await page.keyboard.up("a");
      assert.equal((await still("held", 84)).mode, "caught");
      const jar = await still("jar", 151);
      assert.equal(jar.mode, "jar");
      assert.equal(jar.act, "peer");
      assert.ok(Math.abs(jar.palm[1] - 1.1095) < 0.015);
    }
  } finally {
    await page.keyboard.up("a");
    await page.keyboard.up("d");
    await page.keyboard.up("ShiftLeft");
  }
}

async function encounter(page, folder) {
  await crossing(page, folder, true);
  await crossing(page, folder, false);
}
module.exports = { encounter };
if (require.main === module) {
  checkHouse(process.argv[2] || "Small-Hours.html", process.argv[3], encounter).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
