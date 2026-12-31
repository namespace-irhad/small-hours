// A shallow punt turned upside down in a yard of rock salt. A post at each
// corner props up the gunwales. The wide, flat bottom is a usable table and
// the space underneath is just high enough for a thief on his knees.
import * as T from "three";
import { print } from "./print.js";

function livery() {
  const ochre = "#f0cea1", scarlet = "#962b16", teal = "#15313a";
  return print(1024, 112, ({ g, paper, line, circle, roll }) => {
    // A pair of crossed oars, and two lights as on the door at home.
    paper(teal);
    for (const y of [13, 99]) line([0, y, 1024, y], ochre, 4);
    for (let j = 0; j < 2; j++) {
      g.save();
      g.translate(j ? 1024 : 0, 0);
      if (j) g.scale(-1, 1);
      for (let i = 0; i < 3; i++) {
        const pts = [];
        for (let x = 0; x <= 337 - 39 * i; x += 4)
          pts.push(x, 69 + i * 9 + (7 - i * 2) * Math.sin(x * .064) - .023 * x);
        line(pts, i === 1 ? "#68a9a3" : ochre, 3 - .49 * i);
      }
      line([102, 40, 161, 40, 172, 44, 131, 46, 89, 51, 102, 40], scarlet, 4);
      circle(294, 49, 31, ochre, 4, 1.39 * Math.PI, 1.93 * Math.PI);
      line([383, 68, 397, 29, 411, 68], ochre, 6);
      circle(435, 49, 6, ochre);
      line([467, 81, 554, 33], ochre, 5);
      line([533, 41, 549, 32, 562, 30], scarlet, 13);
      circle(508, 34, 4, ochre);
      g.restore();
    }
    for (let j = 0; j < 760; j++) {
      const x = 1024 * roll(), y = 112 * roll();
      line([x - 4, y, x + 3 + roll() * 96, y - 3 * roll()], j % 2 ? "#1811113e" : "#ee884429", .5 + roll() * 3.21);
    }
    for (let j = 0; j < 24; j++) {
      const x = 1024 * roll(), y = 112 * roll(), width = 24 + roll() * 67;
      for (let i = 0; i < 12; i++)
        line([x + 28 * roll(), y + i, x + width * roll(), y + i - 3], "#9956307f", roll() * 3);
    }
  }, 49, 1.49);
}

function cleat(k, parent, direction) {
  const m = k.mat;
  const post = k.group(parent, .023 * direction, .067, .001);
  // A worn brass handle, lashed flat against the transom.
  for (const a of [-1, 1]) {
    k.box(post, m.iron, a * .056, 0, 0, .028, .03, .004, .001);
    k.rod(post, m.brass, [a * .049, -.008, .003], [a * .034, .004, .009], .0044, 9);
  }
  k.rod(post, m.brass, [-.05, .004, .009], [.05, .004, .009], .0054, 11);
  k.cord(post, m.linen, [[-.009, .006, .015], [-.009, .008, .003], [.004, -.002, .008],
    [-.001, .01, .011], [.007, -.002, .005], [.017, -.019, .004],
    [.057, -.03, .007], [.073, -.052, .005]], .0024, 27, 6);
}

export function keel(k, o, w, h, d) {
  const m = k.mat, paint = k.paper(livery(), 1.09);
  k.box(o, m.oak, 0, h * .5, 0, w - .017, h - .006, d - .022, .006);
  // The bilge boards stop at the edge of a real, unbroken walking surface.
  for (let i = 0; i < 11; i++) {
    const seam = (i - 5) * (d - .011) / 11;
    k.box(o, i % 3 ? m.wood : m.pine, 0, h - .006, seam, w - .018, .0122, (d - .011) / 11 - .0012, .0013);
    for (const s of [-1, 1]) k.peg(o, m.iron, s * (w / 2 - .029), h, seam, .0035, .0007, 7);
  }
  for (const s of [-1, 1]) {
    const side = k.group(o, 0, 0, s * (d * .5 - .006));
    if (s < 0) side.rotation.y = Math.PI;
    const end = k.group(o, s * (w * .5 - .006));
    end.rotation.y = s * Math.PI / 2;
    for (const [parent, length] of [[side, w], [end, d]]) {
      const width = length - .005;
      k.box(parent, m.red, 0, .011, 0, width, .022, .016, .003);
      k.box(parent, m.wood, 0, h * .51, -.002, width, h * .8, .013, .002);
      k.box(parent, m.copper, 0, h - .01, -.002, width, .013, .011, .0016);
      k.box(parent, m.pine, 0, h - .003, -.002, width, .006, .012, .0014);
      for (const sign of [-1, 1]) {
        k.box(parent, m.iron, sign * (length * .5 - .017), h * .5, .004, .019, h - .007, .005, .002);
        for (const y of [.016, .064, .111])
          k.rod(parent, m.brass, [sign * (length * .5 - .017), y, .006],
            [sign * (length * .5 - .017), y, .009], .0029);
      }
      for (let j = 0; j <= 13; j++) {
        const x = (j / 13 - .5) * (length - .09);
        k.rod(parent, m.brass, [x, .011, .006], [x, .011, .009], .0022, 7);
      }
    }
    const marks = k.mesh(side, new T.PlaneGeometry(w - .059, .081), paint, 0, .065, .005);
    marks.rotation.z = Math.PI;
    for (const y of [.044, .091]) k.box(end, m.oak, 0, y, .003, d - .055, .003, .004);
    for (const a of [-1, 1]) {
      const x = a * .193;
      k.ring(end, m.copper, x, .065, .0053, .029, .0024, 29, 6);
      k.peg(end, m.glass, x, .065, .0051, .029, .002, 24).rotation.x = Math.PI / 2;
      for (const turn of [0, Math.PI * .5]) k.box(end, m.brass, x, .065, .006, .006, .056, .004).rotation.z = turn;
    }
    cleat(k, end, s);
    // A loose thread caught on one of the clamps draws the eye underneath.
    k.cord(side, m.red, [[.281, .015, .007], [.269, -.003, .002], [.278, -.027, -.014],
      [.241, -.042, -.021], [.224, -.09, -.028], [.231, -.117, -.062],
      [.199, -.125, -.081], [.138, -.125, -.067], [.077, -.125, -.113],
      [.064, -.125, -.189]], .0022, 38, 5);
  }
}
