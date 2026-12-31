import * as T from "three";
import { warning } from "./print.js";
import { thresholds } from "./threshold.js";
import { RATE, clamp, remaining } from "../measure.js";
import { webbing } from "./webbing.js";

export const dimensions = ({ min: a, max: b }) => ({
  x: (a[0] + b[0]) * .5, y: (a[1] + b[1]) * .5, z: (a[2] + b[2]) * .5,
  w: b[0] - a[0], h: b[1] - a[1], d: b[2] - a[2], top: b[1], base: a[1],
});

export function deck(k, parent, b) {
  const { x, z, w, d, h, base } = dimensions(b), m = k.mat;
  const o = k.group(parent, x, base, z), thin = Math.min(.032, h * .6);
  k.box(o, m.oak, 0, (h - thin) / 2, 0, w - .006, h - thin, d - .004, .003);
  const count = Math.ceil(d / (b.name === "pier" ? .163 : .104));
  for (let i = 0; i < count; i++) {
    const at = (i + .5) * d / count - d / 2;
    k.box(o, (i % 3 ? m.wood : m.pine), 0, h - thin * .5, at, w, thin, d / count - .0017, .0018);
    for (const s of [-1, 1])
      k.peg(o, m.iron, s * (w * .5 - .029), h + .0001, at, .0046, .00082, 8);
  }
  if (h > .08) {
    for (const a of [-1, 1]) {
      k.box(o, m.wood, 0, (h - thin) / 2, a * (d / 2 - .002), w, h - thin, .008, .002);
      for (const s of [-1, 1])
        k.box(o, m.iron, s * (w / 2 - .018), (h - thin) / 2, a * (d / 2 + .002), .021, h - thin, .006, .002);
    }
  }
}

function notice(k, parent, b) {
  const { x, y, z, w, h, d } = dimensions(b), m = k.mat;
  const o = k.group(parent, x, y, z);
  for (const side of [-1, 1]) k.box(o, m.oak, side * (w * .5 - .028), 0, 0, .026, h, .022, .002);
  k.box(o, m.wood, 0, h * .5 - .084, 0, w, .168, d, .005);
  const paper = k.paper(warning(k.sea), 1.08);
  const stamp = k.mesh(o, new T.PlaneGeometry(w - .014, .141), paper, 0, h * .5 - .086, d * .5 + .001);
  stamp.rotation.z = -.014;
  for (const s of [-1, 1]) {
    for (const y of [h * .5 - .02, h * .5 - .153]) {
      k.orb(o, m.brass, s * (w / 2 - .019), y, d / 2, .0054, 10).scale.z = .7;
    }
  }
  k.cord(o, m.red, [[-.13, .098, -.016], [-.064, .117, -.013], [.047, .116, .004],
    [.104, .115, .016], [.119, .104, .022], [.124, .088, .016]], .0024, 18);
  k.cord(o, m.red, [[.117, .096, .016], [.151, .077, .02], [.145, .019, .026], [.149, -.017, .019]], .0017, 14);
}

function anchor(k, parent, b) {
  const m = k.mat, { x, y, z, w, h, d, top, base } = dimensions(b);
  if (b.kind === "bar") {
    // Leave room for the surface of the cloth over the keeper.
    k.box(parent, m.iron, x, y - .0009, z, w, h - .0018, d, .003);
    for (const s of [-1, 1]) k.box(parent, m.brass, x, y, z + s * d / 2, w, .006, .001);
    return;
  }
  k.peg(parent, m.iron, x, y, z, b.radius, h, 12);
  for (const u of [base + .009, base + .032, top - .012, top - .131])
    k.peg(parent, m.brass, x, u, z, b.radius + .002, .011, 12);
  for (let i = 0; i < 6; i++) {
    const knot = k.ring(parent, m.red, x, top - .023 - i * .004, z, b.radius, .0026, 14, 5);
    knot.rotation.x = Math.PI / 2 - .1 * Math.sin(i);
  }
  k.cord(parent, m.red, [[x + .004, top - .039, z + .019], [x + .033, top - .065, z + .039],
    [x + .017, top - .083, z + .034], [x + .002, top - .047, z + .021],
    [x - .016, top - .11, z + .018]], .0022, 18);
}

function wheel(k, scenery, root, c) {
  const m = k.mat, action = c.action, base = c.y - c.base;
  const seat = k.group(scenery,c.x,c.base,c.z);
  const moving = k.group(root,c.x,c.base,c.z);
  // Leave the brass socket in the ground after a line has paid out.
  const socket = k.group(seat);
  if (action === "tie") socket.scale.y = .18;
  k.turn(socket,m.iron,0,0,0,[[.037,-.001],[.037,.001],[.034,.003],[.026,.003],
    [.022,.006],[.016,.006],[.014,.003],[0,.003]],24);
  for (let i=0;i<6;i++) {
    const a = i*Math.PI/3;
    k.peg(socket,m.copper,.03*Math.cos(a),.0033,.03*Math.sin(a),.0026,.0016,6);
  }
  const stem = k.peg(action === "tie" ? moving : seat, m.brass, 0, base * .5, 0, .009, base, 18);
  const arm = k.group(action === "lamp" ? seat : moving, 0, base, 0);
  if (action === "tie") {
    for (const h of [-.022, .002]) k.peg(arm, m.brass, 0, h, 0, .025, .006, 20);
    k.peg(arm, m.wood, 0, -.009, 0, .014, .028, 22);
    for (let j = 0; j < 4; j++)
      k.ring(arm, m.red, 0, -.004 - j * .004, 0, .016, .0024, 27, 6).rotation.x = Math.PI * .5;
    k.cord(arm, m.red, [[.018, -.011, .001], [.036, -.028, .013], [.04, -base + .006, .03],
      [.049, -base + .002, .063], [.028, -base + .002, .081]], .0023, 14);
  } else if (action === "lamp") {
    // Blackened oil reservoir and vented hat. A pull on this little
    // lamp moves the one slung over the west press on its red cable.
    k.turn(arm,m.black,0,0,0,[[.009,-.042],[.025,-.042],[.031,-.038],
      [.031,-.017],[.027,-.012],[.018,-.008],[0,-.008]],25);
    for (const y of [-.037,-.019,-.013])
      k.ring(arm,m.copper,0,y,0,y === -.013 ? .028 : .031,.0016,26,5).rotation.x=Math.PI/2;
    k.peg(arm, m.brass, 0, .043, 0, .035, .016, 22, .011);
    k.peg(arm, m.iron, 0, .033, 0, .034, .005, 22);
    k.peg(arm, m.copper, 0, .052, 0, .012, .008, 18);
    k.ring(arm, m.iron, 0, .061, 0, .016, .003);
    for (let i=0;i<12;i++) {
      const a = i*Math.PI/6;
      k.box(arm,m.brass,.031*Math.cos(a),-.027,.031*Math.sin(a),.002,.013,.002).rotation.y=-a;
      if (i%3===0) k.peg(arm,m.brass,.024*Math.cos(a),.01,.024*Math.sin(a),.003,.054,7);
    }
    k.peg(arm, m.wick, 0, -.005, 0, .018, .012, 18);
    k.peg(arm,m.iron,0,.004,0,.008,.007,10);
  } else {
    k.ring(arm, m.red, 0, 0, 0, .054, .006, 33, 8).rotation.x = Math.PI * .5;
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4;
      k.rod(arm, m.brass, [0, 0, 0], [.054 * Math.cos(a), 0, .054 * Math.sin(a)], .0039);
    }
    k.peg(arm, m.edge, 0, .006, 0, .012, .014, 6);
    k.peg(arm, m.iron, .054, .019, 0, .0058, .036, 12);
    k.orb(arm, m.red, .054, .037, 0, .01, 12);
  }
  if (action !== "lamp") k.batch(arm);
  const flame = k.orb(moving, m.light, 0, base + .018, 0, action === "lamp" ? .012 : .007, 12);
  let turn = 0;
  return (g, dt) => {
    const on = action === "tie" ? g.level.shortcut.active : g.open(c.name);
    if (action === "tie") {
      arm.visible = stem.visible = !on;
      flame.position.y = on ? .009 : base + .018;
    } else if (action !== "lamp") {
      // Wind back up to the new charge without snapping three radians
      // when another hand keeps the water or light running.
      const wound = on ? .73 + 4.06 * remaining(g,c.name) : 0;
      turn += clamp((wound-turn)*(1-Math.exp(-dt*9)),-dt*4,dt*10);
      arm.rotation.y = turn;
    }
    flame.visible = on || (action === "tie" && g.gear.has("spool"));
    const ending = (g.until(c.name) - g.tick) / RATE;
    flame.scale.y = 1 + .21 * Math.sin(g.tick * .09) + (ending > 0 && ending < 2 ? .58 * Math.sin(g.tick * .17) : 0);
  };
}

export function fixtures(k, scenery, root, g) {
  const { level } = g, arches = thresholds(k, scenery, root, g);
  const bridge = webbing(k, scenery, root, g);
  for (const b of level.boxes) {
    if (b.kind === "notice") notice(k, scenery, b);
    else if (b.kind === "deck") deck(k, scenery, b);
    else if (b.kind === "anchor" || b.kind === "bar") anchor(k, scenery, b);
  }
  const mechanisms = level.controls.map((c) => wheel(k, scenery, root, c));
  return (dt) => {
    arches();
    bridge();
    for (const move of mechanisms) move(g, dt);
  };
}
