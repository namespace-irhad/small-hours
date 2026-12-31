// A kit for the objects in the two places. Distances are in metres. Bevels
// catch the light at the height of a little hand. The stationary pieces of a
// prop are welded by finish once. No per-screw, per-rail or per-grain draws.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mix, random } from "../measure.js";
import { visibility } from "./scenery.js";

const up = new T.Vector3(0, 1, 0);

function bevel(w, h, d, r) {
  r = Math.min(0.45 * Math.min(w, h, d), r);
  if (r < 0.0001) return new T.BoxGeometry(w, h, d);
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
  const core = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const v = new T.Vector3(), u = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const edge = (a) => Math.abs(a) > 0.4 ? Math.sign(a) : 0;
    u.set(edge(v.x), edge(v.y), edge(v.z)).normalize();
    v.set(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)).multiply(core).addScaledVector(u, r);
    p.setXYZ(i, v.x, v.y, v.z);
    n.setXYZ(i, u.x, u.y, u.z);
  }
  return g;
}

// One small, tileable multiscale tarnish map for both places. Grain at three
// wavelengths and a fourth channel for the growth rings of the boards.
export function tarnish() {
  const n = 256, roll = random(73091);
  const texels = Uint8Array.from({ length: n * n }, () => 256 * roll());
  const field = (x, y, f) => {
    const a = x * f / n, b = y * f / n, i = a | 0, j = b | 0;
    const v = (s, t) => texels[(s % f) + n * (t % f)];
    const u = a - i, w = b - j, ease = (s) => s * s * (3 - 2 * s);
    return mix(mix(v(i, j), v(i + 1, j), ease(u)), mix(v(i, j + 1), v(i + 1, j + 1), ease(u)), ease(w));
  };
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = x + y * n;
    const broad = field(x, y, 4) * 0.49 + field(x, y, 8) * 0.27 + field(x, y, 16) * 0.16 + field(x, y, 32) * 0.08;
    const tight = field(x, y, 32) * 0.51 + field(x, y, 64) * 0.28 + field(x, y, 128) * 0.21;
    data[i * 4] = broad;
    data[i * 4 + 1] = tight;
    data[i * 4 + 2] = texels[i];
    data[i * 4 + 3] = 122 + 67 * Math.sin(y * Math.PI * 64 / n + 0.074 * broad + 0.01 * tight)
      + 31 * Math.cos(y * Math.PI * 166 / n + tight * 0.032 + broad * 0.113) + (texels[i] - 127) * 0.16;
  }
  const map = new T.DataTexture(data, n, n);
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

// Surface dirt and small cool/warm reflection cards. The kitchen's baked
// light belongs in the kitchen. The lacquer reflects this place's horizon.
function finish(m, map, sea, wood, scale, wear, furnace) {
  m.customProgramCacheKey = () => "away-finish-v1";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      pits: { value: map }, coast: { value: +sea }, furnace,
      patina: { value: new T.Vector3(scale, wear, +wood) },
    });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vAt, vSide;`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vAt = (modelMatrix * vec4(transformed, 1.)).xyz;
        vSide = normalize(mat3(modelMatrix) * normal);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vAt, vSide;
        uniform sampler2D pits;
        uniform vec3 patina;
        uniform float coast, furnace;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 at = vAt * patina.x;
        vec3 weights = pow(abs(vSide), vec3(6.));
        weights /= max(.001, dot(weights, vec3(1.)));
        vec4 mark = weights.x * texture2D(pits, at.zy)
          + weights.y * texture2D(pits, at.xz)
          + weights.z * texture2D(pits, at.xy);
        vec4 small = texture2D(pits, (at.xz + at.y * vec2(-.43, .92)) * 5.2);
        float stone = .94 * mark.r + .32 * mark.g + .24 * mark.b + .29 * small.g;
        float oak = .72 * mark.r + .36 * mark.g + .51 * mark.a + .24 * small.b;
        float damage = (mix(stone, oak, patina.z) - .87) * patina.y;
        float pore = smoothstep(.76, .91, small.g) * smoothstep(.5, .8, mark.r);
        diffuseColor.rgb *= clamp(1. + damage * 1.48 - .69 * pore, .28, 1.7);
        diffuseColor.rgb *= 1. - .33 * (1. - smoothstep(-.008, .049, vAt.y));
        diffuseColor.rgb += .013 * vec3(.61, .86, .83) * smoothstep(.59, .84, mark.r) * patina.y;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + damage * .29 + .26 * pore, .13, 1.);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 across = dFdx(-vViewPosition), along = dFdy(-vViewPosition);
        float h = (.4 * damage + .10 * (small.b - .5) - .17 * pore) / patina.x;
        vec3 a = cross(along, normal), b = cross(normal, across);
        float det = dot(across, a);
        // A sub-pixel edge can cover just one sample. Keep its original
        // normal if the screen derivatives vanish. NaNs spread through bloom.
        float slope = sign(det) / max(abs(det), 1e-11);
        normal = normalize(normal - slope * .00088 * (a * dFdx(h) + b * dFdy(h)));`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
        #ifdef RE_IndirectSpecular
          vec3 r = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          float sky = smoothstep(-.5, .55, r.y);
          vec3 high = mix(vec3(.106, .145, .216), vec3(.21, .52, .78), coast);
          vec3 low = mix(vec3(.058, .034, .041), vec3(.15, .2, .22), coast);
          float line = exp(-abs(r.y - .11) * 21.) + .52 * exp(-abs(r.y + .24) * 60.);
          float glare = pow(max(0., dot(r, normalize(vec3(-.24, .38, -.7)))), 42.);
          vec3 light = mix(low, high, sky) + high * (1.66 * line + 4.3 * glare * coast);
          if (coast < .5) {
            // Reflections of the pouring wheel and the two long rows of
            // crucibles. An open shutter changes what you see in a spoon.
            vec3 wheel = normalize(vec3(.25,2.36,-4.29) - vAt);
            float opening = max(0., dot(wheel, r));
            float heat = furnace * (7.23 * pow(opening, 52.) + 1.7 * pow(opening, 12.));
            float rail = exp(-abs(r.y -.16) * 31.) + .47 * exp(-abs(r.y -.61) * 55.);
            float columns = pow(abs(r.x), 2.) * (.5 + .5 * sin(r.z * 24. + vAt.z * .57));
            float trough = exp(-abs(r.y + .24) * 38.) * smoothstep(.24,.83,columns);
            heat += (2.38 * rail + 1.11 * trough) * (.12 + .88 * columns);
            light += vec3(1.,.53,.117) * heat;
          }
          radiance += light * (.24 + .69 * (1. - material.roughness));
        #endif`);
  };
}

export function workshop(sea) {
  const pieces = new Set();
  const own = (o) => { pieces.add(o); return o; };
  const map = own(tarnish());
  const furnace = { value: 1 };
  function metal(color, roughness = 0.58, metalness = 0, scale = 2.85, wear = 0.9, wood = false) {
    const m = own(new T.MeshStandardMaterial({ color, roughness, metalness }));
    finish(m, map, sea, wood, scale, wear, furnace);
    return m;
  }
  function bare(color, brightness = 1) {
    return own(new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(brightness) }));
  }
  function paper(texture, factor = 1) {
    own(texture);
    return own(new T.MeshStandardMaterial({ map: texture, color: new T.Color().setScalar(factor),
      emissive: new T.Color().setScalar(0.13), emissiveMap: texture, roughness: 0.74 }));
  }
  const mat = {
    brass: metal(0xc18c4a, 0.32, 0.8),
    edge: metal(0xfbd780, 0.23, 0.89, 3, 0.42),
    copper: metal(0xcb6135, 0.34, 0.79),
    black: metal(0x312c2f, 0.49, 0.61, 1.93),
    iron: metal(0x6d6257, 0.37, 0.72),
    silver: metal(0xe5ded2, 0.23, 0.86, 4.1, 0.4),
    rail: metal(0x7a8d96, 0.32, 0.69),
    wood: metal(0x875139, 0.81, 0.03, 1.87, 1.26, true),
    pine: metal(0xb77e50, 0.73, 0.02, 1.66, 1.34, true),
    oak: metal(0x452b20, 0.85, 0, 1.64, 1.22, true),
    red: metal(0xc72e1e, 0.68, 0.05, 4.2, 1.2, true),
    wick: metal(0xffbb64, 0.78),
    soot: metal(0x170f10, 0.86),
    linen: metal(0xb49464, 0.95, 0, 5, 1.08, true),
    light: bare(0xffc967, 4.7),
  };
  function group(parent, x = 0, y = 0, z = 0) {
    const o = new T.Group();
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function mesh(parent, geometry, material, x = 0, y = 0, z = 0, shade = true) {
    const o = new T.Mesh(own(geometry), material);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = shade;
    parent.add(o);
    return o;
  }
  const box = (o, m, x, y, z, w, h, d, r = 0) => mesh(o, bevel(w, h, d, r), m, x, y, z);
  const peg = (o, m, x, y, z, r, h, sides = 24, top = r) =>
    mesh(o, new T.CylinderGeometry(top, r, h, sides), m, x, y, z);
  const ring = (o, m, x, y, z, r, tube, count = 40, sides = 8) =>
    mesh(o, new T.TorusGeometry(r, tube, sides, count), m, x, y, z);
  const orb = (o, m, x, y, z, r, n = 18) =>
    mesh(o, new T.SphereGeometry(r, n, Math.max(5, n >> 1)), m, x, y, z);
  const turn = (o, m, x, y, z, points, n = 36) =>
    mesh(o, new T.LatheGeometry(points.map(([u, v]) => new T.Vector2(u, v)), n), m, x, y, z);
  function rod(o, m, a, b, radius, n = 8) {
    const v = new T.Vector3(...a), u = new T.Vector3(...b), h = v.distanceTo(u);
    const at = v.clone().lerp(u, 0.5);
    const it = peg(o, m, at.x, at.y, at.z, radius, h, n);
    it.quaternion.setFromUnitVectors(up, u.sub(v).normalize());
    return it;
  }
  function cord(o, m, path, radius = 0.002, steps = 16, sides = 6, closed = false) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)), closed);
    return mesh(o, new T.TubeGeometry(curve, steps, radius, sides, closed), m);
  }
  function batch(root, keep) {
    root.updateWorldMatrix(true, true);
    const by = new Map(), back = root.matrixWorld.clone().invert(), temp = new T.Matrix4();
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material, g = o.geometry;
      const list = by.get(m) ?? [];
      g.applyMatrix4(temp.multiplyMatrices(back, o.matrixWorld));
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
      list.push(g);
      by.set(m, list);
    });
    root.clear();
    for (const [m, list] of by) {
      const g = list.length > 1 ? mergeGeometries(list) : list[0];
      const o = mesh(root, g, m, 0, 0, 0, !m.isMeshBasicMaterial);
      if (keep) keep(o, list);
      if (list.length > 1) for (const geom of list) { geom.dispose(); pieces.delete(geom); }
    }
    return root;
  }
  function dispose() {
    for (const o of pieces) o.dispose();
    pieces.clear();
  }
  return { sea, mat, map, furnace, fixed: visibility(), own, metal, bare, paper, group, mesh,
    box, peg, ring, orb, rod, turn, cord, batch, dispose };
}
