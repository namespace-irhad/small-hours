// Nothing above these dents. The Hollow can travel only along connected
// shadows. The hoist or a lamp breaks the connection. Its last blow is
// committed to a spot on the floor so stepping back into light still works.
import { RATE, STEP, clamp, flat, here, pt } from "./measure.js";
import { shadowWays } from "./shadows.js";

// A sprint starts from rest. Allow a quarter second to react, then enough
// time to clear the 194 mm strike with a load, including acceleration.
const GATHER = Math.round(0.58 * RATE), RAISE = Math.round(0.83 * RATE);
export const PIN = Math.round(2.15 * RATE);
export function makeHollow(g) {
  const ways = shadowWays(), origin = ways.origin(), mark = ways.origin();
  // The shared press is made before its first visitor arrives. Its actor,
  // clock and controls are available only while the host is stepping it.
  let call = null, heardAt = -Infinity, echo = 0, quiet = 0, walked = 0, rest = 0;
  let wait = GATHER;
  const hollow = {
    kind: "hollow", ways, head: ways.origin(), active: false, marking: false, dents: [],
    strike: null, near: Infinity, connected: false, wake: 0, radius: 0.194,
    hear(event) {
      if (event.type === "bounce" || event.type === "sack" || event.type === "other" || event.type === "roll") {
        const at = ways.closest(event);
        if (at && event.loud > 0.075) { call = at; heardAt = g.tick; }
      }
      if (["step", "land", "climb", "gasp", "take", "place"].includes(event.type))
        echo = Math.max(echo, event.loud);
    },
    update() {
      const p = g.player, t = g.tick, h = hollow.head;
      const shifted = ways.change(g.changed, g.open("iris"), g.open("wick"));
      if (shifted && hollow.strike && !ways.closest(hollow.strike)) {
        // The shadow at the target can be severed while the travelling
        // pressure itself is still on the connected side of the gap.
        g.sound("snuff", hollow.strike, .28, "ash");
        hollow.strike = null;
        rest = 1.42;
      }
      if (shifted && !h.e.live) {
        // An isolated dent sinks. Its next journey has to begin at the mouth.
        if (hollow.active && rest <= 0) g.sound("snuff", h, .28, "ash");
        hollow.dents.push({ ...here(h), tick: t, deep: true });
        Object.assign(h, origin);
        hollow.active = false;
        hollow.strike = null;
        wait = GATHER;
        rest = 0.72;
        hollow.wake = 0;
      }
      const target = p.grounded && !p.climbing ? ways.closest(p, true, mark) : null;
      hollow.connected = !!target;
      if (t - heardAt > 2.7 * RATE || !call?.e.live) call = null;
      const aim = call ?? target;
      hollow.marking = !!aim;
      echo *= Math.exp(-1.8 * STEP);
      if (rest > 0) rest -= STEP;
      if (aim && !hollow.active && rest <= 0) {
        hollow.active = true;
        g.sound("press", h, 0.47, "ash");
        wait = GATHER;
        walked = 0;
      }
      quiet = aim ? 0 : quiet + STEP;
      if (hollow.active && --wait <= 0) {
        const stride = STEP * (0.46 + 0.32 * clamp(echo * 1.4) + 0.04 * p.load);
        const left = ways.advance(h, aim ?? origin, rest > 0 || hollow.strike ? 0 : stride);
        if (quiet > 1 && !aim && left < 0.001) hollow.active = false;
        if (left > 0 && !hollow.strike && rest <= 0) walked += stride;
        if (walked >= 0.151) {
          walked -= 0.151;
          hollow.dents.push({ ...here(h), tick: t, deep: false });
          g.sound("dent", h, 0.32 + 0.11 * echo, "ash");
        }
        if (target && !call && rest <= 0 && !hollow.strike && left < 0.11 &&
            g.space.clear(pt(h.x, 0.07, h.z), pt(p.x, 0.07, p.z), 0.018)) {
          hollow.strike = { ...here(p), tick: t, impact: t + RAISE };
          g.sound("draw", p, 0.54, "ash");
        }
      }
      const attack = hollow.strike;
      if (attack && t >= attack.impact) {
        hollow.dents.push({ ...here(attack), tick: t, deep: true });
        g.sound("slam", attack, 0.9, "ash");
        const landed = target && ways.closest(attack) && flat(p, attack) < hollow.radius &&
          g.space.clear(pt(attack.x, .07, attack.z), pt(p.x, .07, p.z));
        if (landed) g.strike();
        // It cannot wind up another blow while its weight is still on the
        // first sack. On a miss it recoils and can start back sooner.
        rest = landed ? PIN * STEP + .16 : 1.42;
        hollow.strike = null;
      }
      while (hollow.dents.length && t - hollow.dents[0].tick > 3.4 * RATE) hollow.dents.shift();
      hollow.wake = clamp(hollow.wake + STEP * (hollow.active ? 4 : -3));
      hollow.near = hollow.active && target ? ways.advance(h, target) : Infinity;
      const fear = hollow.strike ? 1 : target ? 0.18 + 0.82 * clamp(1 - hollow.near / 1.65) : 0;
      p.fear += (fear - p.fear) * (1 - Math.exp(-STEP * (fear > p.fear ? 12 : 1.5)));
    },
  };
  return hollow;
}
