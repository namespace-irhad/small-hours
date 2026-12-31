// One mix, including the original slider and compressor. Recut the game's
// own foley at hand scale. Only the resonances and the swell are synthesized.
import { MEMORY_SECONDS } from "../wire.js";
import { STATIONS } from "../den.js";
import { chiming } from "../ferry.js";

const swatches = {
  drawer: [["creakWood", 0.18, 1.21], ["shift", 0.37, 0.9, 0.037]],
  hatch: [["latch", 0.18, 1.47], ["lampGrip", 0.09, 1.12, 0.073]],
  line: [["lampGrip", 0.13, 1.68]],
  chart: [["sleeve", 0.32, 1.27]],
  plan: [["rustle", 0.24, 1.07], ["sleeve", 0.17, 0.96, 0.05]],
  bed: [["grabCloth", 0.32, 0.95]],
  winder: [["sleeve", .12, 1.05], ["rattle", .054, 1.71, .077]],
  lining: [["rummage", 0.25, 1.2]],
  shut: [["step_cloth", 0.18, 1.26], ["knockWood", 0.14, 1.21, 0.044]],
  fold: [["stow", 0.23, 1.06]],
  inspect: [["rustle", 0.11, 1.51]],
  turn: [["sleeve", 0.16, 1.39]],
  page: [["shift", 0.14, 1.41]],
  move: [["stow", 0.24, 1.23]],
  pin: [["crust", 0.25, 2.21]],
  stow: [["rummage", 0.25, 1.18], ["knockWood", 0.12, 1.3, 0.22]],
  unpack: [["rustle", 0.28, 1.12], ["stow", 0.19, 1.25, 0.2]],
  sell: [["grabWood", 0.21, 1.11], ["ringWood", 0.26, 1.77, 0.09], ["clink", 0.2, 1.3, 0.19]],
  buy: [["latch", 0.23, 1.3], ["rattle", 0.18, 1.14, 0.11], ["stow", 0.27, 0.9, 0.28]],
  equip: [["lampSet", 0.14, 1.49], ["sleeve", 0.19, 1.08, 0.051]],
  refused: [["grabWood", 0.21, 0.83]],
  choose: [["crust", 0.26, 1.86], ["knockWood", 0.17, 1.52, 0.05]],
  depart: [["grabCloth", 0.24, 0.77], ["sleeve", 0.38, 0.91, 0.07]],
  safe: [["stow", 0.41, 0.93], ["shift", 0.22, 0.92, 0.36]],
  caught: [["creakWood", 0.17, 0.69], ["step_cloth", 0.19, 0.92, 0.34]],
  seat: [["lampSet", 0.17, 1.51], ["ringWood", 0.23, 1.42, 0.07]],
  lift: [["latch", 0.17, 1.11], ["creakWood", 0.12, 1.31, 0.04]],
  ferry: [["rattle", .14, 1.45], ["crust", .22, 1.26, .12]],
  wind: [["sleeve", .16, 1.21], ["crust", .16, 1.24, .12]],
};

function instruments({ ctx, ears, play }) {
  let foam, surf;
  const played = new Map();
  function brass(hz, amount, dt, length, output) {
    const t = ctx.currentTime + dt;
    // Two inharmonic partials of a tiny, slightly dented bell.
    for (const ratio of [1, 2.59]) {
      const oscillator = ctx.createOscillator(), level = ctx.createGain();
      oscillator.frequency.value = hz * ratio;
      level.gain.setValueAtTime(0, t);
      level.gain.linearRampToValueAtTime(amount / (ratio * ratio), t + 0.005);
      level.gain.exponentialRampToValueAtTime(0.00001, t + length / Math.sqrt(ratio));
      oscillator.connect(level).connect(output);
      oscillator.onended = () => level.disconnect();
      oscillator.start(t);
      oscillator.stop(t + length + 0.02);
    }
  }

  function sound(name, output = ears) {
    if (ctx.currentTime - (played.get(name) ?? -1) < 0.055) return;
    played.set(name, ctx.currentTime);
    for (const [kind, level, rate, late] of swatches[name] ?? []) {
      play(kind, output, { level, rate: rate * (0.96 + 0.08 * Math.random()), late });
    }
    if (name === "sell") {
      brass(1295, 0.023, 0.107, 0.47, output);
      brass(1614, 0.02, 0.196, 0.43, output);
    } else if (name === "wind" || name === "unwind") {
      const start = name === "wind" ? 660 : 988;
      brass(start, .016, .009, .63, output);
      brass(name === "wind" ? 988 : 660, .012, .09, .58, output);
    } else if (name === "seat") {
      brass(864, .016, .094, 1.18, output);
      brass(1296, .013, .82, .7, output);
    } else if (name === "join" || name === "leave") {
      brass(830, 0.017, 0, 0.77, output);
      brass(name === "join" ? 1246 : 622, 0.013, 0.18, 0.93, output);
    }
  }

  function surfAt(seconds) {
    if (!seconds) {
      if (surf) {
        surf.level.gain.setTargetAtTime(0, ctx.currentTime, 0.048);
        surf.source.stop(ctx.currentTime + 0.25);
        surf = null;
      }
      return;
    }
    if (!surf) {
      if (!foam) {
        foam = ctx.createBuffer(2, Math.floor(2.97 * ctx.sampleRate), ctx.sampleRate);
        for (let i = 0; i < 2; i++) {
          const channel = foam.getChannelData(i);
          for (let j = 0; j < channel.length; j++) channel[j] = (Math.random() + Math.random()) - 1;
        }
      }
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
      source.buffer = foam;
      source.loop = true;
      filter.type = "lowpass";
      filter.Q.value = 0.27;
      level.gain.value = 0;
      source.connect(filter).connect(level).connect(ears);
      source.onended = () => level.disconnect();
      source.start();
      // This also bounds the sound if the tab stops delivering frames.
      source.stop(ctx.currentTime + seconds + 0.57);
      surf = { source, level, filter };
      if (seconds > MEMORY_SECONDS - 0.6) {
        sound("lift");
        brass(414.8, 0.014, 0.16, 2.86, ears);
        brass(621.8, 0.009, 0.55, 3.46, ears);
      }
    }
    const t = MEMORY_SECONDS - seconds, breaker = 0.5 - 0.5 * Math.cos(t * 1.94);
    const swelling = Math.min(1, t * 0.71, seconds * 0.73);
    surf.filter.frequency.setTargetAtTime(320 + 830 * breaker, ctx.currentTime, 0.11);
    surf.level.gain.setTargetAtTime((0.039 + 0.04 * breaker) * swelling, ctx.currentTime, 0.12);
  }

  function point() {
    const pan = ctx.createStereoPanner(), level = ctx.createGain();
    pan.connect(level).connect(ears);
    return (x, z, eye) => {
      const dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz);
      const across = dx * Math.cos(eye.yaw) - dz * Math.sin(eye.yaw);
      pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, across / (0.16 + d))), ctx.currentTime, 0.03);
      level.gain.setTargetAtTime(1 / (1 + d * 1.15), ctx.currentTime, 0.03);
      return pan;
    };
  }
  const remote = point(), wire = point(), signal = point(), box = point(), press = point();
  let through = -1, previous = -1, choir, together;
  function stopBox() {
    if (!choir) return;
    const old = choir;
    old.gain.setTargetAtTime(0, ctx.currentTime, .046);
    setTimeout(() => old.disconnect(), 400);
    choir = undefined;
    through = previous = -1;
    together = false;
  }
  function music(tune, eye) {
    if (!tune) return stopBox();
    const [x, , z] = STATIONS.ferry, horn = box(x, z, eye);
    const t = tune.elapsed;
    if (t < previous) stopBox();
    if (!choir) {
      choir = ctx.createGain();
      choir.connect(horn);
      if (t < .22) sound("ferry", choir);
    }
    if (!together && tune.together !== undefined) {
      together = true;
      if (t - tune.together < .22) sound("ferry", choir);
    }
    // Schedule a short way ahead on the audio clock. Never dump a whole
    // missed phrase on the player when a slow frame or reconnect catches up.
    const end = t + .19;
    chiming(tune, Math.max(through, t - .08), end, ({ when, hz, gain }) => {
      brass(hz, gain, Math.max(.002, when - t), 1.29, choir);
    });
    previous = t;
    through = end;
  }
  function ring(e, eye) {
    const out = signal(e.x, e.z, eye);
    const hz = e.from === "a" ? 988 : 1318;
    if (e.glass) {
      // Knuckle on a thin wall. A short low knock under a ringing overtone.
      play("clink", out, { level: .12, rate: 1.58 });
      brass(1632, .028, .005, .78, out);
      brass(1640, .018, .009, .87, out);
      return;
    }
    if (e.thread === "out") {
      brass(hz * 1.49, .034, .005, .54, out);
      brass(hz, .035, .156, .61, out);
      brass(hz * .75, .029, .314, .84, out);
      return;
    }
    brass(hz, .034, .007, .47, out);
    brass(hz * 1.49, .021, .066, .62, out);
  }
  let ownFoot, otherFoot, hooked, pins, seats, paid;
  function counter(model, p) {
    const { sales, receipts, coins } = model.profile;
    const slip = receipts.at(-1);
    if (paid === undefined) paid = sales;
    if (!slip || paid === sales || model.menu) return;
    paid = sales;
    const out = press(1.539, 3.919, p);
    play("rustle", out, { rate: 1.35, level: .17, late: .07 });
    for (let i = 0; i < Math.min(coins, slip.paid); ++i) {
      const late = .29 + .069 * i;
      play("clink", out, { level: .113 / Math.sqrt(i + 1), rate: 1.55 + .15 * Math.sin(3.7 * i), late });
    }
    play("sleeve", out, { rate: 1.29, level: .17, late: .51 });
  }
  function heel(p, last, out) {
    if (last === undefined || p.foot === last || p.speed < 0.04) return p.foot;
    const soft = Math.hypot((p.x - 0.79) / 0.5, (p.z - 3.995) / 0.316) < 1;
    play(soft ? "step_cloth" : "step_board", out, {
      level: 0.13 + 0.31 * p.speed, rate: (p.foot === 1 ? 1.065 : 0.964) + 0.04 * Math.random(),
    });
    return p.foot;
  }
  function frame(model, p, other) {
    const home = model.mode === "home";
    if (!home) {
      ownFoot = otherFoot = pins = seats = undefined;
      stopBox();
      surfAt(0);
      return;
    }
    ownFoot = heel(p, ownFoot, ears);
    counter(model, p);
    otherFoot = other ? heel(other, otherFoot, remote(other.x, other.z, p)) : undefined;
    const [x, , z] = STATIONS.line, line = wire(x, z, p);
    const here = !!model.line.other?.online;
    if (hooked !== here && (here || hooked !== undefined)) sound(here ? "join" : "leave", line);
    hooked = here;
    const choice = (model.votes.a ?? "") + "/" + (model.votes.b ?? "");
    if (pins !== undefined && choice !== pins) sound("choose");
    pins = choice;
    if (seats !== undefined && seats < model.home.seated.length) sound("seat");
    seats = model.home.seated.length;
    music(model.ferry, p);
    surfAt(model.projection);
  }
  return { sound, frame, ring, quiet() { stopBox(); surfAt(0); } };
}

export function smallSounds(sound) {
  let mix;
  function ready() {
    if (!mix && sound?.effects) mix = instruments(sound.effects);
    return mix;
  }
  return {
    cue: (name) => ready()?.sound(name),
    frame: (model, p, other) => ready()?.frame(model, p, other),
    ring: (e, eye) => ready()?.ring(e, eye),
    quiet: () => mix?.quiet(),
  };
}
