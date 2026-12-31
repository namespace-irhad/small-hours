// The sound of the bigger house and of the walker. Lives inside the desk that
// src/sound/sound.js builds; NOTES.md lists the few hooks it needs there.
import steps from "../../assets/audio/walker_steps.mp3";
import boards from "../../assets/audio/walker_boards.mp3";
import breath from "../../assets/audio/walker_breath.mp3";
import cloth from "../../assets/audio/walker_cloth.mp3";
import lamp from "../../assets/audio/walker_lamp.mp3";
import doors from "../../assets/audio/walker_doors.mp3";
import rooms from "../../assets/audio/walker_rooms.mp3";
import food from "../../assets/audio/food.mp3";
import { TAKES } from "./house-takes.js";
import { echoOf, isWay, one, travel, where } from "./house-space.js";

export const HOUSE_FILES = { walker_steps: steps, walker_boards: boards, walker_breath: breath, walker_cloth: cloth, walker_lamp: lamp, walker_doors: doors, walker_rooms: rooms, food };

// Loose boards: x, z, which creak, its pitch, how loud. A board always makes
// the same sound, so the player can learn where he is. Few and far apart: one
// at the front door, the pantry door, the kitchen door, the bedroom door, the
// far end of the hall, and one beside his bed. The thief is too light for them.
export const LOOSE = [
  [-3.0, 3.1, 0, 1, 0.8], [-3.8, 2.55, 1, 1, 0.9], [-3.0, 1.0, 2, 1, 1], [-3.8, -1.2, 3, 1, 0.9], [-2.95, -2.6, 4, 1, 0.8], [-5.4, -1.7, 5, 1, 0.9],
];
export const STONE = ["kitchen", "pantry"]; // all other floors are boards
const DOOR = { kitchen: { x: -2.2, y: 0.9, z: 1.4 }, front: { x: -3, y: 1, z: 3.95 }, pantry: { x: -3.8, y: 0.9, z: 2.55 }, bedroom: { x: -3.8, y: 0.9, z: -1.2 }, trapdoor: { x: -3, y: 0, z: -3.7 } };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const vary = (spread) => 1 + (Math.random() * 2 - 1) * spread;
const OPEN = 19000, ZERO = { x: 0, y: 0, z: 0 };

// ears: what the thief hears goes in here. stone: the kitchen's echo, stoneOut:
// what comes out of it, not connected yet.
export function buildHouse(ctx, buffers, { ears, stone, stoneOut }) {
  const gain = (v, ...to) => { const g = ctx.createGain(); g.gain.value = v; to.forEach((t) => g.connect(t)); return g; };
  const lowpass = (hz, to, Q = 0.4) => { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = hz; f.Q.value = Q; f.connect(to); return f; };
  const ease = (param, v, time) => (time ? param.setTargetAtTime(v, ctx.currentTime, time) : (param.value = v));

  // --- Echoes: one for each kind of room. there: what the walker does, here:
  // what the thief does and what reaches him where he is.
  const there = gain(1), here = gain(1), buses = {};
  for (const [name, middle] of Object.entries({ kitchen: { x: 0, y: 1, z: 0.5 }, hall: { x: -3, y: 1, z: 1 }, pantry: { x: -5, y: 1, z: 2.6 }, bedroom: { x: -5.4, y: 1, z: -1.4 }, way: null })) {
    const pan = ctx.createStereoPanner(), dull = lowpass(OPEN, pan), out = gain(1, dull);
    pan.connect(ears);
    let into = stone;
    if (name === "kitchen") stoneOut.connect(out);
    else {
      into = ctx.createConvolver();
      into.normalize = false;
      into.buffer = echoOf(ctx, name);
      into.connect(gain(name === "way" ? 0.6 : 0.5, out));
    }
    const a = gain(0, into), b = gain(0, into);
    there.connect(a);
    here.connect(b);
    buses[name] = { middle, pan, dull, out, there: a, here: b };
  }
  const kind = (zone) => (isWay(zone) ? "way" : zone);

  // --- Takes.
  const used = {};
  function play(name, to, { level = 1, rate = 1, late = 0, fadeIn = 0.002, long, take, from = 0, until } = {}) {
    const { takes, file } = TAKES[name], old = (used[name] ??= []);
    until ??= takes.length;
    if (take === undefined) do take = from + Math.floor(Math.random() * (until - from)); while (old.includes(take));
    old.push(take);
    while (old.length > Math.min(2, until - from - 1)) old.shift();
    const s = ctx.createBufferSource(), g = gain(0, to), t = ctx.currentTime + late, natural = takes[take][1] / rate + 0.03, all = Math.max(0.08, Math.min(long ?? natural, natural));
    s.buffer = buffers[file];
    s.playbackRate.value = rate;
    s.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + fadeIn);
    if (all < natural) {
      g.gain.setValueAtTime(level, t + Math.max(fadeIn, all - 0.35));
      g.gain.linearRampToValueAtTime(0, t + all);
    }
    s.start(t, takes[take][0]);
    s.stop(t + all + 0.02);
    s.onended = () => g.disconnect();
    return { stop(time) {
      const now = ctx.currentTime;
      g.gain.cancelAndHoldAtTime?.(now);
      g.gain.setTargetAtTime(0, now, time / 3);
      s.stop(now + time * 2);
    } };
  }
  function loop(name, to) {
    const { file, takes: [[at, long]] } = TAKES[name], s = ctx.createBufferSource(), g = gain(0, to);
    Object.assign(s, { buffer: buffers[file], loop: true, loopStart: at, loopEnd: at + long });
    s.connect(g);
    s.start(0, at + Math.random() * long);
    return g.gain;
  }

  // --- A place with two ways to the ear: the air, through the openings, and
  // the wall, dull and straight.
  const ear = { x: 0, y: 1, z: 0 }, places = [];
  let open = {};
  function place(near, wet = 0.3, fall = 0.85) {
    const panner = (model) => { const p = ctx.createPanner(); Object.assign(p, { panningModel: model, distanceModel: "inverse", refDistance: near, rolloffFactor: fall }); p.connect(ears); return p; };
    // HRTF alone gives low sounds almost no side on loudspeakers, so some plain
    // left and right goes with it.
    const direct = panner("HRTF"), plain = panner("equalpower"), solid = panner("equalpower"),
      again = gain(0, here), air = gain(1, gain(0.75, direct), gain(0.6, plain), again), duller = lowpass(OPEN, air, 0.5), dull = lowpass(OPEN, duller, 0.5), wall = gain(0, solid), thick = lowpass(780, lowpass(780, wall, 0.6), 0.6), send = gain(wet, there), into = gain(1, dull, thick, send);
    const at = { ...ZERO }, shown = { ...ZERO };
    const put = (p, v) => ((p.positionX.value = v.x), (p.positionY.value = v.y), (p.positionZ.value = v.z));
    const me = { in: into, at, facing: 0,
      // time 0: at once, for a new sound in this place.
      hear(time = 0.08, dt = 0) {
        const { from, to, air: a, wall: w } = travel(ear, at, open), k = time ? 1 - Math.exp(-dt / 0.06) : 1;
        for (const c of ["x", "y", "z"]) shown[c] += (a.at[c] - shown[c]) * k;
        put(direct, shown);
        put(plain, shown);
        put(solid, at);
        // Round a corner it goes over a moment, not from one picture to the next.
        for (const f of [dull, duller]) ease(f.frequency, Math.max(90, a.hz * (1 - 0.7 * me.facing)), time && 0.3);
        ease(air.gain, a.gain, time && 0.3);
        ease(wall.gain, w.gain, time);
        ease(thick.frequency, w.hz, time);
        ease(send.gain, wet / Math.sqrt(1 + Math.max(0, a.long - near) / near), time);
        ease(again.gain, from === to ? 0 : (isWay(from) ? 0.2 : 0.5) * wet, time);
      },
      move(p) { Object.assign(at, { x: p.x, y: p.y, z: p.z }); },
    };
    places.push(me);
    return me;
  }
  const floor = [0, 1, 2, 3].map(() => place(0.75, 0.25, 0.72)), face = place(0.6, 0.28), coat = place(0.5, 0.2), light = place(0.35, 0.22), door = place(0.7, 0.4), gap = place(0.7, 0.35, 0.7);
  let turn = 0;
  const ground = (x, z, y = 0.01) => { const p = floor[turn++ % 4]; p.move({ x, y, z }); p.hear(0); return p.in; };

  gap.move({ x: -3, y: 0.12, z: 3.93 }); // the gap under the front door
  const draught = loop("draught", gap.in), air = { hall: loop("hallAir", ears), pantry: loop("pantryAir", ears), way: loop("wallAir", ears) },
    crack = place(0.9, 0.3), whistle = loop("windowAir", crack.in);
  crack.move({ x: -7.05, y: 1.4, z: -1.65 }); // the window of the bedroom

  // --- The walker.
  const be = { b: 0, dir: 0, since: 0, rest: 0, long: [2, 2], voice: null, held: 0, hush: 0, sniffs: 0, turned: 0, heading: null, act: "none", swing: 0, phase: 0, side: 0, left: -9, stride: 0.95, trail: 0, drawn: 0, drag: null, walked: 9, seen: false }, point = { ...ZERO };
  const read = (w, name, spare) => { const v = typeof w[name] === "function" ? w[name](point) ?? point : w[name]; return v ?? spare; };

  function step(w, s) {
    const zone = where({ x: s.x, y: 1, z: s.z }), stone = s.surface ? s.surface === "stone" : STONE.includes(zone), force = clamp(s.force ?? 0.7), to = ground(s.x, s.z), lame = s.foot === "right", now = ctx.currentTime;
    play(stone ? "walkStone" : lame ? "walkLame" : "walkBoard", to, { level: 0.75 + 0.95 * force, rate: vary(0.04) * (lame && stone ? 0.94 : 1) });
    // While the good foot carries him the lame one is drawn after it, up to
    // where it will come down. be.stride: how long that took the last times.
    if (lame) {
      const took = now - be.left;
      if (took < 1.6) be.stride += (took - be.stride) * 0.5;
      be.trail = s.scrape ?? 0;
      if (s.scrape > 0.2 && now > be.drawn) play("walkDrag", to, { level: 0.5 * s.scrape, rate: 1.2, long: 0.3 }); // turning on the spot
    } else {
      be.left = now;
      if (be.trail > 0.2 && (w.speed ?? 0) > 0.15) {
        const long = 0.7, late = Math.max(0.12, be.stride - long + 0.03), m = 0.12 / Math.max(0.12, w.speed);
        be.drag = play("walkDrag", ground(s.x - Math.sin(w.heading ?? 0) * m, s.z - Math.cos(w.heading ?? 0) * m), { level: 0.55 + 0.5 * clamp(be.trail), rate: vary(0.06), late });
        be.drawn = now + be.stride + 0.4;
      }
    }
    const loose = LOOSE.reduce((best, b) => (Math.hypot(b[0] - s.x, b[1] - s.z) < (best ? Math.hypot(best[0] - s.x, best[1] - s.z) : 0.34) ? b : best), null);
    if (loose) play("board", ground(loose[0], loose[1]), { take: loose[2], level: loose[4] * (0.6 + 0.5 * force), rate: loose[3], late: 0.1 });
    play("coat", coat.in, { level: 0.4 + 0.4 * clamp((w.speed ?? 0.4) / 0.7), rate: vary(0.1), late: 0.12 });
    be.swing = Math.min(1, be.swing + 0.3 + 0.25 * force);
    be.walked = 0;
    if (Math.random() < 0.1) play("lampClink", light.in, { level: 0.2 + 0.25 * be.swing, rate: vary(0.08), late: 0.15 });
  }

  function walker(dt, w) {
    if (!w) return void (be.voice?.stop(0.1), (be.voice = null), (be.seen = false));
    const h = w.heading ?? 0, x = w.x, z = w.z, dx = ear.x - x, dz = ear.z - z, away = Math.hypot(dx, dz) || 1;
    const act = w.act ?? "none", how = w.how ?? 1;
    be.walked += dt;
    face.move(read(w, "nose", { x: x - 0.12 * Math.sin(h), y: 1.72, z: z - 0.12 * Math.cos(h) }));
    face.facing = 0.5 - 0.5 * clamp((-Math.sin(h) * dx - Math.cos(h) * dz) / away, -1, 1);
    coat.move({ x, y: 0.7, z });
    light.move(read(w, "lamp", { x: x - 0.3 * Math.cos(h) - 0.25 * Math.sin(h), y: 0.75, z: z + 0.3 * Math.sin(h) - 0.25 * Math.cos(h) }));
    if (!be.seen) (be.seen = true), (be.sniffs = w.sniffs ?? 0), (be.b = w.breath ?? 0), (be.heading = h), [face, coat, light].forEach((p) => p.hear(0));
    for (const s of w.steps ?? []) step(w, s);

    // He stops to listen: everything about him stops with him, in a tenth of a
    // second. Then the house is quieter than before.
    const holds = (act === "listen" && how > 0.08) || (w.alert ?? 0) > 0.6;
    if (holds) {
      if (!be.held) {
        be.voice?.stop(0.06);
        be.voice = null;
        be.drag?.stop(0.05);
        be.drag = null;
        // The other hand on the lantern. The last thing one hears of him, so it
        // has to get through fire and snoring.
        if (be.walked < 6) play("lampGrip", light.in, { level: 1.6, rate: vary(0.04) });
      }
      be.held += dt;
    } else be.held = 0;
    be.hush += ((be.held > 0.25 ? clamp(1.5 - away / 5) : 0) - be.hush) * (1 - Math.exp(-dt / (be.held ? 0.15 : 0.9)));

    // Breath: a new take each time the body turns from in to out and back.
    const b = w.breath ?? be.b, v = (b - be.b) / Math.max(dt, 1e-3), dir = Math.abs(v) < 0.08 ? 0 : Math.sign(v);
    be.b = b;
    be.since += dt;
    be.rest = dir ? 0 : be.rest + dt;
    if (dir && dir !== be.dir && !holds && (act !== "sniff" || dir < 0)) {
      if (be.dir && be.since < 6) be.long[be.dir > 0 ? 0 : 1] = clamp(be.since, 0.7, 4.5);
      const out = dir < 0, name = out ? "walkOut" : "walkIn", take = Math.floor(Math.random() * TAKES[name].takes.length), long = be.long[out ? 1 : 0];
      be.voice?.stop(0.15);
      be.voice = play(name, face.in, { take, level: vary(0.4) * (Math.random() < 0.2 ? 0.3 : 0.9), rate: clamp(TAKES[name].takes[take][1] / long, 0.82, 1.22) * vary(0.06), long: long * 1.1, fadeIn: 0.03 });
      be.dir = dir;
      be.since = 0;
    } else if (be.rest > 0.4 && be.voice) be.voice.stop(0.2), (be.voice = null), (be.dir = 0);
    if (holds) be.dir = 0;
    const sniffs = w.sniffs ?? 0;
    if (sniffs !== be.sniffs && sniffs) play("walkSniff", face.in, { level: 1.1 * vary(0.15), rate: vary(0.06) });
    be.sniffs = sniffs;

    // Wool when he turns or bends.
    be.turned += Math.abs(Math.atan2(Math.sin(h - be.heading), Math.cos(h - be.heading)));
    be.heading = h;
    if (be.turned > 0.55 || (act !== be.act && (act === "peer" || act === "reach" || be.act === "peer" || be.act === "reach"))) (be.turned = 0), play("coatTurn", coat.in, { level: 0.9, rate: vary(0.1), fadeIn: 0.05 });
    be.turned *= Math.exp(-dt / 3);
    be.act = act;

    // The lantern swings from its bail and squeaks at each end of the swing.
    be.swing *= Math.exp(-dt / (holds ? 0.06 : 1.5));
    be.phase += dt / 0.68;
    if (be.phase > 1) {
      be.phase %= 1;
      be.side ^= 1;
      if (be.swing > 0.22 && Math.random() < 0.3) play("bail", light.in, { from: be.side ? 6 : 0, until: be.side ? 11 : 6, level: 0.22 * be.swing * vary(0.2), rate: vary(0.03) });
    }
  }

  // Signs of his mind that need a sound of their own. He goes quiet for "hark",
  // his nose is counted by the body, and "pat" is in sound.js.
  const voice = {
    growl(e) { be.voice?.stop(0.1); be.voice = null; play("growl", face.in, { level: 0.8 + 0.5 * (e.loud ?? 0.6), rate: vary(0.05) }); },
    groan(e) { be.voice?.stop(0.1); be.voice = null; play("groan", face.in, { level: 0.8 + 0.4 * (e.loud ?? 0.5), rate: vary(0.05) }); },
    seize(e) { const to = ground(e.x, e.z, Math.max(0.02, e.y ?? 0)); play("walkBoard", to, { level: 1.2, rate: 1.15 * vary(0.05) }); play("coat", coat.in, { level: 1, rate: 1 }); },
  };
  const answer = {
    turn(to, e) { play("doorTurn", to, { level: 0.5 + 0.6 * (e.loud ?? 0.5), rate: vary(0.05) * (e.name === "trapdoor" ? 0.8 : 1), long: e.seconds, fadeIn: 0.03 }); },
    shut(to, e) { play("doorShut", to, { level: 0.5 + 0.7 * (e.loud ?? 0.5), rate: vary(0.05) }); },
    latch(to, e) { play("latch", to, { level: 0.6 + 0.6 * (e.loud ?? 0.5), rate: vary(0.05) }); },
    touch(to) { play("doorTouch", to, { level: 0.9, rate: vary(0.08) }); },
  };

  let clock = 0, first = true;
  return {
    here, there, inKitchen: 1, inWay: 0,
    // For places the desk already has: where to put them and how dull they are.
    path: (at) => one(ear, at, open),
    // Call after the listener is set. e: camera.matrixWorld.elements.
    frame(dt, e, game) {
      const time = first ? 0 : 0.08;
      first = false;
      clock += dt;
      [ear.x, ear.y, ear.z] = [e[12], e[13], e[14]];
      open = game.doors ?? { kitchen: 0.7 }; // it stands 65 degrees open
      const zone = where(ear), mine = kind(zone);
      this.inKitchen = zone === "kitchen" ? 1 : 0;
      this.inWay = mine === "way" ? 1 : 0;
      walker(dt, game.walker);
      for (const d of game.events ?? []) if (d.type === "door" && answer[d.move]) {
        door.move({ ...(DOOR[d.name] ?? DOOR.kitchen), ...(d.x === undefined ? {} : { x: d.x, y: d.y ?? 0.9, z: d.z }) });
        door.hear(0);
        answer[d.move](door.in, d);
      }
      if (game.walker) for (const s of game.events ?? []) voice[s.type]?.(s);
      for (const p of places) p.hear(time, dt);

      const his = game.walker ? kind(where({ x: game.walker.x, y: 1, z: game.walker.z })) : "hall";
      for (const [name, bus] of Object.entries(buses)) {
        ease(bus.there.gain, name === his ? 1 : 0, time && 0.05);
        ease(bus.here.gain, name === mine ? 1 : 0, time && 0.05);
        let g = 1, hz = OPEN, side = 0;
        if (name !== mine && bus.middle) {
          const { air: a, wall } = travel(ear, name === his && game.walker ? { x: game.walker.x, y: 0.5, z: game.walker.z } : bus.middle, open), long = a.long || 1;
          g = Math.max(a.gain * 0.8, wall.gain * 0.4);
          hz = a.gain > wall.gain * 0.5 ? a.hz : wall.hz;
          side = (0.75 * (e[0] * (a.at.x - ear.x) + e[1] * (a.at.y - ear.y) + e[2] * (a.at.z - ear.z))) / long;
        }
        ease(bus.out.gain, g, time);
        ease(bus.dull.frequency, hz, time);
        ease(bus.pan.pan, clamp(side, -1, 1), time);
      }

      const quiet = 1 - 0.6 * be.hush;
      ease(draught, 0.55 * quiet * (0.8 + 0.2 * Math.sin(clock * 0.31)), 0.12);
      ease(whistle, (zone === "bedroom" ? 0.45 : 0.12) * quiet * (0.75 + 0.25 * Math.sin(clock * 0.47)), 0.12);
      ease(air.hall, quiet * (zone === "hall" ? 0.11 : zone === "bedroom" ? 0.05 : 0), 0.12);
      ease(air.pantry, quiet * (zone === "pantry" ? 0.06 : 0), 0.12);
      ease(air.way, (1 - 0.35 * be.hush) * (mine === "way" ? 0.2 : 0), 0.12);
    },
  };
}
