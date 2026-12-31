import * as T from "three";
import { print, warning } from "./print.js";
import { remaining } from "../measure.js";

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

// A little view down the way home. The light is the stub under the beam,
// with the two familiar shadows on its far side.
function through(k) {
  const map = k.own(print(256, 320, ({ g, line, circle, paper, roll }) => {
    paper("#120909");
    const glow = g.createRadialGradient(105, 218, 6, 103, 214, 114);
    glow.addColorStop(0, "#ffdc8d"); glow.addColorStop(.27, "#d3813b"); glow.addColorStop(1, "#201010");
    g.fillStyle = glow; g.fillRect(0, 0, 256, 320);
    for (let i = 0; i < 7; i++) {
      const x = -52 + i * 54;
      line([x, 330, 117 + (x - 117) * .39, 246], "#30170e", 4);
    }
    for (let i = 0; i < 7; i++) {
      const y = 141 + i * 16;
      line([28, y, 88, y + roll() * 5], "#5f331a", 5);
      line([146, y + 3, 211, y - 5 + roll() * 6], "#471f12", 6);
    }
    for (const x of [65, 179]) line([x, 250, x + 3, 90], "#321910", 12);
    for (const x of [37, 200]) line([x, 275, x + 6, 38], "#170c08", 20);
    line([22, 125, 235, 101], "#23100f", 19);
    line([35, 64, 220, 54], "#120707", 32);
    line([105, 240, 105, 216], "#ffde90", 16);
    line([105, 210, 105, 196, 108, 205], "#fffbd3", 7);
    circle(105, 209, 6, "#fffdc0");
    for (let i = 0; i < 26; i++) {
      const x = 105 + (roll() - .5) * 48, y = 249 + roll() * 70;
      line([x, y, x + roll() * 14, y], "#ffa1417d", 3);
    }
  }, 82, .38));
  const m = k.own(new T.MeshBasicMaterial({ map, color: new T.Color().setScalar(2.4) }));
  return m;
}

function arch(k, parent, e, light) {
  const m = k.mat, c = Math.cos(e.yaw), s = Math.sin(e.yaw);
  const gap = e.name === "slag" ? .122 : .121;
  const o = k.group(parent, e.x - gap * s, e.y, e.z - gap * c);
  o.rotation.y = e.yaw;
  const r = e.width * .33, h = .16;
  const face = new T.Shape();
  face.moveTo(-r, 0);
  face.lineTo(r, 0);
  face.lineTo(r, h);
  face.absarc(0, h, r, 0, Math.PI);
  face.closePath();
  const geo = new T.ShapeGeometry(face, 24);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (r * 2) + .5, uv.getY(i) / (r + h));
  k.mesh(o, geo, light, 0, 0, .004);
  for (let i = 0; i <= 2; i++) {
    const path = [[-r, 0, 0]];
    for (let q = 0; q <= 14; q++) {
      const a = q / 14 * Math.PI;
      path.push([-Math.cos(a) * r, h + Math.sin(a) * r, 0]);
    }
    path.push([r, 0, 0]);
    const frame = k.cord(o, [m.oak, m.brass, m.red][i], path, [.021, .007, .0038][i], 44, 9);
    frame.position.z = [.006, .026, .032][i];
  }
  for (const a of [-1, 1]) {
    k.box(o, m.iron, r * a, .03, .005, .059, .06, .05, .005);
    k.orb(o, m.light, r * a, .147, .036, .0145, 12);
    k.peg(o, m.brass, r * a, .124, .036, .019, .022, 18, .012);
    k.peg(o, m.brass, r * a, .167, .036, .019, .009, 18, .008);
  }
  k.box(o, m.pine, 0, .006, .028, 2 * r + .068, .012, .071, .003);
  k.peg(o, m.brass, 0, h + r, .029, .037, .014, 32).rotation.x = Math.PI / 2;
  k.ring(o, m.edge, 0, h + r, .037, .03, .0028);
  for (let j = 0; j < 2; j++) {
    const x = j === 0 ? -.011 : .011;
    k.orb(o, m.light, x, h + r + .008, .038, .0048, 9);
    k.box(o, m.light, x, h + r - .005, .039, .007, .014, .002);
  }
}

function anchor(k, parent, b) {
  const m = k.mat, { x, y, z, w, h, d, top, base } = dimensions(b);
  if (b.kind === "bar") {
    k.box(parent, m.iron, x, y, z, w, h, d, .003);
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

function gangway(k, root, b) {
  const { x, y, z, w, h, d } = dimensions(b), m = k.mat;
  const o = k.group(root, x, y, z), n = Math.ceil(d / .109);
  if (b.kind === "riser") {
    k.box(o, m.wood, 0, 0, 0, w, h - .021, d * .72, .004);
    for (const s of [-1, 1])
      k.peg(o, m.red, s * (w * .5 - .012), 0, -d * .34, .009, h, 12);
    for (let j = -1; j <= 1; j++)
      k.box(o, m.brass, 0, j * .052, -d * .37, w * .84, .006, .006);
    k.batch(o);
    o.visible = b.active;
    return o;
  }
  for (const a of [-1, 1]) {
    k.rod(o, m.red, [a * .38 * w, -.006, -d / 2], [a * .38 * w, -.006, d / 2], .009);
    k.rod(o, m.red, [a * .45 * w, .012, -d / 2], [a * .45 * w, .012, d / 2], .002);
  }
  for (let i = 0; i < n; i++) {
    const at = (i + .5) * d / n - d / 2;
    k.box(o, i % 3 ? m.linen : m.pine, 0, .005, at, w, h * .58, d / n - .004, .0025);
    for (const a of [-1, 1]) k.peg(o, m.brass, w * .38 * a, h * .5, at, .006, .003, 7);
  }
  k.batch(o);
  o.visible = b.active;
  return o;
}

function wheel(k, parent, base, action, c) {
  const m = k.mat;
  k.peg(parent, m.iron, 0, -.002, 0, .037, .005, 32);
  const stem = k.peg(parent, m.brass, 0, base * .46, 0, .009, base, 18);
  const arm = k.group(parent, 0, base, 0);
  if (action === "tie") {
    for (const h of [-.022, .002]) k.peg(arm, m.brass, 0, h, 0, .025, .006, 20);
    k.peg(arm, m.wood, 0, -.009, 0, .014, .028, 22);
    for (let j = 0; j < 4; j++)
      k.ring(arm, m.red, 0, -.004 - j * .004, 0, .016, .0024, 27, 6).rotation.x = Math.PI * .5;
    k.cord(arm, m.red, [[.018, -.011, .001], [.036, -.028, .013], [.04, -base + .006, .03],
      [.049, -base + .002, .063], [.028, -base + .002, .081]], .0023, 14);
  } else if (action === "lamp") {
    k.peg(arm, m.black, 0, -.025, 0, .031, .031, 20, .029);
    k.peg(arm, m.brass, 0, .043, 0, .035, .016, 22, .011);
    k.ring(arm, m.iron, 0, .061, 0, .016, .003);
    for (let i = 0; i < 4; i++)
      k.peg(arm, m.brass, .024 * Math.cos(i * Math.PI / 2), .01, .024 * Math.sin(i * Math.PI / 2), .003, .054, 7);
    k.peg(arm, m.wick, 0, 0, 0, .012, .027, 18);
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
  k.batch(arm);
  const flame = k.orb(parent, m.light, 0, base + .018, 0, action === "lamp" ? .017 : .007, 12);
  let turn = 0;
  return (g, dt) => {
    const on = action === "tie" ? g.level.shortcut.active : g.open(c.name);
    turn += ((on ? 1 : 0) - turn) * (1 - Math.exp(-dt * 5));
    if (action === "tie") {
      arm.visible = stem.visible = !on;
      flame.position.y = on ? .009 : base + .018;
    }
    if (action !== "tie" && action !== "lamp")
      arm.rotation.y = turn * (.73 + 4.06 * remaining(g, c.name));
    flame.visible = on || (action === "tie" && g.gear.has("spool"));
    const ending = (g.until(c.name) - g.tick) / 120;
    flame.scale.y = 1 + .21 * Math.sin(g.tick * .09) + (ending > 0 && ending < 2 ? .58 * Math.sin(g.tick * .17) : 0);
  };
}

export function fixtures(k, scenery, root, g) {
  const { level } = g, door = through(k);
  const spans = level.boxes.filter((b) => b.kind === "line" || b.kind === "riser").map((b) => gangway(k, root, b));
  for (const b of level.boxes) {
    if (b.kind === "notice") notice(k, scenery, b);
    else if (b.kind === "deck") deck(k, scenery, b);
    else if (b.kind === "anchor" || b.kind === "bar") anchor(k, scenery, b);
  }
  for (const e of level.exits) arch(k, scenery, e, door);
  const mechanisms = level.controls.map((c) => wheel(k, k.group(root, c.x, c.base, c.z), c.y - c.base, c.action, c));
  return (dt) => {
    for (const bridge of spans) bridge.visible = level.shortcut.active;
    for (const move of mechanisms) move(g, dt);
  };
}
