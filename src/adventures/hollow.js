// Nothing above these dents. The Hollow can travel only along connected
// shadows. The hoist or a lamp breaks the connection. Its last blow is
// committed to a spot on the floor so stepping back into light still works.
import { RATE, STEP, clamp, flat, here, pt } from "./measure.js";
import { shadowWays } from "./shadows.js";
import { escapeTime } from "./walk.js";
import { rings, tin } from "./places/foundry.js";

const GATHER = Math.round(0.58 * RATE);
// A heavier impression takes longer to raise. Start the clock once, at
// commitment. A quarter second to react, then a dash from rest on open
// ground, including the rise out of a crouch and 16 mm beyond the lip.
function raise(p, radius) {
  return Math.ceil(RATE * Math.max(.83, .25 + escapeTime(p, radius + .016)));
}
export const PIN = Math.round(2.15 * RATE);

// A companion can take the weight off the very patch that held him.
// Sample the new light immediately, even on the last tick of a pin.
// Do not advance or invalidate the room's shared pressure graph here.
export function liftWeight(g, at) {
  const after = shadowWays();
  after.change(g.changed, g.open("iris"), g.open("wick"));
  if (after.closest(at)) return false;
  g.pinned = g.tug = 0;
  g.sound("unpin", at, .31, "ash");
  return true;
}

export function makeHollow(g) {
  const ways = shadowWays(), origin = ways.origin(), mark = ways.origin();
  // The shared press is made before its first visitor arrives. Its actor,
  // clock and controls are available only while the host is stepping it.
  let call = null, ringing = false, through = -Infinity, echo = 0, quiet = 0, walked = 0, rest = 0;
  let wait = GATHER, lastPull = -Infinity, note;
  const hollow = {
    kind: "hollow", ways, head: ways.origin(), active: false, marking: false, dents: [],
    strike: null, near: Infinity, connected: false, warning: false, wake: 0, radius: 0.194,
    hear(event) {
      if (event.type === "bounce" || event.type === "sack" || event.type === "other" || event.type === "roll") {
        const at = ways.closest(event);
        if (at && event.loud > 0.075) {
          // A crumb skips again after touching the tin. Its soft second
          // bounce cannot drown out a note that is still ringing.
          const struck = rings(event);
          if (!struck && ringing && call?.e.live && g.tick <= through) return;
          ringing = struck;
          call = at;
          through = g.tick + Math.round((ringing ? tin.seconds : 2.7)*RATE);
          if (ringing) note = event;
        }
      }
      if (["step", "land", "climb", "gasp", "take", "place"].includes(event.type))
        echo = Math.max(echo, event.loud);
    },
    update() {
      const p = g.player, t = g.tick, h = hollow.head;
      // Sound the shared note here, after both thieves have stepped. A
      // bounce during the first walk would otherwise reach the second
      // seat just before its old frame sounds are cleared.
      if (note) {
        hollow.peal = t;
        through = t + Math.round(tin.seconds*RATE);
        g.sound("tin", note, Math.min(.347,note.loud*.93),"metal");
        note = null;
      }
      const shifted = ways.change(g.changed, g.open("iris"), g.open("wick"));
      if (shifted && hollow.strike && !ways.spans(h, hollow.strike)) {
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
      if (t > through || !call?.e.live) call = null;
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
        if (quiet > 1 && !aim && !hollow.strike && left < 0.001) hollow.active = false;
        if (left > 0 && !hollow.strike && rest <= 0) walked += stride;
        if (walked >= 0.151) {
          walked -= 0.151;
          hollow.dents.push({ ...here(h), tick: t, deep: false });
          g.sound("dent", h, 0.32 + 0.11 * echo, "ash");
        }
        if (target && !call && rest <= 0 && !hollow.strike && left < 0.11 &&
            ways.spans(h, p) && g.space.clear(pt(h.x, 0.07, h.z), pt(p.x, 0.07, p.z), 0.018)) {
          hollow.strike = { ...here(p), tick: t, impact: t + raise(p, hollow.radius) };
          g.sound("draw", p, 0.54, "ash");
        }
      }
      const attack = hollow.strike;
      if (attack && t >= attack.impact) {
        hollow.dents.push({ ...here(attack), tick: t, deep: true });
        g.sound("slam", attack, 0.9, "ash");
        const landed = target && flat(p, attack) < hollow.radius && ways.spans(attack, p) &&
          g.space.clear(pt(attack.x, .07, attack.z), pt(p.x, .07, p.z));
        if (landed) g.strike();
        // It cannot wind up another blow while its weight is still on the
        // first sack. On a miss it recoils and can start back sooner.
        rest = landed ? PIN * STEP + .16 : 1.42;
        hollow.strike = null;
      }
      while (hollow.dents.length && t - hollow.dents[0].tick > 3.4 * RATE) hollow.dents.shift();
      // After a miss the filings settle. They begin to rise a third of
      // a second before it can close on a new mark.
      hollow.wake = clamp(hollow.wake + STEP * (hollow.active && rest < .34 ? 4 : -5));
      hollow.near = hollow.active && target ? ways.advance(h, target) : Infinity;
      // A scrape before it settles on a mark. A throw can still turn it
      // aside. Once the filings stand up it will never move the blow.
      const pull = !call && rest <= 0 && !hollow.strike && hollow.near <= .49;
      if (pull && !hollow.warning && t - lastPull > 1.2 * RATE) {
        lastPull = t;
        g.sound("scrape", h, .31, "ash");
      }
      hollow.warning = pull;
      const fear = hollow.strike ? 1 : target ? 0.18 + 0.82 * clamp(1 - hollow.near / 1.65) : 0;
      p.fear += (fear - p.fear) * (1 - Math.exp(-STEP * (fear > p.fear ? 12 : 1.5)));
    },
  };
  return hollow;
}
