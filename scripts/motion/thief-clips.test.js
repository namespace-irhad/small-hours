import { test } from "node:test";
import assert from "node:assert/strict";
import { thiefDriver, thiefClips } from "./thief-clips.js";
import { clips } from "./clips.js";
import { sleeperClips } from "./sleeper-clips.js";
import { timeline } from "./measure.js";

test("the equal-speed load comparison leaves every rules tick unchanged", () => {
  const a = thiefDriver(thiefClips.prowl);
  const b = thiefDriver(thiefClips.loaded);
  let steps = 0;
  for (const { dt } of timeline(4.6, "jitter")) {
    const { simulation: run, game } = b(dt);
    const { game: first } = a(dt);
    assert.equal(game.player.motionLoad, 1);
    assert.equal(game.player.purse.filled, 1);
    assert.equal(run.player.load, 0);
    assert.equal(run.player.purse.filled, 0);
    assert.equal(first.player.z, run.player.z);
    assert.equal(first.player.foot, game.player.foot);
    assert.deepEqual(first.events, run.events);
    steps += run.events.filter(e => e.type === "step").length;
  }
  assert.ok(steps > 6);
});

test("the actual inventory take obeys the house capacity and speed penalty", () => {
  const a = thiefDriver(thiefClips.packed);
  let p;
  for (const { dt } of timeline(2, 30)) p = a(dt).game.player;
  assert.equal(p.bag.length, 5);
  assert.equal(p.purse.filled, 1);
  assert.ok(p.load > 0.93 && p.load < 0.95);
  assert.ok(p.speed > 0.12 && p.speed < 0.14);
});

test("the tap survives display updates shorter than one simulation step", () => {
  const run = thiefDriver(thiefClips.coin);
  let heardTake = false;
  let game;
  for (const { dt } of timeline(3.3, "paused")) {
    ({ game } = run(dt));
    for (const event of game.events) if (event.type === "take") heardTake = true;
  }
  assert.ok(heardTake);
  assert.deepEqual(game.player.bag.map(i => i.name), ["coin"]);
});

test("motion study names preserve independent takes for all three characters", () => {
  for (const [id, clip] of Object.entries({ ...thiefClips, ...sleeperClips }))
    assert.equal(clips[id], clip, id + " missing or shadowed");
  assert.equal(clips.weave.actor, "walker");
  assert.equal(clips.change.actor, "thief");
  assert.equal(Object.keys(thiefClips).some(id => Object.hasOwn(sleeperClips, id)), false);
});
