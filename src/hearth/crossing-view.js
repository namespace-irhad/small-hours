// Small, read-only views of Adventures v1. Keep item identities, atmosphere,
// world geometry, grips and local rig references in the existing scene.
// Quantization is for the picture only. No client result drives the ledger.
const digits = (v) => typeof v === "number" ? Number.isFinite(v) ? Math.round(v * 1e5) / 1e5 : null : v;
function fields(list) {
  const keys = list.split(" ");
  return {
    pack: (obj) => keys.map((k) => digits(obj[k])),
    read(target, array) {
      for (let i = 0; i < keys.length; i++) target[keys[i]] = array[i];
      return target;
    },
  };
}

const motion = fields("x y z yaw pitch vx vy vz speed still foot grounded fear stunned light load motionLoad");
const purse = fields("filled fresh looking next shown turned refused");
const body = fields("low roof air effort phase holding spent held hasSack crumbs slip inside");
const item = fields("x y z turn bagged inHand flying asleep away vx vy vz");
const state = fields("tick mode since stride pinned immune slipped running changed changedAt");
const mark = fields("tick x y z yaw side heavy strength");
const dent = fields("tick x y z deep");
const point = fields("x y z");
const landing = fields("x y z yaw roof");
const threat = fields("active marking warning radius broke near washAt connected wake");

export function crossingView(g) {
  const { player: p, body: b, threat: t } = g;
  const index = (it) => g.items.indexOf(it);
  const which = g.intent?.item ? index(g.intent.item) : -1;
  return {
    state: state.pack(g), time: [digits(g.night.clock), digits(g.night.day), digits(g.keep.open), g.keep.over ?? -1],
    gear: g.gear?.size ? [...g.gear] : undefined,
    laid: g.keep.laid ? landing.pack(g.keep.laid) : undefined,
    motion: motion.pack(p), purse: purse.pack(p.purse), body: body.pack(b),
    sack: point.pack(b.sack), crumb: item.pack(g.crumb),
    act: p.act && { ...p.act, item: index(p.act.item) }, climb: p.climbing,
    bag: p.bag.map(index), left: b.left.map(index), items: g.items.map(item.pack),
    intent: g.intent && [g.intent.action, g.intent.name, which], near: index(g.near),
    open: g.level.controls.map((c) => g.until(c.name)), tied: g.level.shortcut.active,
    danger: threat.pack(t), head: point.pack(t.head),
    trace: t.kind === "trace" ? [point.pack(t.next), t.marks.map(mark.pack)] : null,
    hollow: t.kind === "hollow" ? [t.dents.map(dent.pack), t.strike, t.head.e.id, digits(t.head.s)] : null,
  };
}

export function showCrossing(g, v) {
  const { player: p, body: b, threat: t } = g;
  state.read(g, v.state);
  [g.night.clock, g.night.day, g.keep.open, g.keep.over = -1] = v.time;
  g.keep.laid = v.laid ? landing.read(g.keep.laid ?? {}, v.laid) : null;
  // Each actor's fittings are fixed at departure. A visitor has no local
  // loadout and must not borrow the viewer's spool or false bottom.
  g.gear ??= new Set(v.gear);
  motion.read(p, v.motion);
  purse.read(p.purse, v.purse);
  body.read(b, v.body);
  point.read(b.sack, v.sack);
  item.read(g.crumb, v.crumb);
  for (let i = 0; i < g.items.length; i++) item.read(g.items[i], v.items[i]);
  const from = (i) => g.items[i];
  p.bag = v.bag.map(from);
  p.bagged = p.bag.length;
  b.left = v.left.map(from);
  p.act = v.act && { ...v.act, item: from(v.act.item) ?? g.crumb };
  p.climbing = v.climb;
  g.near = from(v.near) ?? null;
  const [action, name, which] = v.intent ?? [];
  g.intent = v.intent && (g.level.controls.find((c) => c.name === name) ?? { action, name, item: from(which) });
  g.level.shortcut.active = v.tied;
  const times = new Map(g.level.controls.map((c, i) => [c.name, v.open[i]]));
  g.until = (name) => times.get(name) ?? -1;
  g.open = (name) => g.until(name) > g.tick;
  threat.read(t, v.danger);
  t.near ??= Infinity;
  point.read(t.head, v.head);
  if (v.trace) {
    point.read(t.next, v.trace[0]);
    t.marks = v.trace[1].map((record) => mark.read({}, record));
  } else {
    t.dents = v.hollow[0].map((record) => dent.read({}, record));
    t.strike = v.hollow[1];
    // The owner has a full shadow graph. A visitor's rig shares only
    // the resulting point in space, never a writable graph or simulation.
    if (t.ways) {
      t.ways.change(g.changed, g.open("iris"), g.open("wick"));
      t.head.e = t.ways.list[v.hollow[2]];
    }
    t.head.s = v.hollow[3];
  }
  return g;
}
