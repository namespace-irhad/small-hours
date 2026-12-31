// This seam is also used by Hearth. Keep the house frozen behind a trip. The
// old night, the giant patrols, its controls and the save named "thief" all
// belong to play.js. Neither this page nor a remote event can settle a sale.
import { createAdventure, destinations } from "./index.js";
import { clamp } from "./measure.js";
import { tucked } from "./sack.js";
import { handbills } from "./view/handbills.js";
import { makeView } from "./view/main.js";
import { soundscape } from "./sound.js";

const key = "thief-away-v1";
function memory() {
  try {
    const m = JSON.parse(localStorage.getItem(key));
    if (m?.v === 1 && Array.isArray(m.clues)) return m;
  } catch {}
  return { v: 1, nights: 0, food: 0, clues: [] };
}
const save = (value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const idle = { x: 0, z: 0, run: false, low: false, hold: false, take: false, toss: false, drop: false,
  look: false, use: 0, handX: 0, handY: 0, over: -1 };

const labels = { brass_key: "bent key", red_thread: "thread", mirror_shard: "glass", copper_wire: "wire",
  silver_spoon: "spoon", tide_ring: "tide ring", sun_crumb: "warm light" };

function words(g, open, bag) {
  if (g.mode !== "play" || g.player.act) return "";
  if (g.pinned) return "hold E";
  if (open) {
    if (g.player.purse.refused >= 0) return "no room";
    const it = g.items[bag.pick];
    if (!it || !it.bagged) return "";
    return (tucked(g) === it ? "E   untuck " : "E   set down ") + (labels[it.cargo] ?? it.cargo);
  }
  if (g.player.purse.refused >= 0) return "Tab";
  const target = g.intent;
  if (!target) return "";
  switch (target.action) {
    case "lift": return "E   sack";
    case "return": return g.player.bag.length ? "E   home" : "E   leave empty";
    case "wash": return g.open(target.name) ? "hold E   keep it flowing" : "E   wash the salt";
    case "lamp": return g.open(target.name) ? "hold E   keep it lit" : "E   set the lamp";
    case "shutter": return g.open(target.name) ? "hold E   keep it open" : "E   open the shutter";
    case "tie": return g.gear.has("spool") ? "E   tie the line" : "needs a spool";
    case "take": return "E";
    default: return "";
  }
}

export function connectAdventures({ state, ask, keys, say, coal }) {
  const { title, input } = state;
  let local = memory(), current = null, view = null, before = null;
  let active = false, open = false, dropAt = Infinity, callback = null, drive = null;
  const listeners = new Set(), pins = handbills(state, destinations, local);
  const audio = soundscape(state.sound);
  const notify = (event, fn = callback) => {
    for (const f of fn ? [fn, ...listeners] : listeners) {
      try { f(event); } catch (e) { console.error("Adventure listener", e); }
    }
  };
  const events = [];
  function drain() {
    while (events.length) {
      const event = events.shift();
      if (event.type === "outcome" && before.local) {
        local = current.state;
        save(local);
        pins.show(local);
      }
      notify(event);
    }
  }

  function enter(options = {}) {
    if (active || title.mode !== "play" || state.game.mode !== "play" ||
        !["cellar", "attic"].includes(options.id)) return null;
    active = true;
    drive = typeof options.drive === "function" ? options.drive : null;
    before = { yaw: input.yaw, pitch: input.pitch, stash: state.stash, duration: say.style.transitionDuration,
      local: !drive && options.state == null && options.progression == null };
    callback = options.onEvent;
    current = createAdventure({ ...options, state: before.local ? local : options.state, onEvent: (e) => events.push(e) });
    view = makeView(state, current);
    state.stash = view.bag;
    audio.enter(current);
    open = false;
    dropAt = Infinity;
    keys.clear();
    Object.assign(input, idle, { yaw: 0, pitch: current.level.pitch });
    say.style.transitionDuration = "0.17s";
    say.style.opacity = 0;
    pins.hide();
    drain();
    return current;
  }

  function leave() {
    if (!current) return;
    const run = current;
    if (!drive) run.leave();
    drain();
    if (run !== current) return;
    const outcome = run.outcome, fn = callback;
    view.dispose();
    run.dispose();
    audio.leave();
    state.stash = before.stash;
    keys.clear();
    Object.assign(input, idle);
    if (title.mode === "play" || title.stopped) {
      input.yaw = before.yaw;
      input.pitch = before.pitch;
    }
    say.style.opacity = 0;
    say.style.transitionDuration = before.duration;
    state.picture.forget();
    callback = before = view = current = drive = null;
    active = open = false;
    notify({ type: "return", id: run.id, destination: run.id, seed: run.seed, tick: run.game.tick,
      actorId: run.actorId, outcome }, fn);
  }

  function keydown(e) {
    if (!current) {
      if (e.code !== "KeyE" || input.look) return false;
      const door = pins.close();
      if (!door) return false;
      const seed = ask.has("seed") ? Number(ask.get("seed")) : (state.game.seed + 104729 * (local.nights + 1)) >>> 0;
      return !!enter({ id: door.id, seed });
    }
    audio.resume();
    if (title.stopped) return true;
    const g = current.game, p = g.player;
    if (e.code === "Tab") {
      open = !open && g.mode === "play" && g.body.hasSack && !p.climbing && !p.act && !g.pinned && view.bag.room();
      input.handX = input.handY = 0;
    }
    if (/^(Key[WASD]|Arrow|Shift|Space)/.test(e.code)) open = false;
    if (e.code === "KeyE") {
      input.take = true;
      const away = p.speed > 0.1 && (keys.has("ShiftLeft") || keys.has("ShiftRight"));
      dropAt = !open && !p.act && (away || !g.intent) ? g.tick + 30 : Infinity;
    }
    return true;
  }

  function live(dt) {
    if (!current) return false;
    if (title.mode !== "play" && !title.stopped) {
      leave(); // New night on the original slats
      return false;
    }
    const run = current, g = run.game;
    if (!title.stopped) {
      if (g.mode !== "play" || g.pinned || !g.body.hasSack ||
          (g.player.act && g.player.act.kind !== "out")) open = false;
      input.x = (keys.has("KeyD") || keys.has("ArrowRight")) - (keys.has("KeyA") || keys.has("ArrowLeft"));
      input.z = (keys.has("KeyS") || keys.has("ArrowDown")) - (keys.has("KeyW") || keys.has("ArrowUp"));
      input.low = keys.has("Space");
      input.run = keys.has("ShiftLeft") || keys.has("ShiftRight");
      input.hold = keys.has("KeyE");
      input.look = open;
      input.over = open ? view.bag.pick : -1;
      if (input.hold && g.tick >= dropAt) {
        input.drop = true;
        dropAt = Infinity;
      }
      const choice = state.auto ? state.auto(dt) : input;
      if (drive) {
        // Hearth can paint an authoritative body onto this exact scene. Do
        // not advance a second clock or invent a retreat receipt on exit.
        g.events.length = 0;
        drive({ run, dt, input: { ...choice }, paused: false });
        if (run !== current) return true;
      } else run.update(dt, choice);
      input.take = input.toss = input.drop = false;
      if (state.auto) {
        input.yaw = g.player.yaw;
        input.pitch = g.player.pitch;
      }
      view.look(dt, choice);
      audio.update(dt, g, false);
      drain();
      if (current === run && run.returned) leave();
    } else {
      if (drive) drive({ run, dt, input: { ...idle, yaw: input.yaw, pitch: input.pitch }, paused: true });
      if (current === run) audio.update(dt, g, true);
    }
    return true;
  }

  function draw(dt) {
    if (!current) return false;
    const g = current.game, purse = g.player.purse;
    const text = title.stopped ? "" : words(g, open, view.bag);
    if (text && say.textContent !== text) say.textContent = text;
    say.style.opacity = text ? 0.95 : 0;
    coal.update(dt, { filled: purse.filled, count: purse.fresh, open, refused: purse.refused >= 0,
      away: title.stopped || g.mode !== "play" });
    view.draw(dt);
    return true;
  }

  const bridge = {
    destinations, enter, leave, live, draw,
    get standalone() { return pins.enabled; },
    set standalone(v) { pins.enabled = !!v; if (!v) pins.hide(); },
    get id() { return current?.id ?? "house"; },
    get current() { return current; },
    get root() { return view?.root ?? null; },
    get game() { return current?.game ?? state.game; },
    get state() { return JSON.parse(JSON.stringify(local)); },
    onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    receive(event) { return current?.receive(event) ?? false; },
    key: keydown,
    pointing(e) {
      if (!current || !open || title.stopped) return false;
      input.handX = clamp(input.handX + e.movementX * 0.00022, -0.07, 0.07);
      input.handY = clamp(input.handY - e.movementY * 0.00026, -0.07, 0.07);
      return true;
    },
    press(e) {
      if (!current) return false;
      audio.resume();
      if (document.pointerLockElement !== state.renderer.domElement) return false;
      if (e.button === 0) {
        if (open) input.take = view.bag.pick >= 0;
        else input.toss = true;
      }
      return true;
    },
    hint() {
      const pin = pins.update();
      return pin ? "E   " + pin.title : "";
    },
    launch() {
      const id = ask.get("adventure");
      if (id !== "cellar" && id !== "attic") return;
      state.begin();
      enter({ id, seed: Number(ask.get("seed") ?? 137) });
    },
  };
  return bridge;
}
