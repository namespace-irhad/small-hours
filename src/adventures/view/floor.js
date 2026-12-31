// The colour and the danger come from one model. Wet ground is sampled from
// brine(). Each shadow below a hoist is the capsule used by shadowWays().
// A control only repaints a few strips. No scene reads or GPU queries.
import * as T from "three";
import { RATE, clamp, random, remaining } from "../measure.js";
import { brine } from "../places/sea.js";
import { waterfront, windowLight } from "./tide.js";

function weather(n, bounds) {
  const data = new Uint8Array(n * n * 4), roll = random(285);
  const cols = 40, cells = Array.from({ length: cols * cols }, (_, i) => [
    (i % cols) + 0.12 + 0.76 * roll(), (i / cols | 0) + 0.12 + 0.76 * roll(), 75 + 148 * roll(),
  ]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * 2 / n - 1) * bounds.x, z = ((j + 0.5) * 2 / n - 1) * bounds.z;
    const px = 2 + (i + 0.5) * (cols - 4) / n + Math.sin(z * 31 + Math.sin(x * 17)) * 0.065;
    const pz = 2 + (j + 0.5) * (cols - 4) / n + Math.sin(x * 41) * 0.051;
    let a = 100, b = 100, dye = 0;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
      const cell = cells[(px | 0) + u + ((pz | 0) + v) * cols];
      if (!cell) continue;
      const d = (cell[0] - px) ** 2 + (cell[1] - pz) ** 2;
      if (d < a) { b = a; a = d; dye = cell[2]; }
      else if (d < b) b = d;
    }
    const k = (i + n * j) * 4;
    data[k] = Math.round(clamp(0.5 + brine(x, z) * 11) * 255);
    data[k + 1] = Math.round(clamp((Math.sqrt(b) - Math.sqrt(a)) * 2.15) * 255);
    data[k + 2] = dye;
    data[k + 3] = 255;
  }
  return data;
}

// Soft contact at the foot of a solid. Run once per departure, only on the
// small neighbourhood of its base. Cylinders leave a curved print.
function bake(level, data, n) {
  const { x: w, z: d } = level.bounds;
  const start = (a, b) => Math.max(0, Math.floor(n * (a / b + 1) * 0.5));
  for (const b of level.boxes) {
    if (!b.active || b.min[1] > 0.24) continue;
    const pad = Math.min(0.23, b.max[1] * 0.48 + 0.028);
    const strength = 0.55 * clamp(1 - b.min[1] * 2) * clamp(0.44 + b.max[1] * 4);
    const v = Math.min(n, start(b.max[2] + pad, d) + 1), u = Math.min(n, start(b.max[0] + pad, w) + 1);
    for (let j = start(b.min[2] - pad, d); j < v; j++) for (let i = start(b.min[0] - pad, w); i < u; i++) {
      const x = ((i + 0.5) * 2 / n - 1) * w, z = ((j + 0.5) * 2 / n - 1) * d;
      const r = b.radius ? Math.hypot(x - b.x, z - b.z) - b.radius :
        Math.hypot(x - clamp(x, b.min[0], b.max[0]), z - clamp(z, b.min[2], b.max[2]));
      const s = 1 - strength * (1 - clamp(r / pad)) ** 3;
      const k = (i + n * j) * 4 + 3;
      data[k] = Math.min(data[k], 255 * s);
    }
  }
}

export function shadows(n, bounds, list) {
  const data = new Uint8Array(n * n * 4), { x: w, z: d } = bounds;
  const u = (x) => Math.floor(n * (x / w + 1) * 0.5);
  const v = (z) => Math.floor(n * (z / d + 1) * 0.5);
  let before = -1;
  function paint() {
    let pattern = 0;
    for (const e of list) pattern = (pattern << 2) | (e.live ? 2 : e.on ? 1 : 0);
    if (pattern === before) return false;
    before = pattern;
    for (let k = 0; k < data.length; k += 4) data[k] = data[k + 1] = data[k + 2] = 0;
    for (const e of list) {
      if (!e.on && !e.control) continue;
      const pad = e.width + 0.063, x1 = e.x + e.dx, z1 = e.z + e.dz;
      const right = Math.min(n - 1, u(Math.max(e.x, x1) + pad));
      const top = Math.min(n - 1, v(Math.max(e.z, z1) + pad));
      const left = Math.max(0, u(Math.min(e.x, x1) - pad));
      for (let j = Math.max(0, v(Math.min(e.z, z1) - pad)); j <= top; j++) for (let i = left; i <= right; i++) {
        const x = ((i + 0.5) * 2 / n - 1) * w - e.x, z = ((j + 0.5) * 2 / n - 1) * d - e.z;
        const t = clamp((x * e.dx + z * e.dz) / (e.length * e.length));
        const gap = e.width - Math.sqrt((x - t * e.dx) ** 2 + (z - t * e.dz) ** 2);
        const a = Math.round(clamp(0.5 + gap * 10) * 255), k = (i + j * n) * 4;
        const channel = e.live ? 0 : e.on ? 1 : 2;
        data[k + channel] = Math.max(data[k + channel], a);
      }
    }
    return true;
  }
  return { data, paint };
}

const salt = `
  float stain = field.r + .26 * (fine.r - .5) + .14 * (fibre.g - .5);
  float edge = smoothstep(.25, .78, stain);
  float wet = smoothstep(.4, .60, stain);
  float grains = .22 * fine.b + .34 * stone.g + .24 * fibre.g + .20 * fine.r;
  float white = .44 + .91 * grains + .47 * (field.b - .43) + .62 * (stone.r - .48);
  float ridge = field.g + .16 * (fine.g - .5) + .052 * (fibre.b - .5);
  float split = (1. - smoothstep(.055, .28, ridge)) * smoothstep(.19, .59, stone.r);
  float crack = 1. - smoothstep(.018, .134, ridge);
  float fizz = smoothstep(.53, .79, fine.r + .37 * (fibre.g - .5)) * split;
  float heel = (1. - smoothstep(.042,.172,distance(weight.xy, vWay.xz))) * weight.z;
  float splinter = (1. - smoothstep(.041, .24, ridge)) * heel;
  vec3 bed = vec3(.96, .925, .863) * white * (1. - .58 * crack - .28 * split);
  bed *= 1. - .83 * splinter;
  vec3 water = mix(vec3(.002,.021,.043), vec3(.085,.228,.209), grains + .31 * (stone.r - .5));
  water *= (.61 + .37 * field.g + .16 * field.b) * (1. - .7 * crack);
  float foam = (1. - abs(2. * edge - 1.)) * (.37 + 1.37 * fibre.b);
  vec3 frost = vec3(.47,.66,.58) * (foam + fizz * .83);
  diffuseColor.rgb = mix(bed, water, wet) + frost + .17 * vec3(.73,.77,.75) * (1. - edge) * split;
  diffuseColor.rgb *= field.a;
  float grit = (.3 * stone.g + .42 * fine.g + .24 * fibre.b) * mix(.0031, .00079, wet);
  float relief = grit + (.38 * field.g - .45 * crack - .6 * split) * mix(.0028, .00076, wet);
  relief += .0016 * (foam + fizz) - .0015 * edge - .0014 * splinter;
  float polish = mix(.74, .29, wet) + (stone.r - .61) * .24 + .21 * split;`;

const ash = `
  float mark = max(field.r, field.g);
  float edge = smoothstep(.31, .69, mark);
  float live = smoothstep(.39, .60, field.r);
  float seam = smoothstep(.01, .98, field.b) * (1. - edge);
  float inner = smoothstep(.62, .96, mark);
  float grains = fine.b * .36 + stone.g * .34 + fibre.g * .30;
  vec2 grid = abs(fract((vWay.xz + vec2(.11, .315)) / vec2(.431, .52)) - .5);
  float plate = smoothstep(.476, .5, max(grid.x, grid.y));
  vec3 alloy = mix(vec3(.126, .087, .063), vec3(.36, .278, .185), grains + .26 * (stone.r - .5));
  alloy *= 1. - .7 * plate;
  vec3 hidden = vec3(.057, .062, .082) * (grains * .93 + .57);
  diffuseColor.rgb = mix(alloy, hidden * (1. - live * .92), edge) * field.a;
  diffuseColor.rgb *= 1. + 1.25 * seam;
  float relief = (.43 * stone.g + .39 * fine.g + .38 * fibre.b) * .0019 - .0018 * plate;
  float polish = .64 + .22 * (fine.r - .5) + .13 * edge;`;

const waterlight = `
  vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
  vec3 skyRay = inverseTransformDirection(reflect(-normalize(vViewPosition), nonPerturbedNormal), viewMatrix);
  float breeze = texture2D(pits, vWay.xz * vec2(.36,2.7) + vec2(-.008,.039) * t).r;
  float moon = pow(max(0., dot(r, normalize(vec3(-.512, .545, -.83)))), 124.);
  float glint = smoothstep(.66, .97, fine.b) * smoothstep(.63, .89, fibre.b);
  totalEmissiveRadiance += vec3(.68,1.19,1.49) * (glint * (.4 + .8 * breeze) + moon * .59 * wet);
  // Broken reflections under a skin of water. Use the wall of water's
  // actual plane and camera position. Preserve a clear wet/dry distinction.
  vec3 ray = mix(skyRay, r, .052);
  ray.y += .042 * (breeze - .5) + .021 * (fine.r - .5);
  vec3 planeNormal = vec3(.06495,0.,.99789);
  float acrossSea = -dot(ray, planeNormal);
  float reach = dot(vWay + vec3(0.,0.,9.45),planeNormal) / max(.12,acrossSea);
  vec2 far = vWay.xy + ray.xy * reach;
  float wash = smoothstep(.004,.083,ray.y) * (1. - smoothstep(4.6,6.8,far.y)) * smoothstep(.33,.94,acrossSea);
  vec3 windows = warmWindows(textureLod(houses, townUV(far), 3.45).rgb);
  float film = wet * field.a * (1. - .6 * split) * (.46 + .85 * breeze);
  totalEmissiveRadiance += (vec3(.003,.016,.021) + vec3(.017,.054,.069) * wash + windows * .38 * wash) * film;
  totalEmissiveRadiance += (.25 + .74 * wet) * vec3(.018,.128,.213) * splinter;
  if (tide > 0.) {
    float outwards = distance(vWay.xz, tap.xy);
    float front = outwards - 1.59 * tap.z;
    float spread = smoothstep(.04, .31, tap.z) * smoothstep(.0,.11,tide);
    float lap = max(0., 1. - abs(front + .23 * (stone.r - .5)) * 3.4);
    float crest = .7 + .3 * sin(21. * front + 3.1 * stone.r);
    float wave = .5 + .5 * sin(outwards * 34. - 8. * t + stone.r * 2. + 1.13 * fine.g);
    float lace = smoothstep(.74,.96, wave) * (.28 + fine.r) * (.54 + fibre.g);
    float bubble = (.42 + .81 * fibre.g) * (1. - smoothstep(.01,.29,outwards));
    totalEmissiveRadiance += vec3(.39,.94,.86) * (.17 + .96 * crest) * lap * (stone.r + .4);
    totalEmissiveRadiance += vec3(.061,.155,.214) * spread * (.58 + .69 * lace + 4.8 * bubble);
  }`;

const soot = `
  float rim = (1. - smoothstep(.07, .38, abs(field.r - .5))) * .65;
  float spark = smoothstep(.7, .94, fibre.b) * (.6 + .4 * sin(t * 4. + 73. * stone.r));
  totalEmissiveRadiance += vec3(.91, .161, .033) * (rim * (.31 + .83 * grains) + spark * live * .42);
  totalEmissiveRadiance += vec3(1., .65, .18) * seam * (1.06 + .53 * stone.r);
  totalEmissiveRadiance += vec3(.018, .033, .058) * edge * (1. - live);
  totalEmissiveRadiance += vec3(.13, .066, .021) * (1. - edge) * field.a;`;

export function makeFloor(kit, root, g) {
  const { sea } = kit;
  const n = 512, bounds = g.level.bounds, field = sea ? null : shadows(n, bounds, g.threat.ways.list);
  field?.paint();
  const data = sea ? weather(n, bounds) : field.data;
  bake(g.level, data, n);
  const world = kit.own(new T.DataTexture(data, n, n));
  world.minFilter = T.LinearMipmapLinearFilter;
  world.magFilter = T.LinearFilter;
  world.generateMipmaps = true;
  world.needsUpdate = true;
  const at = { value: 0 }, tide = { value: 0 };
  const tap = { value: new T.Vector3() }, weight = { value: new T.Vector3() };
  const wheel = sea && g.level.controls.find((c) => c.action === "wash");
  const m = kit.own(new T.MeshStandardMaterial({ metalness: sea ? 0.07 : 0.26, roughness: 0.8 }));
  m.customProgramCacheKey = () => sea ? "salt-bed" : "ash-yard";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      pits: { value: kit.map }, site: { value: world }, t: at, tide, tap, weight,
      span: { value: new T.Vector2(bounds.x, bounds.z) },
      houses: { value: sea ? waterfront(kit) : null },
    });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      varying vec3 vWay;`).replace("#include <begin_vertex>", `#include <begin_vertex>
      vWay = position;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vWay;
        uniform sampler2D site, pits;
        uniform float t, tide;
        uniform vec2 span;
        ${sea ? "uniform sampler2D houses; uniform vec3 tap, weight;" + windowLight : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec4 field = texture2D(site, .5 + .5 * vWay.xz / span);
        vec4 stone = texture2D(pits, vWay.xz * .86);
        vec4 fine = texture2D(pits, vWay.xz * 4.4);
        vec4 fibre = texture2D(pits, vWay.xz * 9.6);
        ${sea ? salt : ash}`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(polish, .11, .98);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 across = dFdx(-vViewPosition), along = dFdy(-vViewPosition);
        vec3 a = cross(along, normal), b = cross(normal, across);
        float det = dot(across, a);
        float slope = sign(det) / max(abs(det), 1e-11);
        normal = normalize(normal - slope * (a * dFdx(relief) + b * dFdy(relief)));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        ${sea ? waterlight : soot}`);
  };
  const ground = kit.mesh(root, new T.PlaneGeometry(bounds.x * 2.04, bounds.z * 2.04).rotateX(-Math.PI / 2), m);
  ground.castShadow = false;
  return () => {
    at.value = g.night.clock;
    if (sea) {
      tide.value = remaining(g, "sluice");
      tap.value.set(wheel.x - .044, wheel.z + .412, (g.tick - g.threat.washAt) / RATE);
      weight.value.set(g.player.x, g.player.z, +g.threat.broke);
    }
    if (field?.paint()) world.needsUpdate = true;
  };
}
