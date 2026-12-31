// The glass is Blood's. It can rock only across the width of the table.
// Stand on that table, within arm's reach of a side, and face the jar.
// Keep looking down available for a nearby find.
export function brace(free, captive, look) {
  if (captive?.mode !== "jar" || captive.since < 1.6 || free.mode !== "play") return 0;
  const p = free.player, q = captive.player;
  if (!p.grounded || p.act || p.purse.looking || p.carrying || p.climbing || free.body.slip || Math.abs(p.y - q.y) > .04) return 0;
  const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
  if (d < .114 || d > .227 || Math.abs(dx) < .52 * d || look.pitch < -.65 || look.pitch > .35 ||
    -dx * Math.sin(look.yaw) - dz * Math.cos(look.yaw) < .8 * d) return 0;
  return Math.sign(dx);
}

// A partner can supply the return push. A captive's own movement always
// takes priority. Use the existing rule input so that arm extension, timing,
// damping, the giant's finger, clinks and shattering all stay in Blood.
export function helpPush(free, captive, input, held) {
  if (!(input.take || input.hold) || input.look || input.toss || free.plan) return held;
  const side = brace(free.game, captive.game, input);
  if (!side) return held;
  free.using = true;
  free.help = captive.help = side;
  return held.x || held.z || finger(captive.game) ? held : { ...held, x: side, run: !!input.run };
}

export const canKnock = (game, other) =>
  game?.mode === "jar" && game.since >= 1.6 && other?.mode === "play";

// From be_under in night.blood. W leans towards +X, S towards -X.
// With two inside, the keeper starts. From outside, the helper has the
// first push and the captive takes the other half. Never inject that key.
export function myPush(g, other, seat, help) {
  if (g.mode !== "jar" || g.since < 1.6) return 0;
  if (other?.mode === "jar") return seat === "a" ? 1 : -1;
  return help ? -help : 0;
}

export const finger = g => g.walker.mood === "table" && g.walker.act === "peer";

// Read the glass as a pendulum, 5 radians/s. Light the key 100 ms before
// the turn, then dim it short of the half-second at full stretch. This is
// a hint only. The actual shove, clink and break all come from Blood.
export function pushBeat(g, side) {
  if (!side || finger(g)) return false;
  const { rate, swing, arms } = g.night;
  // If one helper has held a push to exhaustion, the other can restart
  // a stalled glass even when no previous beat is left to read.
  if (Math.hypot(rate, swing * 5) < .007) return side === (Math.abs(arms) > .4 ? -Math.sign(arms) : 1);
  const phase = Math.atan2(5 * swing * side, rate * side);
  return phase > -Math.PI / 2 - .5 && phase < .43;
}

// The table has one jar. If the other thief joins it, the Walker sets
// it upright again. Both clocks start with this new lowering of the glass.
export function lowerTogether(a, b) {
  if (a.mode !== "jar" || b.mode !== "jar") return;
  b.since = a.since;
  for (const k of ["swing", "rate", "far", "arms", "taking"]) b.night[k] = a.night[k];
}

// When both are inside, one pendulum needs one input. Two hands leaning
// the same way don't multiply the force. Against each other, the one
// moving with the swing wins. At rest equal contrary pushes cancel.
export function togetherUnder(first, second, left, right) {
  const x = left.z ? -left.z : left.x, y = right.z ? -right.z : right.x;
  const direction = Math.sign(first.game.night.rate);
  const same = Math.sign(x) === Math.sign(y);
  const pick = !x ? y : !y ? x : same ? Math.sign(x) : direction;
  const run = (x * pick > 0 && left.run) || (y * pick > 0 && right.run);
  first.help = Math.sign(y);
  second.help = Math.sign(x);
  return [{ ...left, x: pick, z: 0, run }, { ...right, x: pick, z: 0, run }];
}

// Use the room's one glass prop for the observer as well. The captive's own
// view already draws the glass, fog and breath. Only their camera is inside.
export function witness(night) {
  let wasUnder = false, fell = 9;
  return (guest, dt) => {
    if (!guest || night.under) {
      wasUnder = false;
      fell = 9;
      return;
    }
    if (guest.mode === "jar") {
      const t = Math.min(1, guest.since / 1.4);
      const up = t < 1 ? .46 * (1 - t * t * (3 - 2 * t)) ** 1.15 :
        .006 * Math.max(0, 1 - (guest.since - 1.4) / .16) * Math.abs(Math.sin((guest.since - 1.4) * 40));
      night.things.jar(true, up, guest.night.swing, 9);
      wasUnder = true;
      fell = 9;
      return;
    }
    if (wasUnder && guest.night.escaped) fell = guest.since;
    wasUnder = false;
    if (fell < .56) {
      night.things.jar(true, 0, 0, fell);
      night.things.shards(fell >= .52);
      fell += dt;
    }
  };
}
