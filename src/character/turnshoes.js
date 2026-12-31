// Two soft, hand-turned shoes. The shaped sole never extends the leg.
// Patterns use bind millimetres, including the toe and ankle pivots.
import {
  BufferGeometry, Color, Float32BufferAttribute, RepeatWrapping,
  SRGBColorSpace, Uint16BufferAttribute, Vector3,
} from "three";
import { loadAll } from "../render/load.js";
import { AT } from "../figure/rest.js";
import { ease } from "./pattern.js";
import { workshirt } from "./workshirt.js";
import hideColor from "../../assets/character/hide-color.webp";
import hideShape from "../../assets/character/hide-shape.webp";

const { sin, cos, PI, abs, exp, max, min } = Math;
const tau = PI * 2, sq = x => x * x;
const V = (...p) => new Vector3(...p);
const dye = (hex, light = 1) => new Color(hex).multiplyScalar(light);
let leather;

export async function hide() {
  const [albedo, relief] = await (leather ??= loadAll([hideColor, hideShape], false));
  albedo.colorSpace = SRGBColorSpace;
  for (const m of [albedo, relief]) {
    m.anisotropy = 4;
    m.wrapS = m.wrapT = RepeatWrapping;
  }
  const m = workshirt(albedo, relief);
  m.vertexColors = true;
  return m;
}

function last(a, v) {
  // From the broad ball of the foot to a narrow, slightly offset heel.
  const t = .5 - .5 * cos(a), s = sin(a);
  const arch = .38 * exp(-sq((t - .58) / .157)) * (1 - .41 * s);
  const sole = .09 + .74 * (1 - ease(t, 0, .22)) + arch + .33 * ease(t, .92, 1);
  const stiff = ease(t, .72, 1);
  const w = 6.02 + 1.16 * cos(a) + .65 * sq(1 - t) + 1.98 * stiff;
  const x = 22.23 - .52 * cos(a) + w * s;
  const z = -12.41 + 28.95 * t;
  if (v <= 0) return V(x, sole, z);
  // The upper joins an ankle opening, creasing at the ball and flexing
  // above the instep. It rises almost vertically at the heel.
  const heel = 1 - cos(a);
  const pull = v ** 1.33;
  const r = .071 * sin(9 * a + v * 3.1) + .087 * sin(3 * a - 12 * v);
  const crease = exp(-sq((z + 5.1) / 4.6)) * .175 * sin(v * 39 + 4 * a);
  const y = (1 - v) * (sole + 1.54) + v * (8.85 + 1.12 * heel)
    + sin(v * PI) * (1.07 + .92 * t + r + crease);
  return V(x + (21.89 + 4.69 * s - x) * pull + (r + .41) * s * sin(PI * v), y,
    z + (10.25 - 5.81 * cos(a) - z) * pull - cos(a) * .31 * sin(v * PI));
}

export function turnshoes(skeleton) {
  const g = new BufferGeometry(), position = [], uv = [], color = [], weight = [], joint = [], index = [];
  const count = 44;
  for (const [side, k] of [["L", -1], ["R", 1]]) {
    const bone = name => skeleton.bones.findIndex(b => b.name === name + "_" + side);
    const foot = bone("foot"), toes = bone("toes"), shin = bone("shin");
    const ball = AT["toes_" + side][2] * 1000;
    function add(p, c, u, v) {
      const toe = 1 - ease(p.z, ball - .18, ball + 2.06);
      const leg = ease(p.y, 7.35, 14.8) * (1 - toe);
      position.push(k * p.x * .001, p.y * .001, p.z * .001);
      color.push(c.r, c.g, c.b);
      uv.push(u + .11 * k, v + .31 * k);
      joint.push(foot, toes, shin, 0);
      weight.push(1 - leg - toe, toe, leg, 0);
    }
    function strip(n, m, write, reverse = false) {
      const start = position.length / 3;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        write(i / n, j / m, j);
        if (i === n || j === m) continue;
        const a = start + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
        if ((k > 0) !== reverse) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    }
    function thread(points, radius, hex, n = 5) {
      const x = V(), y = V(), t = V();
      strip(n, points.length - 1, (u, v, i) => {
        if (u === 0) {
          t.subVectors(points[min(i + 1, points.length - 1)], points[max(0, i - 1)]).normalize();
          if (!i) x.set(.41, -.85, .18);
          x.addScaledVector(t, -x.dot(t)).normalize();
          y.crossVectors(x, t);
        }
        const p = points[i].clone().addScaledVector(x, radius * cos(tau * u)).addScaledVector(y, radius * sin(tau * u));
        add(p, dye(hex, .93 + .085 * sin(i * 2.1)), .063 * u, v);
      });
    }

    // Fold the welt and join the sole with an exposed waxed edge.
    const sole = [[.02, .38, 0x42312a], [.75, .08, 0x362622], [.94, 0, 0x49332a],
      [1., .27, 0x6a4731], [1.014, .8, 0x38241d], [1.013, 1.05, 0x996039],
      [1.005, 1.31, 0xb67a49], [.982, 1.53, 0x4d2e20], [.945, 1.64, 0x40251c]];
    strip(count, sole.length - 1, (u, v, row) => {
      const [s, h, hex] = sole[row], p = last(tau * u, 0);
      p.set(22.1 + (p.x - 22.1) * s, p.y + h, 2 + (p.z - 2) * s);
      add(p, dye(hex, 1 - .21 * sin(7 * tau * u + v)), u * 3, v * .2);
    });
    strip(count, 14, (u, v) => {
      const a = tau * u, p = last(a, v || .0001);
      const toe = 1 - ease(p.z, -8.5, -5.8);
      const heel = ease(p.z, 11.6, 13.1);
      const seam = 1 - ease(abs(u - .5), .025, .064);
      const worn = .12 * sin(5 * a + 7 * v) + .056 * cos(11 * a - 23 * v);
      const mark = (1.2 + worn - .27 * heel - .35 * seam + .12 * toe) * (.71 + .29 * ease(v, 0, .22));
      const c = dye(side === "L" ? 0x8e563a : 0x825035).lerp(dye(0x583825), toe);
      add(p, c.multiplyScalar(mark), u * 3, v * .9);
    });

    // A soft tongue inside a rolled ankle, hidden under the trouser.
    const cuff = [[1, 0, 0x613b28], [1.14, 1.1, 0x8e5c43], [1.08, 2.2, 0x5d3927],
      [1.16, 2.67, 0xa46f41], [1.16, 3.1, 0xb17648], [1.1, 3.56, 0x4d2f21],
      [1.083, 4.08, 0x553122], [1.166, 4.58, 0x965c33], [1.18, 5.07, 0x9e6939],
      [1.12, 5.33, 0x62391d], [1.049, 5.45, 0x4d2f1b], [.729, 5.27, 0x2a1f15],
      [.66, 5.76, 0x30241c], [.57, 9.6, 0x2c221a]];
    strip(count, cuff.length - 1, (u, v, row) => {
      const a = tau * u, [s, h, hex] = cuff[row];
      const p = last(a, 1), f = v * (.14 * sin(3 * a + k) + .22 * cos(5 * a - k));
      p.x = 21.89 + s * (p.x - 21.89) - .93 * v;
      p.y += h + f;
      p.z = 10.25 + s * (p.z - 10.25) - .35 * v;
      add(p, dye(hex), u * 2, .9 + v * .61);
    });
    // A turned edge stitched over the cuff and the heel seam.
    function shaft(a, h) {
      const p = last(a, 1);
      p.x = 21.89 + 1.185 * (p.x - 21.89) - .565;
      p.z = 10.25 + 1.185 * (p.z - 10.25) - .213;
      p.y += h + .599 * (.14 * sin(3 * a + k) + .22 * cos(5 * a - k));
      return p;
    }
    for (let i = 0; i < 21; i++) {
      const a = (i + .5) * tau / 21;
      thread([shaft(a - .091, 4.7), shaft(a, 4.78), shaft(a + .091, 4.76)], .134, 0xc99a66, 4);
    }
    const heel = Array.from({ length: 15 }, (_, i) => {
      const p = last(PI, .01 + .99 * i / 14);
      p.z += .029;
      return p;
    });
    thread(heel, .192, 0x49291e);
    // A bead around the toe. Use the same loft for the leather, piping
    // and the contrasting stitches so they all bend about the same ball.
    function toe(a) {
      const t = a / 1.93;
      return last(a, .405 + .11 * (1 - t * t)).add(V(.1 * sin(a), .085, -.129 * cos(a)));
    }
    thread(Array.from({ length: 34 }, (_, i) => toe((i / 33 - .5) * 3.86)), .193, 0x553220);
    for (let i = 0; i < 17; i++) {
      const a = (i - 8) * .217;
      thread([toe(a - .057), toe(a).add(V(.26 * sin(a), .22, -.22 * cos(a))), toe(a + .057)], .143, 0xd49e60, 4);
    }
    // Flat instep laces, bar-tacked at the outside rather than free loops.
    for (let i = 0; i < 3; i++) {
      const v = .52 + i * .145;
      for (const dir of [-1, 1]) {
        const lace = [];
        for (let j = 0; j <= 6; j++) {
          const f = j / 6, a = (.5 - f) * 1.62 * dir;
          const p = last(a, v + f * .135);
          p.y += sin(PI * f) * (dir < 0 ? .24 : .63);
          p.z -= .27 * sin(PI * f);
          lace.push(p);
        }
        thread(lace, .221, dir < 0 ? 0x9c6439 : 0xdca866);
      }
    }
  }
  for (const [name, arr, n] of [["position", position, 3], ["color", color, 3], ["uv", uv, 2], ["skinWeight", weight, 4]]) {
    g.setAttribute(name, new Float32BufferAttribute(arr, n));
  }
  g.setAttribute("skinIndex", new Uint16BufferAttribute(joint, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  g.userData.shoes = true;
  return g;
}
