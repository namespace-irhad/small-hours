// The crown, fringe and brows are combed in bind millimetres. One indexed
// mesh per actor. Finer wisps follow the skull but can flex at their tips.
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide,
  Mesh, MeshStandardMaterial, Vector3,
} from "three";
import { AT } from "../figure/rest.js";
import { brows } from "./brows.js";
import { ease } from "./pattern.js";

const { sin, cos, PI, exp, atan2, max, min } = Math;
const tau = PI * 2;
const V = (...p) => new Vector3(...p);
const origin = V(...AT.head);
const crown = V(0, 173.9, 8.3);
const comb = [
  // Flattened locks roll over the temples. Soft outer arc, hidden root.
  [-1, -.16], [-.79, .565], [-.445, .876], [.063, 1],
  [.39, .82], [.765, .63], [1, -.044], [.09, -.57],
];
const fine = [[-1, -.25], [-.37, .59], [.47, .84], [1, -.17], [0, -.52]];
// A high part over the scar, with the longer hair breaking left into
// separate curls. Roots enter at a tangent to the head. The last point
// of each curve is free to lift on the turn.
const fringe = [
  [1.21, [4, 182.7, 6.2], [4.26, 184, 3.76], [3.54, 184.1, 1.46], [1.82, 183.19, -.96],
    [-.57, 181.65, -2.87], [-3.2, 179.4, -3.42], [-4.71, 176.2, -2.08]],
  [1.6, [3.8, 182.1, 4.1], [3.98, 182.22, 1.5], [3.3, 181.76, -1.04],
    [1.93, 180.7, -3.11], [-.22, 179.34, -4.28], [-2.69, 178.82, -3.67], [-4.91, 177.1, -2.52]],
  [1.17, [3.63, 180.3, 2.21], [3.49, 180.27, -.37], [2.88, 179.48, -2.33],
    [1.65, 178.35, -3.36], [.21, 177.98, -4.16], [-.71, 176.84, -4.24], [-.48, 175.42, -3.72]],
  [1.09, [3.93, 178.5, .19], [3.73, 178.56, -1.11], [2.66, 177.84, -3.2], [1.49, 176.8, -3.86], [1.08, 175.27, -3.69]],
  [.76, [2.3, 180.1, -1.2], [1.97, 179.04, -3.28], [-.56, 177.41, -4.11],
    [-2.73, 176.99, -3.78], [-3.27, 176.06, -3.48], [-2.97, 174.74, -3.59]],
  [1.62, [1.78, 183.77, 3.7], [-1.71, 184.74, 1.88], [-4.52, 182.77, .1], [-6.35, 180.41, .03], [-6.94, 177.43, 1.06], [-6.7, 175.62, .62]],
  [1.56, [.57, 183.64, 4.09], [-1.36, 183.86, .76], [-3.62, 181.51, -2.47],
    [-5.6, 179.42, -2.02], [-7.84, 176.72, .98], [-8.1, 174.73, 3.75]],
  [1.15, [4.43, 181.01, 5.36], [5.86, 181.22, 2.81], [7.41, 179.26, 1.34], [8.48, 176.66, 2.52], [9.33, 174.88, 4.36]],
  [1.21, [3.87, 181.16, 3.13], [4.8, 180.13, .29], [5.79, 178.72, -.88],
    [6.52, 177.01, -.41], [7.23, 174.63, 1.39], [7.13, 172.19, 2.87]],
  [.86, [4.38, 180., 2.35], [4.05, 179.69, -.84], [4.51, 178.02, -2.27], [5.96, 176.16, -1.37], [6.49, 174.73, -.13]],
  [1.25, [1.9, 185.6, 7.1], [.13, 186.98, 5.2], [-2.85, 186.43, 3.9], [-5.9, 183.76, 2.32], [-8.14, 181.56, 3.6]],
  [.89, [1.4, 185.68, 9.3], [-.21, 187.93, 7.86], [-2.12, 188.03, 5.92], [-3.17, 187.51, 4.24], [-4.62, 186.31, 4.68]],
];

function haircut(head) {
  let seed = 713;
  const next = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  const noise = () => next() * 2 - 1;
  const position = [], index = [], colors = [], coords = [], weight = [], lift = [], loose = [], bias = [];
  const palette = [0x2f1b16, 0x3f2319, 0x311c16, 0x432416, 0x2b1915, 0x492a1b].map(c => new Color(c));
  const bark = () => palette[Math.floor(next() * palette.length)];
  function lock(points, breadth, high, shade, n = 7, fix = null, detail = 0) {
    const path = new CatmullRomCurve3(points, false, "catmullrom", .47);
    const row = breadth < .69 ? fine : comb, m = row.length;
    const angle = tau * next(), kink = next() * .22, base = position.length / 3;
    const a = V(), b = V(), p = V(), v = V(), top = V(), dir = V();
    const layers = Array.from({ length: detail }, (_, k) => ({
      u: ((k + .26 + .49 * next()) / detail) * 1.91 - .96,
      stray: .135 + .14 * next(), points: [], phase: next() * tau,
    }));
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      path.getPoint(t, p);
      path.getTangent(t, dir);
      if (fix) top.set(.08 * p.x, 0, -1);
      else top.subVectors(p, crown);
      if (j === 0) a.crossVectors(dir, top).normalize();
      else a.addScaledVector(dir, -a.dot(dir)).normalize();
      b.crossVectors(a, dir);
      const width = breadth * (.165 + .91 * sin(t * PI + .13)) * (1 - .985 * ease(t, .53, 1));
      const depth = high * (.16 + .92 * sin(t * PI)) * (1 - .975 * ease(t, .57, 1));
      const raised = fix ? fix(p.x, p.y)[1] : 0;
      if (j % 2 === 0 || j === n) {
        for (const line of layers) {
          // Break the long specular bands up with a few separate tufts
          // rising from each lock. Keep the ends fine against the lamp.
          const u = line.u + .137 * sin(t * 6 + line.phase);
          const h = Math.sqrt(max(.11, 1 - u * u)) + kink * sin(t * 5 + angle) * u;
          line.points.push(p.clone().addScaledVector(a, width * u + .68 * t * t * u)
            .addScaledVector(b, h * depth + line.stray * sin(PI * t * .92))
            .addScaledVector(dir, t * t * (.38 + .88 * cos(line.phase))));
        }
      }
      for (let i = 0; i < m; i++) {
        const [across, rise] = row[i];
        const h = rise + kink * sin(t * 5 + angle) * across;
        v.copy(p).addScaledVector(a, width * across).addScaledVector(b, depth * h)
          .multiplyScalar(.001).sub(origin);
        position.push(v.x, v.y, v.z);
        const g = (.48 + .52 * t + .195 * h) * (.98 + .081 * sin(angle + 4 * i));
        colors.push(shade.r * g, shade.g * g, shade.b * g);
        coords.push(.5 * across + .5 + angle, t);
        // Fine fibres share some shading with the larger volume.
        // This keeps the swept area legible beyond the strand scale.
        bias.push(fix ? 0 : breadth < .36 ? .78 : .56);
        lift.push(raised);
        weight.push(fix ? 0 : t * t * (.35 + .65 * min(1, high)));
        if (j < n) {
          const k = base + j * m + i, l = base + j * m + (i + 1) % m;
          index.push(k, l, k + m, k + m, l, l + m);
        }
      }
    }
    loose.push(...layers);
  }

  brows(head, lock, noise, new Color(0x321d15));

  function scalp(angle, bend, out) {
    const s = sin(bend), v = V(sin(angle) * s, cos(bend), -cos(angle) * s);
    return v.multiply(V(9.48 + out, 12.9 + out, 11.79 + out)).add(crown);
  }
  for (const [count, layer, depth] of [[38, 1, .07], [30, .77, .82], [23, .57, .81], [12, .34, .61]]) {
    for (let i = 0; i < count; i++) {
      const a = tau * (i + noise() * .21) / count;
      const back = (.5 - .5 * cos(a));
      const end = layer * (1.34 + .86 * back ** 1.44 + .093 * noise());
      const sweep = sin(a) * .41 - .225;
      const points = [];
      for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        const b = end - (.715 - .038 * noise()) * (1 - t);
        const angle = a - sweep * (1 - t) + .061 * sin(a * 11.6 + t * 5.);
        const out = depth + (j ? .61 : -.48) + noise() * .17 + (j === 4 ? noise() * .65 : 0);
        points.push(scalp(angle, b, out));
      }
      lock(points, 1.06 + next() * .715, .37 + next() * .34, bark(), 7, null, i % 2 === 0 ? 1 : 0);
    }
  }
  // Leave the ear open, with a short sideburn in front and loose ends at
  // the nape. The back must read as a crop, not a second face under a cap.
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
    lock([V(k * 8.08, 177.1, 6.2), V(k * (8.89 + i * .15), 174.4, 4.1 + .46 * i),
      V(k * (8.35 - i * .12), 171.61, 3.62 + .56 * i),
      V(k * (7.32 + i * .08), 168.83 + noise() * 1.15, 4.14 + .58 * i)], .84, .36, bark(), 6, null, 2);
  }
  for (const [width, ...points] of fringe) lock(points.map(q => V(...q)), width * .845, .476 * width, bark(), 12, null, 6);
  const coarse = index.length;
  for (const { points, phase } of loose) {
    const shade = bark().clone().multiplyScalar(1.04 + .24 * sin(phase));
    lock(points, .045 + next() * .112, .077, shade, points.length + 1);
  }
  // Individual stray wisps share the paths of the larger locks.
  for (const [w, ...path] of fringe) {
    for (const sign of [-1, 1]) {
      const points = path.map(([x, y, z], j) => V(x + sign * (w * .51 + .14 * noise()),
        y + .34 * noise() + .27, z - .4 + .23 * noise() - .59 * sin(PI * j / (path.length - 1))));
      lock(points, .098, .086, bark(), 8);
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
    lock(points, .067 + next() * .119, .144, bark(), 6);
  }

  const g = new BufferGeometry();
  g.setIndex(index);
  for (const [key, list, size] of [["position", position, 3], ["color", colors, 3], ["uv", coords, 2], ["free", weight, 1], ["lift", lift, 1]])
    g.setAttribute(key, new BufferAttribute(new Float32Array(list), size));
  g.computeVertexNormals();
  const normal = g.attributes.normal;
  const p = V(), n = V(), radii = V(1 / 96, 1 / 166, 1 / 139);
  for (let i = 0; i < normal.count; i++) {
    if (!bias[i]) continue;
    n.fromBufferAttribute(normal, i);
    p.fromBufferAttribute(g.attributes.position, i).add(origin).multiplyScalar(1000)
      .sub(crown).multiply(radii).normalize();
    n.lerp(p, bias[i]).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return { geometry: g, coarse };
}

export function locks(bone, head, mood) {
  const { geometry, coarse } = haircut(head);
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: .73, side: DoubleSide });
  const sway = { value: V() };
  m.onBeforeCompile = s => {
    s.uniforms.uHair = sway;
    s.uniforms.uMood = mood;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec2 vComb;
        attribute float free, lift;
        uniform vec3 uHair, uMood;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed += free * uHair;
        transformed.y += lift * uMood.x;
        vComb = uv;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vComb;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float strand = vComb.x * 95. + 2.2 * sin(vComb.y * 5. + vComb.x * 4.);
        float f = 1. - smoothstep(1.7, 5.1, fwidth(strand));
        float fine = .19 * cos(strand) + .147 * cos(strand * 1.53);
        float band = .113 * sin(strand * .407) * (1. - smoothstep(4., 9., fwidth(strand)));
        diffuseColor.rgb *= .92 + band + f * fine;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(.724 + band * .29 + .159 * f * fine + .044 * sin(vComb.y * 4.1), .51, .91);`);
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
