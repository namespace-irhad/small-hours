// A few millimetres of the gear he set out with. Fasten these to the far
// lip of the borrowed linen mouth. The hands and its cloth are unchanged.
import { tucked } from "../sack.js";
import { balance } from "./balance.js";

const across = (m) => { m.rotation.z = Math.PI / 2; return m; };
const front = (m) => { m.rotation.x = Math.PI / 2; return m; };

function spring(k, rim) {
  const m = k.mat, o = k.group(rim, -.017, .06, -.056);
  o.rotation.y = -.16;
  o.rotation.x = -.115;
  // Copper bent round the leather patch, with a dark sliver of glass
  // inside. A warm reflection in the eye shows that it has caught.
  for (const sign of [-1, 1]) {
    const x = sign * .0072;
    k.cord(o, m.copper, [[x,-.011,-.0056],[x,.0024,-.0052],[x,.0041,0],
      [x,.0033,.0045],[x,-.0025,.005],[x,-.0088,.0035],[x,-.012,0]], .00086, 18);
  }
  across(k.peg(o, m.edge, 0, .0036, .003, .0011, .0184, 12));
  k.box(o, m.iron, 0, -.0024, .0039, .012, .012, .002, .0008);
  k.box(o, m.black, 0, -.0026, .005, .0092, .0096, .0004);
  k.ring(o, m.copper, 0, -.0026, .0056, .0034, .00054, 19, 5);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = (.0039 + j * .00112) * side;
      k.ring(o, m.copper, x, .0036, .003, .00158, .00045, 10, 5).rotation.y = Math.PI / 2;
    }
  }
  const catchLight = k.bare(0xcb7240);
  front(k.peg(o, catchLight, 0, -.0026, .0059, .00239, .0005, 15));
  return catchLight;
}

function spool(k, rim) {
  const m = k.mat, o = k.group(rim, .034, .065, -.046);
  o.rotation.y = .57;
  o.rotation.z = .11;
  for (const side of [-1, 1]) {
    const x = side * .0064;
    k.peg(o, m.edge, x, .0008, 0, .0046, .0014, 18).rotation.z = Math.PI / 2;
    k.cord(o, m.copper, [[x,-.009,-.003],[x,.002,-.006],[x,.004,-.003],
      [x,.002,.005],[x,-.009,.006],[x,-.015,.002]],.0007,14);
  }
  across(k.peg(o, m.brass, 0, .0008, 0, .00165, .018, 13));
  const wire = k.group(o);
  for (let i = 0; i < 10; i++)
    k.ring(wire, m.red, -.005 + .00112 * i, .0008, 0, .00311, .00067, 13, 5).rotation.y = Math.PI / 2;
  k.cord(wire, m.red, [[.002,0,.003],[.002,-.006,.005],[0,-.01,.009],[.001,-.013,.009],
    [.003,-.013,.008],[.004,-.011,.007],[.002,-.009,.008],[-.006,-.012,.006]],.00057,19);
  k.batch(wire);
  // Leave the runner and crank on the seam when the cord pays out.
  return wire;
}

function felt(k, rim) {
  const m = k.mat, o = k.group(rim, .004, .058, -.057);
  const cloth = k.metal(0x777f78, .97, 0, 8.1, 1.78, true);
  k.box(o, cloth, 0, .0005, 0, .014, .0073, .0082, .0016);
  k.box(o, cloth, 0, -.006, .003, .014, .0103, .0025, .001);
  for (const side of [-1, 1]) {
    k.rod(o, m.red, [side * .005, .00431, .0037], [-side * .005, .00431, -.0037], .00061, 5);
    k.rod(o, m.red, [side * .0049, .004, .004], [-side * .0049, -.005, .0044], .00053, 5);
    k.peg(o, m.linen, side * .0054, -.003, .0044, .00044, .008, 5);
  }
}

export function fittings(k, nest, g) {
  if (!g.gear.size && !k.sea) return () => {};
  const rim = k.group(nest);
  const weigh = k.sea && balance(k,rim,nest,g);
  const lamp = g.gear.has("false_bottom") && spring(k, rim);
  const thread = g.gear.has("spool") && spool(k, rim);
  if (thread) nest.attach(thread);
  if (g.gear.has("felt_wraps")) felt(k, rim);
  k.batch(rim);
  return (under) => {
    if (weigh) weigh();
    if (thread) thread.visible = !g.level.shortcut.active;
    if (!lamp) return;
    const holding = tucked(g);
    lamp.color.setHex(holding ? 0xffbc54 : 0x5b392e)
      .multiplyScalar(!holding ? 1 : holding === under ? 3.67 : 1.72);
  };
}
