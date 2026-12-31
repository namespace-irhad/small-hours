// The colour and the danger come from one model. Wet ground is sampled from
// brine(). Each shadow below a hoist is the capsule used by shadowWays().
// A control only repaints a few strips. No scene reads or GPU queries.
import * as T from "three";
import { RATE, clamp, random, remaining } from "../measure.js";
import { brine } from "../places/sea.js";
import { bearings } from "../places/foundry.js";
import { shadedAt } from "../shadows.js";
import { waterfront, tideImage, flood } from "./tide.js";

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
    for (const e of list) pattern = pattern * 4 + (e.live ? 2 : e.on ? 1 : e.cut ? 3 : 0);
    if (pattern === before) return false;
    before = pattern;
    for (let k = 0; k < data.length; k += 4) data[k] = data[k + 1] = data[k + 2] = 0;
    for (const e of list) {
      if (!e.on && !e.cut) continue;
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

// Let the same marks, plate joints and bolt heads run through shadow and
// light. A connected strip carries a thin, broken line of glowing filings.
// The network decides the outline. Surface erosion moves it by at most 3 mm.
const ash = `
  vec2 yard = vWay.xz;
  float score = texture2D(pits, yard * vec2(1.4, .43)).a;
  float grains = .33 * fine.b + .28 * stone.g + .21 * fibre.g + .18 * fine.r;
  vec2 tiles = (yard + vec2(.193,.214)) / vec2(.469,.551);
  tiles.x += step(1.,mod(floor(tiles.y),2.)) * .5;
  vec2 corner = abs(fract(tiles) - .5) * vec2(.469,.551);
  vec2 rim = vec2(.2345,.2755) - corner;
  float plate = min(rim.x, rim.y);
  float notch = max(abs(.2345 - corner.x - .031), abs(.2755 - corner.y - .031));
  float join = 1. - smoothstep(.002,.0057,plate);
  float seamEdge = 1. - smoothstep(.0035,.017,plate);
  float bevel = (1. - smoothstep(.0054,.0111,plate)) * (1. - join);
  float bolt = 1. - smoothstep(.006,.0096,notch);
  float collar = 1. - smoothstep(.0009,.0028,abs(notch - .0096));
  float boltSlot = 1. - smoothstep(.00065,.0017,abs((rim.x - rim.y) * .71));
  float lock = bolt * (1. - .85 * boltSlot);
  float ash = smoothstep(.39,.75,.71 * stone.r + .29 * fine.r) * (.34 + .63 * fibre.b);
  float grit = mix(.41,.86,grains) + .33 * stone.r + .23 * (score - .48);
  float flake = smoothstep(.66, .91, fine.g + .27 * (fibre.r - .5));
  vec3 alloy = mix(vec3(.17,.156,.143), vec3(.389,.351,.257), ash) * grit;
  alloy *= 1. - .83 * join - .13 * seamEdge + .25 * bevel - .53 * collar;
  alloy += vec3(.38,.217,.087) * lock * (grains + .4);
  alloy += vec3(.055,.028,.009) * flake;

  float erosion = .036 * (stone.g - .5) + .018 * (fine.g - .5) + .005 * (fibre.b - .5);
  float mark = max(field.r, field.g);
  float penumbra = .11 + min(.139, .5 * fwidth(mark));
  float edge = smoothstep(.5 - penumbra, .5 + penumbra, mark + erosion);
  float live = smoothstep(.37,.63,field.r + erosion);
  float seam = smoothstep(.01,.82,field.b) * (1. - edge);
  float cold = max(0., edge - live);
  vec3 scaleAsh = vec3(.032,.046,.082) * (.28 + grains + .52 * stone.r) * (1. - .62 * join);
  vec3 black = mix(.32 * alloy, scaleAsh, .68) * (1. - live * .82);
  diffuseColor.rgb = mix(alloy, black, edge) * field.a;
  float relief = (.41 * stone.g + .33 * fine.g + .16 * fibre.b) * .00147;
  relief += .00027 * score - .0032 * join - .0012 * seamEdge + .00085 * bevel;
  relief += .0014 * lock - .0017 * collar - .00038 * flake;
  float polish = .37 + .3 * ash + .15 * grains - .17 * lock + .14 * edge;`;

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
  vec2 shoreUV = harbour(far);
  vec3 windows = throughDoor(warmWindows(textureLod(houses, shoreUV, 3.45).rgb),shoreUV,breeze);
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
  vec2 fall = vWay.xz + vec2(.09 * stone.r, .043 * fine.g);
  float spark = smoothstep(.76,.89, fibre.g + .29 * (fine.b - .5));
  float coal = smoothstep(.45,.89,.69 * fine.g + .31 * fibre.b);
  float ashHot = field.r + erosion;
  float distanceToHeat = abs(ashHot - .5);
  float thickness = .036 + min(.102,.43 * fwidth(ashHot));
  float ember = 1. - smoothstep(.008, thickness + .035, distanceToHeat);
  float loose = 1. - smoothstep(.04, .32, distanceToHeat);
  float flicker = .77 + .23 * sin(2. * t + 31. * stone.r + 13. * fine.r);
  float gap = length(weight.xy - vWay.xz);
  float close = (1. - smoothstep(.05,.74,gap)) * weight.z;
  float wave = .5 + .5 * cos(gap * 56. - 18. * t);
  float fire = (.14 + 2.3 * coal + .52 * grains) * (.77 + .21 * flicker);
  float licks = (.37 + .63 * stone.r) * (1. + close * (1.62 + 2.2 * wave));
  totalEmissiveRadiance += vec3(1.42,.244,.013) * licks *
    (ember * fire + loose * (.072 + .35 * coal + .74 * spark));
  totalEmissiveRadiance += vec3(.44,.125,.022) * spark * live * (.19 + .36 * flicker + close);
  totalEmissiveRadiance += vec3(.004,.008,.023) * live * grit * (1. - .72 * join);
  totalEmissiveRadiance += vec3(.016,.045,.094) * cold * grit * (1. - .67 * join);
  float rimCold = (1. - smoothstep(.011,.094,abs(field.g - .49))) * (1. - live);
  totalEmissiveRadiance += vec3(.048,.13,.197) * rimCold * (.23 + .76 * coal);
  // On the last turns of the ratchet, the edges pull up into little
  // teeth. Save the continuous red-hot wire for a real connection.
  if (ratchet.x > 0. && vWay.x < ratchet.y) {
    float teeth = smoothstep(.41,.85,cos(87.*(vWay.x + vWay.z) + .81*stone.g));
    float rim = (1.-smoothstep(.023,.16,abs(field.g-.535))) * (1.-live);
    totalEmissiveRadiance += vec3(1.51,.86,.181)*teeth*rim*(.45+coal)*ratchet.x;
  }
  // A split beam crosses both tracks. The two hot stripes and a pale
  // landing spot show which lengths of shade have actually been cut.
  float slats = .65 + .35 * cos(81. * yard.x + 29. * yard.y + .31 * fine.r);
  float shutter = .31 + .47 * smoothstep(.14,.29,slats) + .24 * slats;
  totalEmissiveRadiance += vec3(1.7,.84,.159) * seam * (.72 + .41 * grains) * shutter * (1. - .7 * join);
  vec3 spec = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
  vec3 furnace = normalize(vec3(.25 - vWay.x,2.36,-4.29 - vWay.z));
  float gold = pow(max(0.,dot(spec,furnace)),44.);
  float barLight = .63 + .37 * sin(13. * fall.y - 5.1 * fall.x + 3.17 * stone.r);
  totalEmissiveRadiance += (vec3(.17,.079,.016) * (.59 + .45 * barLight) * grit + vec3(1.31,.797,.204) * gold)
    * (1. - edge) * field.a * (1. - .8 * join - .15 * seamEdge);`;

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
  const at = { value: 0 }, tide = { value: 0 }, ratchet = { value: new T.Vector2() };
  const tap = { value: new T.Vector3() }, weight = { value: new T.Vector3() };
  const wheel = sea && g.level.controls.find((c) => c.action === "wash");
  const m = kit.own(new T.MeshStandardMaterial({ metalness: sea ? 0.07 : 0.26, roughness: 0.8 }));
  m.customProgramCacheKey = () => sea ? "salt-bed" : "ash-yard";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      pits: { value: kit.map }, site: { value: world }, t: at, tide, tap, weight, ratchet,
      span: { value: new T.Vector2(bounds.x, bounds.z) },
      houses: { value: sea ? waterfront(kit) : null }, flood: sea ? flood(kit) : { value: null },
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
        uniform vec3 weight;
        ${sea ? "uniform sampler2D houses; uniform vec3 tap;" + tideImage : "uniform vec2 ratchet;"}`)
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
    if (!sea) s.fragmentShader = s.fragmentShader.replace("#include <aomap_fragment>", `#include <aomap_fragment>
        // The draw light may still reach his hands, but not the ash under
        // the hoist. Keep bright reflections out of that connected shadow.
        float cover = 1. - edge * (.74 + .24 * live);
        reflectedLight.directDiffuse *= cover;
        reflectedLight.directSpecular *= cover;
        reflectedLight.indirectDiffuse *= cover;
        reflectedLight.indirectSpecular *= cover;`);
  };
  const ground = kit.mesh(root, new T.PlaneGeometry(bounds.x * 2.04, bounds.z * 2.04).rotateX(-Math.PI / 2), m);
  ground.castShadow = false;
  ground.renderOrder = 4;
  function update() {
    at.value = g.night.clock;
    if (sea) {
      tide.value = remaining(g, "sluice");
      tap.value.set(wheel.x - .044, wheel.z + .412, (g.tick - g.threat.washAt) / RATE);
      weight.value.set(g.player.x, g.player.z, +g.threat.broke);
    } else {
      const h = g.threat, at = h.strike ?? h.head;
      weight.value.set(at.x, at.z, h.wake);
      const left = (shadedAt(g)-g.tick)/RATE;
      // Before the theft, the far eastern strip is isolated whatever
      // the shutter does. The space between these two lanes is bare.
      const limit = g.changed ? bounds.x+1 : (bearings.east[0]+bearings.north[0])*.5;
      const heat = left > 0 && left < 2 ? (1-left*.5)*(.81+.19*Math.cos(12.566*left)) : 0;
      ratchet.value.set(heat,limit);
    }
    if (field?.paint()) world.needsUpdate = true;
  }
  return { update, world };
}
