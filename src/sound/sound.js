// What the thief hears. The recordings are cut by art/sound/make.mjs.
import monster from "../../assets/audio/monster.mp3";
import hand from "../../assets/audio/hand.mp3";
import creaks from "../../assets/audio/creaks.mp3";
import fire from "../../assets/audio/fire.mp3";
import room from "../../assets/audio/room.mp3";
import steps from "../../assets/audio/steps.mp3";
import thief from "../../assets/audio/thief.mp3";
import drag from "../../assets/audio/drag.mp3";
import bag from "../../assets/audio/bag.mp3";
import { FIRE, SEAT } from "../layout.js";
import { TAKES as OWN } from "./takes.js";
import { TAKES as MORE } from "./house-takes.js";
const TAKES = { ...OWN, ...MORE };
import { echo, hidden } from "./space.js";
import { buildHouse, HOUSE_FILES } from "./house.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v));
const vary = (spread) => 1 + (Math.random() * 2 - 1) * spread;
const OPEN = 19000;

// context is only given by the test, which renders without a sound card.
export async function loadSound({ context } = {}) {
  const decoder = context ?? new OfflineAudioContext(1, 1, 44100), buffers = {};
  await Promise.all(Object.entries({ monster, hand, creaks, fire, room, steps, thief, drag, bag, ...HOUSE_FILES }).map(async ([name, bytes]) => {
    buffers[name] = await decoder.decodeAudioData(bytes.slice().buffer);
  }));
  let desk, volume = 1;
  return {
    start() {
      desk ??= build(context ?? new AudioContext({ latencyHint: "interactive" }), buffers, volume, !context);
      if (!context) desk.ctx.resume();
    },
    frame(dt, camera, game) { desk?.frame(dt, camera, game); },
    setVolume(v) { volume = clamp(v); desk?.setVolume(volume); },
    // Optional room effects follow the same pause, volume, ears and limiter.
    get effects() { return desk?.effects; },
  };
}

function build(ctx, buffers, volume, live) {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const lowpass = (hz, to) => { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = hz; f.Q.value = 0.4; f.connect(to); return f; };
  const ease = (param, v, time) => param.setTargetAtTime(v, ctx.currentTime, time);

  // --- The way out: volume, limiter, and a last rounding below -3 dBFS.
  const round = ctx.createWaveShaper(), curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const v = i / 2048 - 1, a = Math.abs(v);
    curve[i] = a < 0.5 ? v : Math.sign(v) * (0.5 + 0.2 * Math.tanh((a - 0.5) / 0.2));
  }
  round.curve = curve;
  round.connect(ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  for (const [k, v] of Object.entries({ threshold: -5, knee: 3, ratio: 12, attack: 0.002, release: 0.18 })) limiter[k].value = v;
  // The browser lifts everything after its compressor. This takes it back.
  limiter.connect(gain(0.74, round));
  let inJar = false;
  const master = gain(volume, limiter),
    shut = lowpass(OPEN, master), // his fist round the thief
    ears = gain(1, shut), // deaf for a moment after a blow
    blow = gain(1, master), stone = ctx.createConvolver();
  stone.normalize = false;
  stone.buffer = echo(ctx);
  const stoneOut = gain(0.5);
  stone.connect(stoneOut);
  const house = buildHouse(ctx, buffers, { ears, stone, stoneOut });

  // --- Takes. Never one of the last two again.
  const used = {};
  let choked = false, deep = 1;
  function choose(kind) {
    const { takes, file } = TAKES[kind], old = (used[kind] ??= []);
    let i;
    do i = Math.floor(Math.random() * takes.length); while (old.includes(i) || (kind === "snoreIn" && i === 3 && choked));
    if (kind === "snoreIn" && i === 3) choked = true;
    old.push(i);
    if (old.length > Math.min(2, takes.length - 1)) old.shift();
    return { buffer: buffers[file], at: takes[i][0], long: takes[i][1] };
  }
  // The file has quiet around every take, so a short fade is enough. long cuts
  // it earlier.
  function play(kind, to, { level = 1, rate = 1, late = 0, skip = 0, fadeIn = 0.002, long, ended } = {}) {
    const take = choose(kind), s = ctx.createBufferSource(), g = gain(0, to), t = ctx.currentTime + late;
    s.buffer = take.buffer;
    s.playbackRate.value = rate;
    s.connect(g);
    const natural = (take.long - skip) / rate + 0.03, all = Math.max(0.1, Math.min(long ?? natural, natural));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + fadeIn);
    if (all < natural) {
      g.gain.setValueAtTime(level, t + Math.max(fadeIn, all - 0.25));
      g.gain.linearRampToValueAtTime(0, t + all);
    }
    s.start(t, take.at + skip);
    s.stop(t + all + 0.02);
    s.onended = () => { g.disconnect(); ended?.(); };
    return {
      stop(time = 0.05) {
        g.gain.cancelAndHoldAtTime?.(ctx.currentTime);
        g.gain.setTargetAtTime(0, ctx.currentTime, time / 3);
        s.stop(ctx.currentTime + time * 2);
      },
    };
  }
  function loop(kind, to) {
    const { file, takes: [[at, long]] } = TAKES[kind], s = ctx.createBufferSource(), g = gain(0, to);
    Object.assign(s, { buffer: buffers[file], loop: true, loopStart: at, loopEnd: at + long });
    s.connect(g);
    s.start(0, at + Math.random() * long);
    return { gain: g.gain, rate: s.playbackRate };
  }

  // --- Places. near: up to here it is at full strength, then it falls off. A
  // small ear takes one metre for a room, so everything falls off early.
  const ear = { x: 0, y: 0, z: 0 };
  function place(near, { big = false, wet = 0.3, fall = 1, to = ears, echoes = big ? stone : house.here } = {}) {
    const p = ctx.createPanner(), dull = lowpass(OPEN, p), send = gain(wet, echoes), at = { x: 0, y: 0, z: 0 };
    p.panningModel = big ? "HRTF" : "equalpower";
    p.distanceModel = "inverse";
    p.refDistance = near;
    p.rolloffFactor = fall;
    p.connect(to);
    dull.connect(send);
    return {
      in: dull, at,
      move(x, y, z) {
        Object.assign(at, { x, y, z });
        p.positionX.value = x;
        p.positionY.value = y;
        p.positionZ.value = z;
      },
      // back: 0 he speaks this way, 1 his back is turned. The echo falls off
      // less than the sound itself, so far away is mostly echo.
      hear(back = 0, time = 0.08) {
        const h = house.path(at), d = Math.hypot(ear.x - h.at.x, ear.y - h.at.y, ear.z - h.at.z);
        p.positionX.value = h.at.x;
        p.positionY.value = h.at.y;
        p.positionZ.value = h.at.z;
        const hz = OPEN * (1 - back * 0.75) * h.hz / OPEN, echoed = wet / Math.sqrt(1 + Math.max(0, d - near) / near);
        if (time) ease(dull.frequency, hz, time), ease(send.gain, echoed, time);
        else (dull.frequency.value = hz), (send.gain.value = echoed);
      },
      free() { for (const node of [p, dull, send]) node.disconnect(); },
    };
  }
  // A place for short sounds, gone when they have ended.
  function once(e, near, options, sounds) {
    const spot = place(near, options);
    spot.move(e.x, e.y, e.z);
    spot.hear(0, 0);
    let left = sounds.length;
    for (const [kind, o] of sounds) play(kind, spot.in, { ...o, ended: () => --left || spot.free() });
  }

  const mouth = place(0.75, { big: true, wet: 0.34, fall: 0.85 }),
    snore = gain(0, (() => { const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 170; f.Q.value = 0.5; f.connect(mouth.in); return f; })()), nose = gain(0, mouth.in),
    body = place(0.7, { big: true }),
    hearth = place(0.6, { big: true, wet: 0.16, fall: 0.8 }),
    towed = place(0.3, { wet: 0.2 }),
    self = gain(1, ears), close = gain(0.2, house.here); self.connect(close); // his own breath, heart and shirt, inside his head
  body.move(SEAT.x, SEAT.y + 0.12, SEAT.z);
  hearth.move(FIRE.x, FIRE.y, FIRE.z);
  const bed = loop("bed", hearth.in), wind = loop("wind", ears), tone = loop("tone", ears),
    scrape = { stone: loop("dragStone", towed.in), wood: loop("dragWood", towed.in) };
  ease(tone.gain, 0.07, 1);

  let breath, was = 0, hissing, ground = "stone", clock = 0, load = { weight: 0, speed: 0 };
  const own = { phase: 0, out: false, held: 0, spent: false, beat: 0 };

  // --- What happened in this picture.
  const SOFT = ["cloth", "fur", "straw"], small = { wet: 0.22 };
  const footing = (surface) => (TAKES["step_" + surface] ? "step_" + surface : "step_stone");
  // Something to eat hits something.
  function food(e, loud) {
    const w = e.weight ?? 0.3, soft = SOFT.includes(e.surface), sounds = [];
    if (w < 0.15) {
      if (!soft) sounds.push(["crust", { level: 0.9 * loud, rate: vary(0.12) }]);
      sounds.push(["crumb", { level: 0.8 * loud, rate: vary(0.2), late: 0.03 + Math.random() * 0.05 }]);
    } else {
      if (!soft) sounds.push([e.surface === "stone" ? "knockStone" : "knockWood", { level: loud * (0.35 + 0.5 * w), rate: vary(0.06) * (1.25 - 0.4 * w) }]);
      sounds.push(["meat", { level: loud * (0.12 + (e.fall ? 0.8 : 0.35) * w), rate: vary(0.06) * (1.35 - 0.45 * w) }]);
    }
    if (TAKES["step_" + e.surface] && (soft || e.surface === "bones")) sounds.push(["step_" + e.surface, { level: 0.6 + loud, rate: 0.85 * vary(0.06) }]);
    once(e, 0.35, small, sounds);
  }
  // The bag on his back swings after some of his steps.
  function swing(chance, more = 1) {
    if (load.weight > 0.03 && Math.random() < chance) play("shift", self, { level: more * (0.2 + 0.6 * load.weight) * (0.55 + 0.75 * clamp(load.speed / 0.6)), rate: vary(0.1) * (1.12 - 0.22 * load.weight), late: 0.04 + Math.random() * 0.06 });
  }
  const TAKE = { cheese: "takeMoist", loaf: "takeLoaf", ham: "takeMoist" };
  const answer = {
    step(e) {
      ground = e.surface ?? ground;
      const loud = clamp(e.loud ?? 0.1), sounds = [[footing(ground), { level: (0.3 + 0.85 * loud) * vary(0.15), rate: vary(0.07) * (1 - 0.1 * (e.weight ?? 0)) }]];
      if (ground === "board" && Math.random() < 0.03 + 0.15 * (e.weight ?? 0)) sounds.push(["creakWood", { level: 0.4, rate: vary(0.1), late: 0.04 }]);
      once(e, 0.3, small, sounds);
      if (Math.random() < 0.45) play("rustle", self, { level: 0.3 + 0.6 * loud, rate: vary(0.1), late: Math.random() * 0.08 });
      swing(0.5);
    },
    climb(e) { once(e, 0.3, small, [["climb", { level: 0.7 + 0.6 * (e.loud ?? 0.05), rate: vary(0.08) }]]); },
    land(e) {
      const loud = e.loud ?? 0.3;
      ground = e.surface ?? ground;
      once(e, 0.3, small, [
        [footing(ground), { level: 0.45 + loud, rate: 0.86 * vary(0.05) }],
        [footing(ground), { level: 0.3 + 0.7 * loud, rate: 0.95 * vary(0.05), late: 0.035 }],
        ["meat", { level: 0.22 * loud * (0.6 + (e.weight ?? 0)), rate: 1.3 }],
      ]);
      play("rustle", self, { level: 0.9 });
      swing(1, 1.4);
    },
    take(e) { once(e, 0.3, small, [[TAKE[e.name] ?? (e.name?.startsWith("crust") ? "takeDry" : "takeMoist"), { level: 1, rate: vary(0.06) * (1.1 - 0.25 * (e.weight ?? 0)) }]]); },
    drop(e) { once(e, 0.3, small, [["takeMoist", { level: 0.45, rate: 1.1 * vary(0.06) }]]); },
    stow(e) {
      const w = clamp(e.weight ?? 0.3);
      play("stow", self, { level: 0.65 + 0.7 * w, rate: vary(0.05) * (1.15 - 0.35 * w) });
      if (w > 0.25) play("shift", self, { level: 0.9 * w, rate: 0.85 * vary(0.05), late: 0.4 });
    },
    // A full sack against his leg.
    // The watch, through cloth.
    tick(e) { play("crust", self, { level: 0.14, rate: 2.9 + 0.2 * Math.random() }); },
    rub(e) { play("stow", self, { level: 0.16 + 0.3 * clamp(e.weight), rate: 0.72 * vary(0.08) }); if (e.weight > 0.8) play("creakWood", self, { level: 0.05, rate: 1.7 * vary(0.1) }); },
    rummage() { play("rummage", self, { level: 0.9, rate: vary(0.07) }); },
    throw() {
      play("sleeve", self, { level: 1.1, rate: vary(0.08) });
      play("breathOut", self, { level: 1.5, rate: 1.45 * vary(0.05), late: 0.03, long: 0.32 });
      own.phase = 0.6;
      own.out = true;
      own.held = 0;
    },
    grab(e) { once(e, 0.3, small, [[SOFT.includes(e.surface) ? "grabCloth" : "grabWood", { level: 1, rate: vary(0.08) }]]); },
    knock(e) { food(e, 0.35 + 0.8 * (e.loud ?? 0.3)); },
    bounce(e) { food({ ...e, weight: 0.06 }, 0.45 + 0.8 * (e.loud ?? 0.3)); },
    hiss() {
      hissing?.stop();
      // The take is loudest at its end, where the crack comes.
      hissing = play("hiss", hearth.in, { level: 2.4, skip: 0.32, rate: vary(0.03), fadeIn: 0.06 });
    },
    crack(e) {
      hissing?.stop(0.03);
      hissing = undefined;
      play("crack", hearth.in, { level: 1.4 + 2.2 * (e.loud ?? 0.8), rate: vary(0.12) });
      // Sparks, and the wood settles.
      for (let n = 2 + Math.floor(Math.random() * 3); n > 0; n--) play("crack", hearth.in, { level: 0.1 + Math.random() * 0.2, rate: 1.3 + Math.random() * 0.6, late: 0.08 + Math.random() * 0.5 });
    },
    snort(e) { play("snort", mouth.in, { level: 1.5 + 0.7 * (e.loud ?? 0.6), rate: vary(0.05) }); },
    wake() { play("bulk", body.in, { level: 1.4 }); },
    grunt(e) { once(e, 0.75, { big: true, wet: 0.34 }, [["grunt", { level: 0.65 + 0.5 * (e.loud ?? 0.9), rate: vary(0.05) }]]); },
    // The thief lets his breath go. Quick, or as a gasp that he could not keep in.
    gasp(e) {
      if (e.loud > 0.1) play("gasp", self, { level: 1.1, rate: vary(0.05) });
      else play("breathOut", self, { level: 0.5 + 6 * e.loud, rate: 0.9 * vary(0.05) });
    },
    sack(e) { once(e, 0.3, small, [["stow", { level: 0.7 + 0.8 * e.weight, rate: 0.8 * vary(0.06) }], ["meat", { level: 0.25 + 0.6 * e.weight, rate: 1.2 * vary(0.06) }], ["step_cloth", { level: 0.8 }]]); },
    // Only for the grey room, until the walker has steps of his own.
    tread(e) { once(e, 0.6, { big: true, wet: 0.35 }, [["pat", { level: 1.3, rate: 0.62 * vary(0.06) }], ["step_board", { level: 0.8, rate: 0.5 * vary(0.05), late: 0.02 }]]); },
    sniff() { play("sniff", mouth.in, { level: 0.9, rate: vary(0.05) }); },
    creak(e) {
      play("seat", body.in, { level: 0.55 + 0.6 * (e.loud ?? 0.5), rate: vary(0.08) });
      play("bulk", body.in, { level: 0.7, rate: vary(0.1) });
    },
    slap(e) {
      once(e, 0.5, { big: true, wet: 0.4, fall: 0.6, to: blow }, [[e.surface === "stone" ? "slapStone" : "slapWood", { level: 2.3, rate: vary(0.05) }]]);
      // Everything else goes quiet behind it, then the room comes back.
      ears.gain.cancelScheduledValues(ctx.currentTime);
      ears.gain.setTargetAtTime(0.3, ctx.currentTime + 0.05, 0.03);
      ears.gain.setTargetAtTime(1, ctx.currentTime + 0.5, 0.5);
    },
    pat(e) { once(e, 0.45, { big: true }, [["pat", { level: 1.2, rate: vary(0.1) }]]); },
    caught() {
      play("fist", shut, { level: 1.1, late: 0.1 });
      play("gasp", shut, { level: 0.9, late: 0.3 });
    },
    home() {
      play("rustle", self, { level: 1.2, late: 0.2 });
      for (let i = 0, late = 1; i < 3; i++, late += 1.9 + Math.random() * 0.6) play("eat", self, { level: 0.8 - i * 0.1, rate: vary(0.04), late, long: 1.8 });
    },
    // The lid of the pie: a touch, or set down hard.
    // The jar goes over the edge of the table and breaks on the stones.
    shatter(e) {
      // It knocks on the edge, falls, bursts, and the pieces run over the floor.
      const late = 0.5, all = [["clinkHard", { level: 1.2, rate: 0.75 }], ["break", { level: 2, rate: 1.05, late }], ["break", { level: 1.2, rate: 1.7, late: late + 0.02 }], ["clinkHard", { level: 1.4, rate: 1.5, late }], ["rattleHard", { level: 0.8, rate: 1.7, late: late + 0.05 }]];
      for (let i = 0; i < 9; i++) all.push([i % 3 ? "clink" : "ringStone", { level: 0.55 * Math.exp(-i / 4), rate: 1.5 + 0.9 * Math.random(), late: late + 0.08 + 0.75 * (i / 9) ** 1.5 + 0.05 * Math.random() }]);
      once(e, 0.35, small, all);
    },
    clink(e) {
      // He sits inside of it: the rim comes down beside his ear, louder and lower each time it has leant further.
      if (inJar) { const v = clamp((e.weight ?? 0) / 2, 0, 1); play(v > 0.45 ? "clinkHard" : "clink", master, { level: 0.18 + 1.1 * v, rate: 1.12 - 0.3 * v }); if (v > 0.3) play("step_board", master, { level: 0.9 * v, rate: 0.8 }); return; } const loud = e.loud ?? 0.1; once(e, 0.35, small, [[loud > 0.15 ? "clinkHard" : "clink", { level: 0.35 + 3 * loud, rate: vary(0.05) }]]); },
    // The spoon.
    ring(e) { once(e, 0.35, small, [[!e.surface || e.surface === "stone" ? "ringStone" : "ringWood", { level: 0.3 + 1.5 * (e.loud ?? 0.1), rate: vary(0.05) }]]); },
    // Nuts in their bowl.
    rattle(e) { const loud = e.loud ?? 0.07; once(e, 0.35, small, [[loud > 0.15 ? "rattleHard" : "rattle", { level: 0.3 + 2.5 * Math.min(loud, 0.45), rate: vary(0.08) }]]); },
    // The egg.
    break(e) { once(e, 0.35, small, [["break", { level: 1.3, rate: vary(0.05) }]]); },
    // The apple. On stone it is harder than on wood.
    roll(e) { once(e, 0.4, small, [["roll", { level: 0.15 + 4 * (e.loud ?? 0.05), rate: vary(0.06) * (e.surface === "stone" ? 1.18 : 1) }]]); },
    // Fat from the ham, a crumb from the loaf.
    drip(e) { once(e, 0.3, small, [["drip", { level: 0.25, rate: 0.7 * vary(0.15) }]]); },
  };

  // --- His breath. The body moves with the phase, and so does the sound.
  function sleeper({ breath: p = 0, breathTime: all = 5.4, snore: s = 1 }) {
    if (p < was - 0.02 && p < 0.4) inhale(p, all);
    else if (was < 0.5 && p >= 0.5 && p < 0.85) exhale(p, all);
    was = p;
    // Below a third he is awake and only breathes. At nothing he listens, and
    // the sound breaks off at once instead of dying away.
    const loud = smooth(0.32, 0.9, s) * (0.55 + 0.45 * s), air = smooth(0.03, 0.22, s) * (1 - 0.6 * smooth(0.35, 0.8, s));
    ease(snore.gain, 1.45 * deep * loud, s < 0.1 ? 0.035 : 0.12);
    ease(nose.gain, 1.05 * air, s < 0.1 ? 0.05 : 0.15);
    // He looks at the fire. Behind his back the edge is gone from it.
    const dz = ear.z - mouth.at.z;
    mouth.hear(0.5 + (0.5 * dz) / (Math.hypot(ear.x - mouth.at.x, dz) || 1));
  }
  function breathe(kinds, seconds, gone, lowest, highest) {
    breath?.forEach((b) => b.stop(0.12));
    breath = kinds.map(([kind, to, level]) => {
      // Fitted to the time he takes, but never so far that he changes size.
      const { takes } = TAKES[kind], long = takes.reduce((sum, t) => sum + t[1], 0) / takes.length,
        rate = clamp(long / seconds, lowest, highest) * vary(0.02);
      return play(kind, to, { level: level * vary(0.1), rate, skip: Math.min(gone * rate, 0.5), long: seconds * 1.1 - gone, fadeIn: gone > 0.05 ? 0.05 : 0.01 });
    });
  }
  const inhale = (p, all) => ((deep = Math.random() < 0.3 ? 0.25 + 0.2 * Math.random() : 0.65 + 0.45 * Math.random()), breathe([["snoreIn", snore, 1], ["noseIn", nose, 1]], (0.29 + 0.12 * deep) * all, p * all, 0.85, 1.35));
  const exhale = (p, all) => breathe([["snoreOut", snore, 0.55], ["noseOut", nose, 0.85]], 0.37 * all, (p - 0.5) * all, 0.75, 1.25);

  // --- The thief himself.
  function inside(dt, { player, body: b, pulse }) {
    const fear = clamp(player.fear ?? 0), speed = player.speed ?? 0, c = player.carrying;
    const quick = Math.max(b.effort, 0.7 * fear), o = { level: (0.05 + 1.3 * quick + (b.spent ? 0.5 : 0)) * vary(0.12 + 0.4 * (1 - quick)) * (own.calm ? 0 : 1), rate: (1 + 0.3 * quick) * vary(0.14) };
    if (b.holding) own.phase = 0.9;
    else {
      if (b.phase < own.phase - 0.5) play("breathIn", self, { ...o, level: 0.75 * o.level });
      else if (own.phase < 0.45 && b.phase >= 0.45) play("breathOut", self, o);
      if (b.phase < own.phase - 0.5) own.calm = quick < 0.1 && !b.spent && Math.random() < 0.8; // most of these he does not hear himself
      own.phase = b.phase;
    }
    // With his breath held there is nothing left to hear but the heart.
    own.hush = (own.hush ?? 0) + ((b.holding ? 1 : 0) - (own.hush ?? 0)) * Math.min(1, dt * 4);
    if (pulse?.beat) {
      const beat = smooth(0.04, 1, pulse.level);
      if (beat > 0.02) play("heart", self, { level: (0.7 + 0.5 * own.hush) * beat, rate: vary(0.02) });
    }
    // What he drags behind him.
    const pull = c?.dragging ? clamp(speed / 0.12) * (0.35 + 0.65 * (c.weight ?? 1)) : 0, wood = ground === "wood" || ground === "board",
      dull = SOFT.includes(ground) ? 0.35 : 1, rate = 0.85 + 0.2 * clamp(speed / 0.19);
    ease(scrape.stone.gain, wood ? 0 : 1.1 * pull * dull, 0.06);
    ease(scrape.wood.gain, wood ? 1.1 * pull : 0, 0.06);
    ease(scrape.stone.rate, rate, 0.1);
    ease(scrape.wood.rate, rate, 0.1);
    const at = c?.x === undefined ? player : c;
    if (at.x !== undefined) towed.move(at.x, at.y, at.z);
  }

  function listen(e) {
    const l = ctx.listener;
    [ear.x, ear.y, ear.z] = [e[12], e[13], e[14]];
    if (!l.positionX) return void (l.setPosition(ear.x, ear.y, ear.z), l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]));
    (l.positionX.value = ear.x), (l.positionY.value = ear.y), (l.positionZ.value = ear.z);
    (l.forwardX.value = -e[8]), (l.forwardY.value = -e[9]), (l.forwardZ.value = -e[10]);
    (l.upX.value = e[4]), (l.upY.value = e[5]), (l.upZ.value = e[6]);
  }

  if (live) document.addEventListener("visibilitychange", () => (document.hidden ? ctx.suspend() : ctx.resume()));

  return {
    ctx,
    effects: { ctx, ears, play },
    setVolume(v) { ease(master.gain, v, 0.03); },
    frame(dt, camera, game) {
      dt = Math.min(dt, 0.1);
      clock += dt;
      load.weight = clamp(game.player?.load ?? 0, 0, 1.3);
      load.speed = game.player?.speed ?? 0;
      listen(camera.matrixWorld.elements);
      const m = game.monster;
      if (m?.mouth) mouth.move(m.mouth.x, m.mouth.y, m.mouth.z);
      house.frame(dt, camera.matrixWorld.elements, game);
      ease(tone.gain, 0.07 * house.inKitchen, 0.12);
      ease(close.gain, house.inWay ? 1.3 : 0.2, 0.1); // inside a wall his own breath comes back off the boards
      body.hear();
      hearth.hear();
      for (const e of game.events ?? []) answer[e.type]?.(e);
      if (m) sleeper(m);
      if (game.player) inside(dt, game);
      ease(bed.gain, 0.3 * clamp(game.fire ?? 1, 0.2, 1.6), 0.15);
      // The wind comes and goes and never gets as loud as his breath.
      ease(wind.gain, house.inKitchen * (0.07 + 0.03 * Math.sin(clock * 0.21) + 0.02 * Math.sin(clock * 0.083 + 2)), 0.5);
      const caught = game.mode === "caught";
      const under = (inJar = game.mode === "jar");
      ease(shut.frequency, caught ? 420 : under ? 560 : OPEN, caught || under ? 0.12 : 0.05);
    },
  };
}
