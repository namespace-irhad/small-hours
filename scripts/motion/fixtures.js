// Initial conditions for inspection only. The game runs the whole drop,
// grab or miss, and lift through the normal 120 Hz rules from here on.
export function frontDoor(game, lateral = -0.2, ahead = 0.55) {
  const w = game.walker, p = game.player;
  Object.assign(w, {
    x: -3.2, z: 3.15, speed: 0, yaw: 0, turning: 0, stop: "front",
    mood: "reach", act: "none", since: 0, wary: 3, notice: 1.2, sees: true,
  });
  Object.assign(p, {
    x: w.x + lateral, z: w.z - ahead, y: 0, vx: 0, vz: 0, grounded: true,
  });
  for (const point of [w.seen, w.look, w.gaze]) Object.assign(point, { x: p.x, y: 0, z: p.z });
}

export function crossHisPath(walker, dodge) {
  const escape = dodge && walker.locked;
  return { x: escape ? -1 : 1, z: 0, yaw: 0, run: escape };
}

// Reach the kitchen with the real first-grab reset and no saved game. The
// walker sees the last rendered jar position, just as in night.body. Glass
// height and release curve follow night.js, with no pushes on the glass.
export function underGlass(game) {
  frontDoor(game);
  for (let i = 0; i < 900 && game.mode !== "jar"; i++) game.update(1 / 120, crossHisPath(game.walker, false));
  if (game.mode !== "jar") throw Error("The intercept did not lead to the glass");
  const smooth = t => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  };
  let lift = 0;
  return dt => {
    if (dt) game.update(dt, { x: 0, z: 0, yaw: 0 });
    const s = game.since, turn = smooth((s - 1.7) / 0.8), w = game.walker;
    const active = w.mood === "table" && w.act === "peer";
    const prop = active && {
      x: -0.86 + 0.07 * turn,
      y: (1.1095 + lift) * (1 - turn) + 0.835 * turn + 0.05 * Math.sin(Math.PI * turn),
      z: -0.185 - 0.275 * turn,
    };
    const bob = 0.006 * Math.max(0, 1 - (s - 1.4) / 0.16) * Math.abs(Math.sin((s - 1.4) * 40));
    if (dt) lift = s < 1.4 ? 0.46 * (1 - smooth(s / 1.4)) ** 1.15 : bob;
    return {
      x: w.x, z: w.z, heading: w.heading, speed: w.speed, act: w.act, grip: w.grip,
      alert: w.alert, reach: w.reach, prop: prop || null, depth: active ? 0.56 : 0,
      look: active ? { x: -0.88, y: 0.935 - 0.055 * (1 - smooth(s / 1.2)), z: -0.2 } : w.look,
      glass: { base: 0.82 + lift, release: turn, time: s },
    };
  };
}
