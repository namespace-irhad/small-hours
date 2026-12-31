// Drives only public input. A test can bind this to the simulation or the
// real page. A failed traversal includes the last real position and intent.
export function traveller(run, step = (dt, input) => run.update(dt, input)) {
  const g = run.game, p = g.player, dt = 1 / 60;
  const near = (to) => Math.hypot(to.x - p.x, to.z - p.z);
  const info = () => [g.id, g.tick, [p.x, p.y, p.z].map((x) => x.toFixed(3)), g.mode,
    p.act?.kind, g.intent?.action, g.intent?.name, g.near?.cargo, g.threat.kind, g.threat.near.toFixed(3), g.pinned].join(" ");
  const assert = (ok, why) => { if (!ok) throw Error(why + " at " + info()); };
  const tick = (input) => step(dt, input);
  function wait(seconds, fields = {}) {
    for (let t = 0; t < Math.round(seconds / dt); t++) tick(fields);
  }
  function aim(target) {
    const yaw = Math.atan2(p.x - target.x, p.z - target.z);
    const pitch = Math.atan2(target.y - (p.y + 0.172 - 0.088 * g.body.low), near(target));
    tick({ yaw, pitch });
  }
  function go(x, z, opts = {}) {
    const to = { x, z };
    let last = near(to), stuck = 0;
    const stop = opts.stop ?? 0.021;
    for (let t = 0; t < (opts.timeout ?? 65) / dt; t++) {
      const d = near(to), yaw = Math.atan2(p.x - x, p.z - z);
      const run = !!opts.run && d > 0.19;
      if (!p.climbing && p.grounded && d <= stop && p.speed < 0.048) return;
      assert(g.mode === "play", "lost trying to reach " + [x, z]);
      const walk = d > stop;
      tick({ x: 0, z: walk ? -1 : 0, yaw, pitch: opts.pitch ?? -0.16, run, low: !!opts.low });
      if (Math.abs(d - last) < 0.00001 && !p.climbing && !g.pinned && !p.stunned) stuck++;
      else stuck = 0;
      last = d;
      assert(stuck < 80, "blocked on way to " + [x, z]);
    }
    assert(false, "timeout going to " + [x, z]);
  }
  function press(name) {
    const target = [...g.level.controls, ...g.level.exits, ...g.items].find((i) => (i.cargo ?? i.name) === name);
    if (target) aim(target);
    const act = g.intent;
    assert(act && (act.item?.cargo ?? act.name ?? act.action) === name, "cannot use " + name);
    tick({ take: true, hold: true });
    if (p.act) {
      for (let t = 0; p.act && g.mode === "play" && t < 360; t++) tick({});
      assert(!p.act, "unfinished action " + name);
    }
  }
  return { go, press, wait, aim, tick, info, assert };
}
