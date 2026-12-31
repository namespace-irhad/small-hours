// The rules are written in Blood (rules/*.blood) and run as WebAssembly. This
// file shows the page their memory as plain objects: reading game.player.x reads
// the number that the rules wrote. The lists here follow rules/state.blood.
import { FOOD, HEAD } from "./layout.js";
import wasm from "./rules.wasm.js";

// Taking something, as shares of the whole movement: the fingers are at the
// food, they hold it, it is over the mouth of the bag, it is inside.
export const LOOT = { touch: 0.3, grip: 0.42, over: 0.68, inside: 0.86 };
export const lootTime = (w) => 1.35 + 1.9 * w;
// Throwing: into the bag and out with it, back, and away.
export const THROW = { out: 0.45, away: 0.8, time: 0.95 };

// A type is a kind of number, a list of names (an enum), a record, or n of one.
const f64 = "f64", u32 = "u32", i32 = "i32", bool = "bool";
const bytes = (t) => (t.size ?? (t === f64 ? 8 : t === bool ? 1 : 4)), step = (t) => t.align ?? bytes(t);
const up = (n, by) => Math.ceil(n / by) * by;
const many = (of, n) => ({ of, n, size: bytes(of) * n, align: step(of) });
function record(fields) {
  let at = 0, align = 1;
  const places = {};
  for (const [name, type] of Object.entries(fields)) {
    at = up(at, step(type));
    places[name] = { at, type };
    at += bytes(type);
    align = Math.max(align, step(type));
  }
  return { places, size: up(at, align), align };
}
const all = (type, names) => Object.fromEntries(names.split(" ").map((n) => [n, type]));

const Vec3 = record(all(f64, "x y z"));
const Surface = [undefined, "stone", "wood", "board", "cloth", "fur", "straw", "bones"];
const Event = record({ at: Vec3, loud: f64, about: record({ weight: f64, surface: Surface, food: i32, run: bool, fall: bool }), kind: ["wake", "creak", "snort", "grunt", "slap", "pat", "knock", "bounce", "rummage", "take", "stow", "throw", "drip", "land", "grab", "climb", "step", "hiss", "crack", "caught", "home", "gasp", "sack", "tread", "hark", "snuffle", "growl", "groan", "seize", "clink", "rattle", "ring", "break", "roll", "rub", "tick", "shatter"] });
const Arm = record({ ...all(Vec3, "from goal lock next sweep"), t: f64, side: u32, pats: u32, phase: [null, "raise", "hover", "strike", "hold", "pat", "grope", "return"], ...all(bool, "under going") });
const Monster = record({
  ...all(f64, "since arousal wary notice breath snore wake eyes tension lean"), look: Vec3, lookAmount: f64,
  hands: many(record({ at: Vec3, open: f64, out: f64 }), 2), ...all(Vec3, "heard waiting gaze taken"), ...all(f64, "lookIn listen patience restless"),
  arm: Arm, scan: i32, state: ["sleep", "stir", "search", "reach", "settle"], takenBy: ["left", "right"], ...all(bool, "hasHeard hasWaiting hasTaken sees grabbed found"),
});
const Purse = record({ ...all(f64, "filled shown turned strides hurry"), ...all(u32, "fresh trip night"), refused: i32, looking: bool, next: bool });
const Player = record({
  at: Vec3, ...all(f64, "vx vy vz speed still fear light stunned load yaw pitch foot"),
  climb: record({ from: Vec3, to: Vec3, t: f64, time: f64, on: bool, hop: bool }),
  act: record({ from: Vec3, turn: f64, t: f64, time: f64, food: u32, kind: [null, "loot", "seize", "throw", "full", "lid", "out"] }),
  bag: many(u32, FOOD.length), bagged: u32, carrying: i32, grounded: bool, purse: Purse,
});
const Item = record({ at: Vec3, ...all(f64, "vx vy vz turn weight knocked"), ...all(bool, "held home asleep dragging inHand bagged") });
const Trail = record({ marks: many(record({ at: Vec3, wide: f64, fat: bool, smear: ["plain", "honey", "egg", "smell"] }), 160), dropped: u32, swept: u32 });
const Loose = record({ at: Vec3, ...all(f64, "vx vy vz"), flying: bool });
const Body = record({
  ...all(f64, "low air effort phase held slip"), crumb: Loose, sack: Loose, inside: f64, left: many(u32, FOOD.length), leftIn: u32, crumbs: u32,
  ...all(bool, "roof holding spent hasSack crumbOut"),
});
const Walker = record({
  at: Vec3, ...all(f64, "yaw speed turning"), ...all(Vec3, "look gaze palm"), ...all(f64, "grip alert since held busy span restless unease wary notice scent cover noseIn"),
  ...all(Vec3, "goal heard seen lock"), signs: many(record({ at: Vec3, loud: f64, kind: u32 }), 8), count: u32, seed: u32,
  mood: ["round", "pause", "listen", "sniff", "track", "search", "look", "bend", "rouse", "chase", "reach", "missed", "settle", "sack", "carry", "table"], act: ["none", "listen", "sniff", "peer", "reach"],
  stop: ["window", "bed", "trapdoor", "kitchen", "front", "pantry"], hide: i32, ...all(u32, "bends looked followed stock"), ...all(bool, "hasHeard guarded sure called sees locked felt grabbed robbed"),
});
const Goods = record({ knots: many(record({ at: Vec3 }), 6), lid: Vec3, mess: Vec3, ...all(f64, "yaw spin tilt reek dripped clinked rolled taut"), ...all(bool, "lidOff broken down rough") });
const Spot = record(all(u32, "x y turn"));
const Keep = record({ ...all(f64, "open ticked flare blind foot"), line: Vec3, flareAt: Vec3, spots: many(Spot, FOOD.length), kept: many(u32, FOOD.length), missed: many(u32, FOOD.length), belt: many(i32, 2), over: i32, near: i32, ...all(bool, "lineOn lit wasOn") });
const PathPoint = record({ x: f64, z: f64 }), Night = record({
  ...all(f64, "clock day fuel swing rate far pinch arms"), cross: PathPoint, orders: many(record({ one: u32, two: u32, done: bool }), 2), path: many(PathPoint, 400), steps: u32,
  ...all(u32, "safe haul lost trips eaten wrapped"), last: i32, bite: u32, ...all(u32, "grabs seen broke ask visit"), how: [null, "slept", "caught", "light"], ...all(bool, "escaped put hauling spotted crossed inward taking"),
});
export const Game = record({
  ...all(f64, "since fire crack cover rest clock crackIn stride gone pushing edge"), player: Player, monster: Monster, items: many(Item, FOOD.length),
  trail: Trail, tale: record({ events: many(Event, 48), count: u32, seed: u32 }), stash: many(u32, FOOD.length), stashed: u32, near: i32, taken: u32, mode: ["play", "caught", "home", "jar", "day", "over"], fresh: bool, hissed: bool, body: Body, walker: Walker, goods: Goods, night: Night, keep: Keep,
});

const codes = [], code = (change) => (codes[change] ??= new WebAssembly.Module(Uint8Array.from(atob(wasm[change]), (c) => c.charCodeAt(0))));
export const CHANGES = wasm.length;

export function createGame(seed = 1, change = 0) {
  let { exports: rules } = new WebAssembly.Instance(code(change));
  // The same place in all of them, wherever their own memory begins.
  const here = 0x200000, room = () => { if (rules.blood_alloc(here + Game.size, 16) >>> 0 > here) throw Error('no room for the night'); };
  room();
  if (!here || rules.state_bytes() !== Game.size) throw Error("src/rules.js and rules/state.blood do not agree");
  rules.start(here, seed);
  let mem = new DataView(rules.memory.buffer);

  let drawn = null, steps = 0;
  const moving = []; (function find(t, at) { if (t === f64) moving.push(at); else if (t.places) for (const o of Object.values(t.places)) find(o.type, at + o.at); else if (t.of) for (let i = 0; i < t.n; i++) find(t.of, at + i * bytes(t.of)); })(Game, 0);
  const before = new Float64Array(moving.length), now = new Float64Array(moving.length), rest = Game.places.rest.at;
  // Between what was before the last steps and what is now. A jump, or a clock that starts again, stays a jump.
  function between(made) {
    drawn ??= new DataView(new ArrayBuffer(Game.size));
    if (made) before.set(now), (steps = made);
    const k = steps ? Math.min(1, (steps - 1 + mem.getFloat64(here + rest, true) * 120) / steps) : 1;
    for (let i = 0; i < moving.length; i++) { const v = (now[i] = mem.getFloat64(here + moving[i], true)), d = v - before[i]; drawn.setFloat64(moving[i], d && Math.abs(d) <= 0.05 * steps ? before[i] + d * k : v, true); }
  }
  // An object with one property for every number of a record. Where something
  // is (at) is read as x, y, z of the thing itself.
  function look(type, at, on = {}) {
    for (const [name, place] of Object.entries(type.places)) {
      const t = place.type, p = at + place.at;
      if (t === Vec3 && name === "at") look(t, p, on);
      else if (t.places) on[name] = look(t, p);
      else if (t.of) on[name] = Array.from({ length: t.n }, (_, i) => (t.of.places ? look(t.of, p + i * t.of.size) : { get value() { return mem.getUint32(p + i * 4, true); }, set value(v) { mem.setUint32(p + i * 4, v, true); } }));
      else Object.defineProperty(on, name, {
        enumerable: true, configurable: true,
        get: t === f64 ? () => (drawn ? drawn.getFloat64(p - here, true) : mem.getFloat64(p, true)) : t === bool ? () => mem.getUint8(p) !== 0 : t === i32 ? () => mem.getInt32(p, true) : t === u32 ? () => mem.getUint32(p, true) : () => t[mem.getUint32(p, true)],
        set: t === f64 ? (v) => (mem.setFloat64(p, v, true), drawn?.setFloat64(p - here, v, true)) : t === bool ? (v) => mem.setUint8(p, v ? 1 : 0) : t === i32 ? (v) => mem.setInt32(p, v, true) : t === u32 ? (v) => mem.setUint32(p, v, true) : (v) => mem.setUint32(p, t.indexOf(v), true),
      });
    }
    return on;
  }
  // Something that is only there while the rules say so.
  const only = (on, name, get) => Object.defineProperty(on, name, { enumerable: true, configurable: true, get });
  const raw = look(Game, here), { player: p, monster: m, trail: ground, tale } = raw;

  const items = raw.items.map((it, i) => Object.assign(it, { name: FOOD[i].name, at: FOOD[i].at, size: FOOD[i].size, feeds: FOOD[i].feeds }));
  const { climb, act, bag } = p, { heard, taken, arm } = m, carrying = Object.getOwnPropertyDescriptor(p, "carrying").get;
  const crumb = Object.assign(raw.body.crumb, { name: "crumb", weight: 0.02 });
  only(crumb, "inHand", () => raw.body.crumbOut);
  only(act, "item", () => items[act.food] ?? crumb);
  only(p, "act", () => (act.kind ? act : null));
  only(p, "climbing", () => (climb.on ? climb : null));
  only(p, "carrying", () => items[carrying()] ?? null);
  Object.defineProperty(p, "bag", {
    enumerable: true, configurable: true,
    get: () => bag.slice(0, p.bagged).map((k) => items[k.value]),
    // For trying things out: he starts with these.
    set(list) {
      list.forEach((it, i) => ((bag[i].value = items.indexOf(it)), (it.bagged = true)));
      p.bagged = list.length;
      p.load = list.reduce((sum, it) => sum + it.weight, 0);
    },
  });
  only(m, "heard", () => (m.hasHeard ? heard : null));
  only(taken, "side", () => m.takenBy);
  only(m, "taken", () => (m.hasTaken ? taken : null));
  only(m, "phase", () => arm.phase);
  m.mouth = { x: HEAD[0], y: HEAD[1] - 0.08, z: HEAD[2] - 0.1 };
  m.hands = { left: m.hands[0], right: m.hands[1] };
  m.hear = (loud, at) => rules.hear(here, loud, at.x, at.y, at.z);

  const events = [], trail = [];
  // What his body wants to know, by the names of next/walker/INTERFACE.md.
  const w = raw.walker;
  Object.defineProperties(w, { heading: { get: () => w.yaw }, reach: { get: () => w.palm } });
  const game = { events, trail, player: p, monster: m, items, walker: w, body: raw.body, crumb, goods: raw.goods, night: raw.night };
  game.keep = raw.keep;
  // What was kept in earlier nights, and what hangs on the belt: names.
  const no = (name) => FOOD.findIndex((f) => f.name === name);
  game.remember = (kept = [], belt = []) => rules.keep(here, kept.reduce((m, n) => (no(n) < 0 ? m : m | (1 << no(n))), 0) >>> 0, no(belt[0]), no(belt[1]));
  game.memory = () => ({ precious: items.filter((_, i) => raw.keep.kept[i].value === 1).map((i) => i.name), belt: raw.keep.belt.map((b) => items[b.value | 0]?.name).filter(Boolean) });
  // Only the thief moves, one step of 1/120 s; and how lit a place is. For checking the house.
  game.walk = (x, z, yaw, run) => rules.walk(here, x, z, yaw, run ? 1 : 0);
  game.light = (x, y, z) => rules.light(x, y, z);
  game.climb = climb;
  for (const name of ["since", "fire", "crack", "cover", "taken", "mode", "fresh", "stride"]) Object.defineProperty(game, name, Object.getOwnPropertyDescriptor(raw, name));
  const near = Object.getOwnPropertyDescriptor(raw, "near").get;
  only(game, "near", () => items[near()] ?? null);
  only(game, "stash", () => raw.stash.slice(0, raw.stashed).map((k) => items[k.value].name));
  let known = 0;
  // Another night, or the same one again. What was read from this game stays valid.
  game.seed = seed, game.change = change;
  game.begin = (seed, change = 0) => {
    ({ exports: rules } = new WebAssembly.Instance(code(change)));
    room();
    rules.start(here, seed);
    mem = new DataView(rules.memory.buffer);
    events.length = trail.length = known = steps = 0, drawn = null;
    game.seed = seed, game.change = change;
  };
  // Co-op uses the same Blood records. This view stops at the end of Game.
  // Reacquire it on a new night, because begin() replaces the Wasm instance.
  game.bytes = () => new Uint8Array(mem.buffer, here, Game.size);
  game.restore = (state) => {
    if (!(state instanceof Uint8Array) || state.length !== Game.size) throw Error("Wrong night layout");
    game.bytes().set(state);
    drawn = null;
    steps = 0;
    events.length = 0;
    trail.length = 0;
    known = Math.max(ground.swept, ground.dropped - 160);
    readTrail();
  };
  function readTrail() {
    if (ground.swept === ground.dropped) trail.length = 0;
    for (; known < ground.dropped; known++) {
      const { x, y, z, fat, smear } = ground.marks[known % 160];
      trail.push({ x, y, z, kind: fat ? "fat" : smear === "plain" ? "crumb" : smear });
      if (trail.length > 160) trail.shift();
    }
  }
  // True if the time was too short for a step: then a click is still to come.
  const load = here + Game.places.player.at + Player.places.load.at;
  game.update = (dt, wish, burden = 0) => {
    // Carry the weight in the sewn lining for this step only. Interpolated
    // values are for drawing and must never be added back to the simulation.
    const base = burden && mem.getFloat64(load, true);
    if (burden) mem.setFloat64(load, base + burden, true);
    const made = rules.update(here, dt, wish.x, wish.z, wish.yaw, wish.pitch ?? 0, wish.run ? 1 : 0, wish.take ? 1 : 0, wish.toss ? 1 : 0, wish.low ? 1 : 0, wish.drop ? 1 : 0, wish.hold ? 1 : 0, wish.look ? 1 : 0, wish.over ?? -1, wish.use ?? 0);
    if (burden && mem.getFloat64(load, true) === base + burden) mem.setFloat64(load, base, true);
    if (game.smooth) between(made);
    events.length = 0;
    for (let i = 0; i < tale.count; i++) {
      const { kind: type, x, y, z, loud, about: { weight, surface, food, run, fall } } = tale.events[i];
      events.push({ type, x, y, z, loud, weight, surface, run, fall, name: items[food]?.name });
    }
    readTrail();
    return made === 0;
  };
  return game;
}
