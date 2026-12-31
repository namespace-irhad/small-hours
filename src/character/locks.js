// The crown, fringe and brows are combed in bind millimetres. One indexed
// mesh per actor. Finer wisps follow the skull but can flex at their tips.
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide,
  Mesh, MeshStandardMaterial, Vector3,
} from "three";
import { AT } from "../figure/rest.js";
import { ease } from "./pattern.js";

const { sin, cos, PI, exp, atan2, max, min } = Math;
const tau = PI * 2;
const V = (...p) => new Vector3(...p);
const origin = V(...AT.head);
const crown = V(0, 173.9, 8.3);
const comb = [
  // Each clump has two soft ridges with a faint part between them.
  [-1, -.3], [-.83, .4], [-.38, .83], [-.09, .68],
  [.28, 1], [.76, .63], [1, -.1], [0, -.68],
];
const fine = [[-1, -.25], [-.37, .59], [.47, .84], [1, -.17], [0, -.52]];
const fringe = [
  [1.8, [3.9, 184, 5], [4.7, 185, 1.3], [2.3, 184.3, -2], [-1.5, 182.5, -3.7], [-5, 177.4, -.7]],
  [1.9, [3.6, 181.8, 1.3], [3.8, 182, -2.9], [.4, 179.6, -4.9], [-3.5, 178.7, -3.87], [-6.6, 175.9, 1.1]],
  [1.5, [2.6, 181, -1.9], [1.9, 179.6, -4.1], [-1.9, 178, -4.1], [-3.6, 176.5, -3.16], [-3.49, 174.55, -3.39]],
  [1.24, [2.4, 179.8, -1.5], [1.86, 178.7, -4], [.62, 177.25, -4.37], [-.65, 175.56, -3.66]],
  [1.8, [-.9, 184, 1], [-4, 183.4, -1.42], [-6.5, 181, -.92], [-7.8, 177.1, 1.42], [-6.1, 173.8, .88]],
  [1.75, [-1.7, 182.5, -.17], [-3.6, 181.34, -3.52], [-6.1, 179.3, -2.36], [-8.8, 176.3, 2.85], [-8.32, 173.4, 4.17]],
  [1.58, [3.62, 181.9, .8], [5.3, 182.65, -.73], [7.35, 179.48, .4], [8.23, 177.14, 2.8], [9.1, 176.41, 3.7]],
  [1.46, [3.5, 180.47, -.4], [4.7, 180.26, -2.3], [5.82, 178.25, -1.4], [6.83, 174.39, .96], [6.68, 172.8, 2.44]],
  [1.12, [2.86, 179.35, -.35], [3.5, 179.1, -3.1], [4.65, 177.3, -2.39], [4.7, 175.63, -2.4]],
  [1.36, [-2, 185.69, 6.4], [-3.7, 187.6, 3.9], [-6.85, 184.04, 2.6], [-8.27, 181.18, 3.4]],
  [1.08, [1.1, 186.1, 9.3], [.17, 188.87, 5.86], [-1.6, 188.04, 4.41], [-4.1, 186.56, 3.97]],
];

function haircut() {
  let seed = 713;
  const next = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  const noise = () => next() * 2 - 1;
  const position = [], index = [], colors = [], coords = [], weight = [];
  const palette = [0x41281b, 0x48281d, 0x3a231b, 0x4e2e21, 0x291817, 0x603c27].map(c => new Color(c));
  const bark = () => palette[Math.floor(next() * palette.length)];
  function lock(points, breadth, high, shade, n = 7, fix = false) {
    const path = new CatmullRomCurve3(points, false, "catmullrom", .47);
    const row = breadth < .69 ? fine : comb, m = row.length;
    const angle = tau * next(), kink = next() * .28, base = position.length / 3;
    const a = V(), b = V(), p = V(), v = V(), top = V(), dir = V();
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      path.getPoint(t, p);
      path.getTangent(t, dir);
      if (fix) top.set(.08 * p.x, 0, -1);
      else top.subVectors(p, crown);
      if (j === 0) a.crossVectors(dir, top).normalize();
      else a.addScaledVector(dir, -a.dot(dir)).normalize();
      b.crossVectors(a, dir);
      const width = breadth * (.50 + .55 * sin(t * PI + .27)) * (1 - .98 * ease(t, .38, 1));
      const depth = high * (.65 + .42 * sin(t * PI)) * (1 - .975 * ease(t, .52, 1));
      for (let i = 0; i < m; i++) {
        const [across, rise] = row[i];
        const h = rise + kink * sin(t * 5 + angle) * across;
        v.copy(p).addScaledVector(a, width * across).addScaledVector(b, depth * h)
          .multiplyScalar(.001).sub(origin);
        position.push(v.x, v.y, v.z);
        const g = (.72 + .39 * t + .33 * h) * (.94 + .1 * sin(angle + 4 * i));
        colors.push(shade.r * g, shade.g * g, shade.b * g);
        coords.push(.5 * across + .5 + angle, t);
        weight.push(fix ? 0 : t * t * (.35 + .65 * min(1, high)));
        if (j < n) {
          const k = base + j * m + i, l = base + j * m + (i + 1) % m;
          index.push(k, l, k + m, k + m, l, l + m);
        }
      }
    }
  }

  // A double arch with a parted right brow. The gap follows the healed cut
  // in the face bake. Each group is tapered rather than drawn as a line.
  const brow = new Color(0x37231a);
  for (const side of [-1, 1]) {
    const levels = side === 1 ? [[1.49, 4.16], [4.58, 6.01]] : [[1.42, 6.11]];
    for (const [start, end] of levels) for (let i = 0; i < 4; i++) {
      const points = [];
      for (let j = 0; j < 5; j++) {
        const t = j / 4, x = start + (end - start) * t + .08 * noise();
        const y = 173.53 + .52 * sin((x - 1.8) * .82) + (side < 0 ? .29 : -.05)
          + .135 * (i - 1.5) * (1 - ease(x, 3.6, 6)) + .047 * noise();
        const z = -3.66 + .044 * x ** 2 + .00092 * x ** 4 - .115 * sin((x - 1.6) * .65);
        points.push(V(x * side, y, z));
      }
      lock(points, .139, .112, brow, 6, true);
    }
  }

  function scalp(angle, bend, out) {
    const s = sin(bend), v = V(sin(angle) * s, cos(bend), -cos(angle) * s);
    return v.multiply(V(9.48 + out, 12.9 + out, 11.79 + out)).add(crown);
  }
  for (const [count, layer, depth] of [[39, 1, .08], [32, .77, .94], [24, .57, .96], [13, .34, .7]]) {
    for (let i = 0; i < count; i++) {
      const a = tau * (i + noise() * .21) / count;
      const back = (.5 - .5 * cos(a));
      const end = layer * (1.28 + .895 * back ** 1.44 + .148 * noise());
      const sweep = sin(a) * .34 - .14;
      const points = [];
      for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        const b = end - (.61 - .04 * noise()) * (1 - t);
        const angle = a - sweep * (1 - t) + .074 * sin(a * 13.6 + t * 5.);
        const out = depth + (j ? .52 : -.61) + noise() * .25 + (j === 4 ? noise() * .86 : 0);
        points.push(scalp(angle, b, out));
      }
      lock(points, 1.12 + next() * .76, .46 + next() * .41, bark(), 6);
    }
  }
  // Leave the ear open, with a short sideburn in front and loose ends at
  // the nape. The back must read as a crop, not a second face under a cap.
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
    lock([V(k * 8.08, 177.1, 6.2), V(k * (8.89 + i * .15), 174.4, 4.1 + .46 * i),
      V(k * (8.35 - i * .12), 171.61, 3.62 + .56 * i),
      V(k * (7.32 + i * .08), 168.83 + noise() * 1.15, 4.14 + .58 * i)], .87, .46, bark(), 6);
  }
  for (const [width, ...points] of fringe) lock(points.map(q => V(...q)), width, .72 * width, bark(), 9);
  const coarse = index.length;
  // Individual stray wisps share the paths of the larger locks.
  for (const [w, ...path] of fringe) {
    for (const sign of [-1, 1]) {
      const points = path.map(([x, y, z], j) => V(x + sign * (w * .51 + .14 * noise()),
        y + .34 * noise() + .27, z - .4 + .23 * noise() - .59 * sin(PI * j / (path.length - 1))));
      lock(points, .185, .125, bark(), 8);
    }
  }
  for (let i = 0; i < 51; i++) {
    const a = next() * tau;
    const bend = .68 + next() * .68 + .32 * (.5 - .5 * cos(a));
    const points = [];
    for (let j = 0; j < 4; j++) {
      points.push(scalp(a + j * .076 * sin(2 * a - 1), bend + .148 * (j - 2),
        1.05 + .7 * sin(j * 1.2) + .56 * noise()));
    }
    lock(points, .11 + next() * .25, .28, bark(), 5);
  }

  const g = new BufferGeometry();
  g.setIndex(index);
  for (const [key, list, size] of [["position", position, 3], ["color", colors, 3], ["uv", coords, 2], ["free", weight, 1]])
    g.setAttribute(key, new BufferAttribute(new Float32Array(list), size));
  g.computeVertexNormals();
  return { geometry: g, coarse };
}

export function groomCap(g) {
  const { position: p, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y >= .17) {
      c.setXYZ(i, .021, .011, .008);
      p.setXYZ(i, x * .976, .174 + (y - .174) * .97, .008 + (z - .008) * .977);
    } else {
      // A low, folded neck cloth. Let the chin clear the front turn.
      const angle = atan2(x, .009 - z), fold = sin(y * 1350 + 1.8 * sin(2 * angle));
      const across = .90 + .044 * fold, g = c.getX(i) * (1 + .32 * fold);
      const front = max(0, cos(angle));
      const sag = .0047 * front * (1 - ease(y, .15, .159)) * (1 + .33 * sin(3 * angle));
      p.setXYZ(i, x * across, .1535 + .72 * (y - .158) + x * .16 - sag, .009 + (z - .009) * across - .58 * sag);
      c.setXYZ(i, g * .72, g * .225, g * .112);
    }
  }
  g.computeVertexNormals();
}

export function locks(bone) {
  const { geometry, coarse } = haircut();
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: .76, side: DoubleSide });
  const sway = { value: V() };
  m.onBeforeCompile = s => {
    s.uniforms.uHair = sway;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec2 vComb; attribute float free; uniform vec3 uHair;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed += free * uHair;
        vComb = uv;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vComb;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float strand = vComb.x * 85. + 2.1 * sin(vComb.y * 5. + vComb.x * 4.);
        float f = 1. - smoothstep(.8, 3., fwidth(strand));
        diffuseColor.rgb *= .94 + f * (.28 * cos(strand) + .17 * cos(strand * 1.53));`);
  };
  m.customProgramCacheKey = () => "thief-locks";
  const mesh = new Mesh(geometry, m), v = V();
  mesh.name = "locks";
  mesh.receiveShadow = true;
  mesh.userData.moves = true;
  mesh.onBeforeRender = (_r, _s, camera) => {
    const close = v.setFromMatrixPosition(mesh.matrixWorld).distanceToSquared(camera.position) < .36;
    geometry.setDrawRange(0, close ? geometry.index.count : coarse);
  };
  bone.add(mesh);
  let lastYaw = null, lastPitch;
  return {
    mesh,
    settle(dt, yaw, pitch) {
      if (lastYaw !== null && dt > 0) {
        const dy = yaw - lastYaw, lead = atan2(sin(dy), cos(dy));
        const f = (1 - exp(-dt * 14));
        const shift = d => max(-.00083, min(.00083, .00012 * d / dt));
        const hair = sway.value;
        hair.x += f * (shift(lead) - hair.x);
        hair.z += f * (shift(pitch - lastPitch) - hair.z);
      }
      lastYaw = yaw;
      lastPitch = pitch;
    },
  };
}
