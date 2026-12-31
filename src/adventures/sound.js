// Wood knocks, salt, iron and a very distant tide. An independent bus keeps
// the fire and the original giants quiet outside the house. Reuse the title
// volume control. No downloads and no browser input devices are involved.
import { ways } from "../title/ways.js";
import { DAWN, RATE, clamp, flat, random } from "./measure.js";
import { cycle, drip, impact, presses, tin } from "./places/foundry.js";
import { waterline } from "./places/sea.js";
import { shadedAt } from "./shadows.js";
import { answerAt, listening } from "./places/station.js";
import { braid } from "./braid.js";

function hiss(ctx, roll) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = roll() * 2 - 1;
  return b;
}

export function score(ctx, run, volume) {
  const g = run.game, sea = run.id === "cellar", roll = random(run.seed ^ 710731);
  const wave = hiss(ctx, roll), sustained = [], voices = new Set();
  const gain = (value, dest) => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(dest);
    return node;
  };
  const mix = gain(volume, ctx.destination), base = gain(0, mix);
  const ease = (param, value, time = .07) => param.setTargetAtTime(value, ctx.currentTime, time);
  const spatial = (at, p = g.player) => {
    const x = at.x - p.x, z = at.z - p.z, d = Math.hypot(x, z);
    const pan = (x * Math.cos(p.yaw) - z * Math.sin(p.yaw)) / (.09 + d);
    const level = 1 / (1 + .83 * d + .41 * d * d);
    return { pan, level };
  };
  function pan(to, p) {
    const o = ctx.createStereoPanner();
    o.pan.value = p;
    o.connect(to);
    return o;
  }
  function source(level, f, noise = false, q = .9) {
    const a = noise ? ctx.createBufferSource() : ctx.createOscillator();
    if (noise) {
      a.buffer = wave;
      a.loop = true;
      a.playbackRate.value = .67 + roll() * .61;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = f;
      filter.Q.value = q;
      a.connect(filter);
      filter.connect(level);
    } else {
      a.frequency.value = f;
      a.connect(level);
    }
    return a;
  }
  function bed(f, level, left, isNoise, quality) {
    const stereo = pan(base, left), send = gain(level, stereo);
    const a = source(send, f, isNoise, quality);
    a.start();
    sustained.push(a);
    let at = 0, value = level;
    return (v, p = left) => {
      if (ctx.currentTime - at < .036) return;
      at = ctx.currentTime;
      if (Math.abs(v - value) > .0003) { ease(send.gain, v, .16); value = v; }
      ease(stereo.pan, p, .12);
    };
  }
  const deep = bed(sea ? 173 : 68, .031, -.36, true, .84);
  const air = bed(sea ? 824 : 2714, .012, .36, true, .6);
  const turn = bed(sea ? 397 : 56, .007, .17, false);
  const harm = bed(sea ? 404 : 113, .004, -.08, false);
  const presence = bed(sea ? 1448 : 47, 0, 0, sea, 1.07);
  const out = (semitones) => 2 ** (semitones / 12);

  function knock(at, level, f, seconds, options = {}) {
    if (level <= .0005 || voices.size > 49) return;
    const near = spatial(at), t = ctx.currentTime + (options.after ?? 0), wait = options.rise ?? .004;
    const stereo = pan(base, near.pan);
    const envelope = gain(.00001, stereo);
    const a = source(envelope, f, options.hiss, options.q ?? .86);
    if (options.end && a.frequency) {
      a.frequency.setValueAtTime(f, t);
      a.frequency.exponentialRampToValueAtTime(options.end, t + seconds);
    }
    const peak = Math.max(.00002, near.level * level);
    envelope.gain.setValueAtTime(.00001, t);
    envelope.gain.exponentialRampToValueAtTime(peak, t + wait);
    envelope.gain.exponentialRampToValueAtTime(.00001, t + wait + seconds);
    voices.add(a);
    a.onended = () => { voices.delete(a); stereo.disconnect(); envelope.disconnect(); };
    a.start(t);
    a.stop(t + wait + seconds + .01);
  }
  function bell(at, f, size = .05) {
    knock(at, size, f, 1.04);
    knock(at, size * .41, f * 2.023, .78, { after: .008 });
    knock(at, size * .28, f * 3.83, .36, { after: .016 });
  }
  // The pressure is continuous, so either the shutter or the lamp can
  // silence it in mid-pull. Follow the actual strike, including a longer
  // draw for a heavy sack. Do not queue another clang after a light cut.
  function windlass() {
    const stereo = pan(base,0), motor = gain(0,stereo), teeth = gain(0,stereo);
    const pitch = source(motor, 92), rasp = source(teeth, 1755, true, 1.26);
    pitch.start(); rasp.start();
    sustained.push(pitch, rasp);
    let before, tooth;
    return () => {
      const aim = g.threat.strike;
      if (!aim) {
        if (before != null) {
          ease(motor.gain, 0, .019);
          ease(teeth.gain, 0, .012);
          before = null;
        }
        return;
      }
      const u = clamp((g.tick - aim.tick) / (aim.impact - aim.tick));
      const at = spatial(aim), rise = u * u * (3 - 2 * u);
      const slot = u < .41 ? 0 : u < .67 ? 1 : u < .872 ? 2 : 3;
      if (aim.tick === before && slot > tooth) {
        knock(aim, .094, 783 + slot * 69, .146, { end: 1257 });
        knock(aim, .11, 1763, .109, { hiss: true });
      }
      tooth = slot;
      before = aim.tick;
      ease(stereo.pan, at.pan, .04);
      ease(pitch.frequency, 92 + 428 * u * u, .026);
      ease(motor.gain, (.012 + .071 * rise) * at.level, .042);
      ease(teeth.gain, (.044 + .14 * rise) * at.level, .042);
    };
  }
  const tension = sea ? null : windlass();
  const pace = { wood: 371, board: 297, brine: 1526, crust: 2660, stone: 628, cloth: 753,
    rail: 1802, metal: 1117, ash: 583 };
  // The loudest piece knocks against the lining with a little delay.
  // Volume tracks its contribution to the real step, including crouching.
  const note = { silver_spoon: 972, brass_key: 1364, tide_ring: 764, copper_wire: 1668, mirror_shard: 2257 };
  function clink(e) {
    let heard, amount = 0;
    for (const it of g.player.bag) {
      if (!it.clink) continue;
      if (!heard || it.clink > heard.clink) heard = it;
      amount += it.clink;
    }
    if (!amount || !note[heard.cargo]) return;
    const pitch = note[heard.cargo], strength = Math.min(.067, amount * .16 * (.12 + .97 * clamp(e.loud)));
    knock(e, strength, pitch, .223, { after: .045 });
    knock(e, .52 * strength, pitch * 1.861, .274, { after: .068 });
  }
  function sound(e) {
    const s = e.surface, v = .018 + .31 * clamp(e.loud), f = (.86 + roll() * .31) * (pace[s] ?? 348);
    switch (e.type) {
      case "step": case "land": case "climb": case "bounce": case "other": {
        knock(e, v * 1.28, f, .153, { hiss: true, q: .69 });
        knock(e, v * .46, f > 1200 ? 149 : .61 * f, .127, { end: 77 });
        if (s === "brine") {
          knock(e, v * .62, 411, .196, { after: .017, end: 842 });
          knock(e, v, f * 1.3, .24, { after: .026, hiss: true });
        }
        if (s === "rail" || s === "metal") knock(e, v * .36, f, .38);
        if (e.type === "bounce") {
          knock(e, v * .72, .89 * f, .15, { after: .091, hiss: true });
          if (e.name === "spoon") bell(e, 972, v * (s === "cloth" ? .21 : .66));
        }
        if (e.type === "step" || e.type === "land") clink(e);
        break;
      }
      case "roll":
        knock(e, v * .69, 416, .34, { hiss: true, rise: .046 });
        knock(e, v * .54, 198, .14, { end: 106 });
        break;
      case "gasp": case "sack": case "rummage": case "stow": case "throw":
        knock(e, v * 1.6, e.type === "sack" ? 244 : 930, .38, { hiss: true, rise: .037 });
        break;
      case "place":
        knock(e, v, f, .11, { hiss: true });
        if (["key", "spoon", "ring", "watch", "thimble"].includes(e.name)) bell(e, f * 1.41, v * .45);
        break;
      case "take":
        if (["ring", "marble", "spoon", "key", "thimble", "watch"].includes(e.name)) bell(e, sea ? 957 : 724, v * .79);
        else knock(e, .061, 545, .26, { hiss: true });
        break;
      case "refuse": knock(e, .076, 315, .23, { end: 177 }); break;
      case "line": {
        // Hear the shuttle pass beneath, or over, a partner on its way
        // to the other end. The two catches have slightly different notes.
        const { edges, duration } = braid(g.level);
        knock(e, .053, 179, .33, { end: 498 });
        for (let i = 0; i < 6; i++) {
          const u = i / 6;
          knock(edges[i % 2].point(u), .127, 1881 - 671*u, .27,
            { after: duration*u, rise: .024, hiss: true });
        }
        for (const r of edges) {
          const end = r.point(1);
          knock(end, .093, 1151 - 192*r.side, .346, { after: r.duration });
          knock(end, .112, 613, .127, { after: r.duration, hiss: true });
        }
        break;
      }
      case "sluice":
        knock(e, .56, 414, 2.33, { hiss: true, rise: .26 });
        knock(e, .29, 1589, 2.88, { hiss: true, rise: .58 });
        break;
      case "drain":
        for (const i of [0, 1, 2]) {
          knock(e, .13, 869 - i * 187, .46, { after: i * .33, end: 133 });
          knock(e, .16, 361, .32, { after: i * .33, hiss: true });
        }
        break;
      case "ratchet":
        for (const i of [0, 1, 2, 3]) {
          knock(e, .11, 1384, .131, { after: i * .23, end: i % 2 ? 231 : 678 });
          knock(e, .136, 1735, .169, { after: i * .23, hiss: true });
        }
        break;
      case "snuff":
        knock(e, .35, 5174, 1.11, { hiss: true, rise: .022 });
        knock(e, .19, 511, .41, { end: 81 });
        break;
      case "unpin":
        knock(e, .31, 134, .29, { end: 539 });
        knock(e, .19, 1439, .51, { hiss: true, rise: .091 });
        bell(e, 858, .082);
        break;
      case "iris": case "wick":
        knock(e, .34, 271, .71, { hiss: true });
        knock(e, .122, 142, .97, { end: 83 });
        bell(e, e.type === "wick" ? 718 : 431, .037);
        break;
      case "crack":
        for (let i = 0; i < 4; i++) knock(e, .167, 2400 + roll() * 2100, .12, { after: .029 * i, hiss: true });
        break;
      case "strain": case "lighten": {
        const heavy = e.type === "strain";
        knock(e,.073,heavy ? 818 : 317,.313,{ end: heavy ? 317 : 818 });
        knock(e,.093,2116,.098,{ hiss: true, after: .051 });
        knock(e,.061,1476,.143,{ after: .053 });
        break;
      }
      case "crystal":
        bell(e, 1404, .049);
        knock(e, .117, 3912, .84, { rise: .27, hiss: true });
        break;
      case "retread":
        knock(e, v * .73, 2079, .187, { hiss: true, q: 1.8 });
        knock(e, v * .41, 468, .426, { rise: .028, end: 313 });
        break;
      case "sever":
        knock(e, .125, 2012, .39, { end: 132, rise: .019 });
        knock(e, .182, 1719, .44, { hiss: true });
        bell(e, 645, .033);
        break;
      case "shear":
        for (let i = 0; i < 3; i++) {
          knock(e, .086, 661 + 127 * i, .41, { rise: .083, after: .168 * i, end: 1718 + i * 241 });
          knock(e, .12, 2381, .26, { rise: .068, after: .168 * i, hiss: true });
        }
        break;
      case "split":
        knock(e, .29, 1204, .83, { hiss: true, q: .4 });
        knock(e, .091, 561, .64, { end: 82 });
        // A quiet overtone picked up by the film in the big band. Once
        // the little ring is gone, the sound behind him has no answer.
        if (sea && !g.changed && !g.level.drum.open) {
          const at = g.level.hoops[0];
          knock(at,.034,1404,1.14,{ rise:.071, after:.017 });
          knock(at,.019,934,.836,{ rise:.18, after:.017 });
        }
        break;
      case "tin":
        // Two close notes beat against one another as the membrane rings.
        knock(e,.29,217,.097,{ end:762 });
        knock(e,.15,2851,.218,{ hiss:true });
        for (const f of [653,657.3]) knock(e,.096,f,tin.seconds,{ rise:.036 });
        knock(e,.045,1159,2.15,{ rise:.062 });
        break;
      case "press": case "dent": case "slam":
        knock(e, v, 97, .44, { end: 36 });
        knock(e, v * 1.44, 211, .31, { hiss: true });
        knock(e, v * .24, 412, .39, { after: .042 });
        break;
      case "scrape":
        knock(e, .22, 1022, .33, { rise: .057, q: 2.08, hiss: true });
        knock(e, .064, 245, .38, { rise: .062, end: 119 });
        break;
      case "draw":
        knock(e, .092, 784, .19, { end: 1038 });
        knock(e, .16, 2169, .147, { hiss: true });
        break;
      case "strike":
        knock(e, .136, 207, .91, { end: 49 });
        knock(e, .37, 427, .72, { hiss: true });
        break;
      case "turn":
        if (sea) {
          const wet = g.level.hoops[0];
          knock(wet,.136,331,.236,{ rise:.067, end:1446 });
          knock(wet,.199,3882,1.31,{ hiss:true, rise:.113, after:.243 });
          // A fog signal with the same fifth as the two bells on the door.
          for (const h of [1, 1.499, 2.003, 2.995]) {
            knock(e, .125 / h, 94 * h, 3.4, { rise: .259, end: 91 * h });
            knock(e, .081 / h, 94 * h, 1.93, { after: 1.48, rise: .166, end: 85 * h });
          }
          knock(e, .36, 172, 2.73, { hiss: true, rise: .12 });
        } else bell(e, 357, .116);
        break;
      case "home": {
        const carried = g.body.hasSack && g.player.bag.length;
        // A thumb releases the catch. Empty retreats get only the sound
        // of the door and the floorboard on the far side.
        knock(e, .074, 753, .141, { end: 188 });
        knock(e, .152, 611, .389, { after: .42, hiss: true });
        knock(e, .043, 154, .528, { after: .45, end: 91 });
        if (!carried) break;
        for (const i of [0, 1, 2])
          knock(e, .052, 287 * out([0, 7, sea ? 12 : 14][i]), 1.2, { after: i * .21, rise: .041 });
        if (g.player.bag.some((it) => it.memory)) {
          const f = sea ? 574 : 859;
          knock(e, .044, f * 2, 1.04, { after: .27, rise: .07 });
          knock(e, .033, f, .84, { after: .59, rise: .1 });
        }
        break;
      }
      case "caught":
        knock(e, .14, 157, 2.17, { end: 26 });
        if (sea) {
          for (let j = 0; j < 4; j++) {
            knock(e, .082, 1134 + j * 317, 1.38, { after: .11 * j, end: 500 + j * 34 });
            knock(e, .23, 2691, .44, { after: .09 * j, hiss: true });
          }
        } else {
          knock(e, .38, 110, .39, { after: .37, end: 36 });
          knock(e, .54, 311, .57, { after: .39, hiss: true });
        }
        break;
      case "day":
        // A clock that has wound all the way down.
        for (const i of [0, 1, 2]) {
          knock(e, .052, 788 - i * 104, .32, { after: .135 * i, end: 114 });
          knock(e, .12, 1157, .16, { after: .135 * i, hiss: true });
        }
        knock(e, .21, 957, 1.6, { hiss: true, rise: .52 });
        break;
    }
  }
  let paused = true, when = 3.8, previous = -1;
  let second = -1;
  const duration = DAWN / RATE;
  function watch(t) {
    const now = Math.floor(t), before = second;
    second = now;
    if (g.mode !== "play" || now === before || before < 0 || now < before) return;
    const remaining = duration - now;
    if (remaining <= 45 && (remaining % 15 === 0 || remaining === 5)) {
      // The clock rings out across the whole room, softly enough to hear
      // the next footprint or intake of breath over it.
      for (let i = 0; i < (remaining <= 15 ? 3 : 2); i++) {
        const after = i * .246;
        knock(g.player, .047, 574, .84, { after });
        knock(g.player, .027, 1163, .88, { after });
      }
    }
    for (const e of g.level.exits) {
      const d = flat(e, g.player);
      if (d > .7) continue;
      const v = .027 * (1 - d / .7);
      knock(e, v * 1.8, 1429, .121, { hiss: true });
      knock(e, v, now % 2 ? 888 : 708, .128, { end: 387 });
    }
  }
  // Siphon holes along the gutter ring in succession as they dry. Their
  // positions are in the same order as the water travels under the band.
  const drains = sea ? g.level.pools.flatMap((b, j) => {
    const [a, c, d] = b.flow;
    return (j ? [.18,.49,.85] : [.05,.41,.85]).map((u) => {
      const x = b.max[0] + (b.min[0] - b.max[0]) * (a ? u : .5);
      const z = b.min[2] + (b.max[2] - b.min[2]) * (c ? u : .5);
      return { x, z, distance: a * x + c * z + d };
    });
  }) : [];
  function ebb() {
    const advance = waterline(g);
    if (advance > 0 && advance < 2.17 && advance - previous < .32) {
      for (let i = 0; i < drains.length; i++) {
        const t = drains[i];
        if (previous >= t.distance || advance < t.distance) continue;
        knock(t, .23, 1477, .71, { rise: .078, hiss: true });
        knock(t, .124, 199 + 47 * i, .28, { after: .044, end: 612 });
        bell(t, 499 * out([0, 2, 7, 9, 12, 7][i]), .039);
      }
    }
    previous = advance;
  }
  let shut = null, clear;
  const step = { x:0, z:-.779 };
  function machinery(t) {
    // The two glasses at the bottom step sing together only when
    // the central lane is isolated. A shutter can open without that
    // answering note once the press has a second path to the lane.
    const light = shadedAt(g) > g.tick;
    if (clear != null && light !== clear) {
      knock(step,.124,865,.53,{ end:light ? 1298 : 273, rise:.086 });
      if (light) bell(step,1298,.087);
      else knock(step,.237,314,.74,{ rise:.19, hiss:true, q:1.4 });
    }
    clear = light;
    const closing = g.changed && !g.open("iris");
    if (shut === false && closing) {
      const after = (g.tick - g.changedAt) < RATE ? .774 : .34;
      for (const side of [-1, 1]) {
        const gate = { x: .25 + .77 * side, z: -2.51 };
        knock(gate, .19, 507, .83, { rise: .12, hiss: true });
        knock(gate, .361, 152, 1.67, { after, end: 86 });
        knock(gate, .161, 746 + 3 * side, .89, { after });
      }
    }
    shut = closing;
    if (previous > 0 && t > previous && t - previous < .47) {
      for (let i = 0; i < presses.length; i++) {
        if (cycle(previous, i) >= impact || cycle(t, i) < impact) continue;
        const at = { x: presses[i], z: 4.05 };
        knock(at, .17, 252, 1.36, { end: 92 });
        knock(at, .26, 1395, .69, { hiss: true });
        bell(at, 823 + 12 * i, .054);
      }
      const plate = g.level.pickups[0];
      if (!g.changed && t % drip >= .454 && previous % drip < .454 && flat(g.player, plate) > .17) {
        knock(plate, .086, 3641, .35, { hiss: true });
        bell(plate, 1176, .027);
      }
    }
    previous = t;
  }
  // One soft phrase from the empty setting. He can hear it again if he
  // returns and looks through it. Bring back the other piece and the
  // missing half of the chord finally sounds, across the rim from him.
  let seen = false, spoke = -Infinity;
  const here = g.level.pickups[0];
  const was = g.progression.clues.includes(here.cargo);
  const both = g.progression.clues.includes(sea ? "sun_crumb" : "tide_ring");
  function inside(t) {
    if (!was && (!g.changed || g.tick - g.changedAt < .32 * RATE)) return;
    const d = Math.hypot(g.player.x - here.x, g.player.y - here.y, g.player.z - here.z);
    if (d > .59) seen = false;
    if (seen || t - spoke < 9 || d > .287 || g.player.pitch > -.321 || g.mode !== "play") return;
    seen = true;
    spoke = t;
    const left = sea ? { x: here.x - .125, z: here.z } : { x: here.x, z: here.z - .125 };
    const right = sea ? { x: here.x + .125, z: here.z } : { x: here.x, z: here.z + .125 };
    if (both || sea) {
      knock(left, .037, 429, 1.739, { rise: .138 });
      knock(left, .084, 783, 1.416, { hiss: true, rise: .37 });
      knock(left, .023, 286, .94, { after: .83, rise: .08 });
    }
    if (both || !sea) {
      const after = both ? .434 : .077;
      knock(right, .039, 643, 1.51, { after, rise: .091 });
      knock(right, .021, 1292, .816, { after, rise: .097 });
      knock(right, .025, 856, 1.14, { after: .69 + after, rise: .129 });
    }
  }
  // A distant pair of taps. Only after his own breathing stops do the
  // copper and the glass carry a much nearer breath in the other yard.
  const port = g.level.station;
  let nextCall = 4.87, answered = -Infinity, speaking = false;
  function telephone(t) {
    if (!port || g.mode !== "play") return;
    const listeningNow = listening(g);
    if (listeningNow < .01) speaking = false;
    if (listeningNow >= answerAt && !speaking && t - answered > 3.46) {
      speaking = true;
      answered = t;
      nextCall = t + 12.7;
      knock(port, .136, 553, .164, { end: 397 });
      knock(port, .101, 1763, .317, { after: .251, end: 1233 });
      knock(port, .215, 1611, .697, { after: .427, hiss: true, q: .48, rise: .185 });
      knock(port, .163, 564, 1.568, { after: .59, hiss: true, q: .73, rise: .396 });
      knock(port, .043, sea ? 643 : 429, 1.65, { after: .76, rise: .113 });
      knock(port, .023, 856, 1.461, { after: 1.086, rise: .211 });
    } else if (t >= nextCall) {
      nextCall += 13.71 * (1 + Math.floor((t - nextCall)/13.71));
      const close = Math.hypot(g.player.x - port.x, g.player.y - port.y, g.player.z - port.z);
      if (speaking || close > 3 || (g.threat.near ?? Infinity) < .41) return;
      for (const after of [0,.286]) {
        knock(port, .063, 629, .102, { after, end: 331 });
        knock(port, .065, 1636, .154, { after, hiss: true });
        knock(port, .033, sea ? 429 : 643, .786, { after: after+.017 });
      }
    }
  }
  return {
    volume(level) { ease(mix.gain, clamp(level)); },
    tick(stopped) {
      if (stopped !== paused) { paused = stopped; ease(base.gain, paused ? 0 : .72); }
      if (paused || ctx.state === "suspended") return;
      const t = g.night.clock, tide = Math.sin(1.14 * t + Math.sin(t * .33)) * .5 + .5;
      const h = g.threat, danger = h.warning || h.active, at = spatial(h.active ? h.head : h.next ?? h.head);
      deep(sea ? .083 + .19 * tide : .21 + .077 * Math.cos(t * 2.16));
      air(sea ? .028 + .04 * tide : g.changed ? .015 : .033);
      turn(sea ? .0032 * tide : .014 + .0048 * Math.sin(2.23 * t));
      harm(sea ? .0025 * tide : .0061);
      presence(danger ? (sea ? .13 : .092 * h.wake) * at.level : 0, at.pan);
      watch(t);
      if (sea) ebb();
      else {
        machinery(t);
        tension();
      }
      inside(t);
      telephone(t);
      if (sea && t > when) {
        const distant = { x: 3 * (roll() - .5), z: -1.6 };
        bell(distant, 548 * out([0, 5, 7][Math.floor(roll() * 3)]), .039);
        when = t + 9 + roll() * 7;
      }
      for (const e of g.events) sound(e);
      if (g.pulse?.beat && g.pulse.level > .26) {
        knock(g.player, .059 * g.pulse.level, 74, .24);
        knock(g.player, .036 * g.pulse.level, 61, .19, { after: .153 });
      }
    },
    dispose() {
      mix.gain.cancelScheduledValues(ctx.currentTime);
      mix.gain.setTargetAtTime(0, ctx.currentTime, .024);
      for (const a of [...sustained, ...voices]) a.stop(ctx.currentTime + .17);
    },
  };
}

export function soundscape(original) {
  let ctx, layer, before, volume;
  return {
    enter(run) {
      volume = clamp(ways().sound ** 1.6 * 1.6);
      before = original.setVolume;
      before(0);
      original.setVolume = (v) => {
        volume = clamp(v);
        layer?.volume(volume);
      };
      try {
        ctx ??= new AudioContext({ latencyHint: "interactive" });
        layer = score(ctx, run, volume);
        this.resume();
      } catch (e) { console.warn("Away sound unavailable", e); }
    },
    resume() { if (ctx?.state === "suspended") ctx.resume().catch(() => {}); },
    update(dt, game, stopped) { layer?.tick(stopped); },
    leave() {
      layer?.dispose();
      layer = null;
      original.setVolume = before;
      before(volume);
    },
  };
}
