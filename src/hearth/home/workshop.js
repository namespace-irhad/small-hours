// The inhabitants build with short scraps. Give them the same grain and
// packed normal / roughness maps as the house. Batch the fixed work by finish.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { shared } from "../../room/material.js";

export const LAYER = 7;
export const PI = Math.PI, HALF = PI / 2, TURN = 2 * PI;
export const brass = 0xc4904c, bronze = 0x895837, silver = 0xb8bbb2, iron = 0x584d47;
export const cord = 0xab2b1d, linen = 0xf2dcaf, blue = 0x516479, tar = 0x241b15;
const sizes = { wood: 0.57, bark: 0.37, plaster: 0.57, plank: 0.27, sack: 0.158, earth: 0.4, end: 0.13 };

export function random(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function surface(maps, key, lights, bounce, tide) {
  const metal = key === "metal", wax = key === "wax", plain = metal || wax || key === "paint";
  const source = plain ? maps.misc : maps[key];
  const material = new T.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, side: T.DoubleSide,
    map: source.map, normalMap: source.shape,
    roughness: metal ? 0.36 : plain ? 0.78 : 1, metalness: metal ? 0.52 : 0,
  });
  material.normalScale.setScalar(plain ? 0 : source.relief ?? 0.9);
  material.customProgramCacheKey = () => wax ? "hearth-wax" : "hearth-grain";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCloth = shared.uGrain;
    shader.uniforms.uGlints = lights;
    shader.uniforms.uPocket = bounce;
    shader.uniforms.uTide = tide;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTimber;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvTimber=(modelMatrix*vec4(transformed,1.)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uCloth; uniform vec4 uGlints; uniform float uPocket, uTide; varying vec3 vTimber;")
      .replace("#include <roughnessmap_fragment>", `
        vec3 detail = texture2D(normalMap, vNormalMapUv).rgb;
        vec3 fibre = texture2D(uCloth, vNormalMapUv * 4.).rgb;
        float roughnessFactor = clamp(roughness * detail.b * (1.08 - .16*fibre.z), .17, 1.);
      `)
      .replace("#include <normal_fragment_maps>", `
        vec2 n = (detail.xy * 2. - 1.) * normalScale + (fibre.xy * 2. - 1.) * .19;
        normal = normalize(tbn * vec3(n, sqrt(max(.05, 1. - dot(n,n)))));
      `)
      .replace("#include <lights_fragment_maps>", `
        // Diffuse light bounced off the bedspread and the blue slit on the left.
        vec3 worldN = inverseTransformDirection(geometryNormal, viewMatrix);
        float pale = .2 + .8 * clamp(.45 - .45 * worldN.x + .28 * worldN.y, 0., 1.);
        float blue = pale / (.48 + dot(vTimber.xz - vec2(.11,4.04), vTimber.xz - vec2(.11,4.04)));
        vec3 fill = vec3(.109,.05,.024) * (.79 + .21 * worldN.y) + vec3(.017,.033,.056) * blue;
        // The small flames are shielded on the far side of each object. The
        // light they bounce off the table, floor and laths is softer.
        vec3 desk = vTimber-vec3(.413,.19,3.551);
        vec3 shelf = vTimber-vec3(1.414,.213,4.298);
        vec3 bed = vTimber-vec3(.508,.217,4.521);
        float warm = .039*uGlints.x/(.043+dot(desk,desk)) + .032*uGlints.y/(.04+dot(shelf,shelf)) +
          .042*uGlints.z/(.055+dot(bed,bed));
        fill += vec3(.87,.383,.142) * warm * (.78 + .22*worldN.y);
        vec3 imageD = vTimber-vec3(.79,.29,4.681);
        fill += vec3(.008,.036,.052)*uGlints.w/(.045+dot(imageD,imageD));
        // The same breaker as the sound in the room. Inside the beam
        // a few travelling caustics spill off the picture along the wood.
        if (uGlints.w > .005) {
          vec2 q = vec2(33.*imageD.x + 11.*imageD.z,69.*imageD.y-46.*imageD.z);
          q.x += 1.15*sin(q.y*.29 + .65*uTide);
          q.y += 1.32*sin(q.x*.61-.86*uTide);
          float wave = .55*sin(q.y-uTide*2.)+.45*sin(q.x+q.y*.57+1.36*uTide);
          float ridge = 1.-smoothstep(.006,.162,abs(wave));
          float flood = (.69-.31*cos(uTide*1.94))*(.27+.73*ridge);
          float facing = clamp(.45+.42*worldN.y+.18*worldN.z, .15, 1.);
          fill += vec3(.023,.081,.102)*uGlints.w*flood*facing/(.065+dot(imageD,imageD));
        }
        float edge = min(min(vTimber.x+.11,1.69-vTimber.x),min(vTimber.z-3.22,4.75-vTimber.z));
        fill *= .56 + .44 * smoothstep(.0,.09,edge);
        // Moon through the two skewed muntins. Trace back to the little
        // circular aperture so the cross falls over the rug and the books.
        float run = max(.0, vTimber.x + .006);
        vec2 glass = vTimber.zy - vec2(4.144,.312) + run * vec2(.51,.425);
        float rim = length(glass);
        float pen = .003 + .027 * run;
        float port = 1. - smoothstep(.131-pen,.134+pen,rim);
        vec2 bars = abs(mat2(.999,-.04,.04,.999)*glass);
        float pane = .29+.71*smoothstep(.001,.005+pen,min(bars.x,bars.y));
        float lit = max(0.,dot(worldN,vec3(-.802,.34,.41)));
        fill += vec3(.09,.229,.375)*lit*port*pane/(.59+run);
        // Darken the strip of wood underneath each low drawer.
        float skirt = min(max(abs(vTimber.x-.79)-.43,vTimber.z-3.57),
                          max(abs(vTimber.z-4.211)-.171,1.369-vTimber.x));
        skirt = min(skirt,max(abs(vTimber.x-.79)-.17,4.422-vTimber.z));
        float under = step(3.22,vTimber.z)*(1.-smoothstep(.001,.053,max(.0,skirt)+vTimber.y));
        fill *= 1.-.68*under;
        // Warm light returned by the pale, open sack underneath the flap.
        fill += uPocket * vec3(1.,.87,.74) * (.82 + .18 * worldN.y);
        irradiance += fill;
        ${wax ? `float waxD = min(dot(desk,desk),min(dot(bed,bed),dot(shelf,shelf)));
        totalEmissiveRadiance += vec3(1.,.485,.195) * .0023 / (.00063 + waxD);` : ""}
        #ifdef RE_IndirectSpecular
          vec3 dir = inverseTransformDirection(reflect(-geometryViewDir,geometryNormal), viewMatrix);
          vec3 strip = vec3(.32,.46,.57) * pow(max(0.,dot(dir,vec3(-.91,.41,0.))),12.);
          strip += vec3(.47,.21,.065) * pow(max(0.,dot(dir,vec3(.85,.34,-.4))),8.);
          radiance += fill * .48 + strip * (1.-material.roughness);
        #endif
      `);
  };
  return material;
}

const identity = new T.Matrix4(), up = new T.Vector3(0, 1, 0);
function matrix(at, turn, parent) {
  const t = new T.Matrix4().makeRotationFromEuler(new T.Euler(turn[0] ?? 0, turn[1] ?? 0, turn[2] ?? 0, "YXZ"));
  return t.setPosition(...at).premultiply(parent);
}

// A single plane across each shaved edge. Number the eight corners by
// their signs, once for each of the three faces that meets there. Reuse
// those 24 vertices for every edge and the tiny triangles at the corners.
const cut = (() => {
  const triangles = [], axes = [], signs = [];
  const at = (axis, corner) => axis * 8 + corner;
  function quad(a, b, c, d, reverse) {
    if (reverse) triangles.push(a, c, b, a, d, c);
    else triangles.push(a, b, c, a, c, d);
  }
  for (let axis = 0; axis < 3; axis++) {
    const cross = (axis + 1) % 3, along = (axis + 2) % 3;
    const x = 1 << axis, y = 1 << cross, z = 1 << along;
    for (const k of [0, x]) {
      quad(at(axis, k), at(axis, k | y), at(axis, k | y | z), at(axis, k | z), !k);
      for (const j of [0, y]) {
        const n = k | j;
        quad(at(axis, n), at(axis, n | z), at(cross, n | z), at(cross, n), Boolean(k) === Boolean(j));
      }
    }
    for (let k = 0; k < 8; k++) for (let a = 0; a < 3; a++) {
      const sign = k & (1 << a) ? 1 : -1;
      signs.push(sign);
      axes.push(a === axis ? sign : 0);
    }
  }
  for (let k = 0; k < 8; k++) {
    const odd = ((k & 1) ^ (k >> 1 & 1) ^ (k >> 2)) === 1;
    triangles.push(at(0, k), at(odd ? 1 : 2, k), at(odd ? 2 : 1, k));
  }
  const indices = new T.Uint16BufferAttribute(triangles, 1);
  return (size, radius) => {
    const g = new T.BufferGeometry(), xyz = new Float32Array(72);
    for (let i = 0; i < xyz.length; i++) xyz[i] = signs[i] * (size[i % 3] * 0.5 - (axes[i] ? 0 : radius));
    g.setAttribute("position", new T.BufferAttribute(xyz, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(axes, 3));
    g.setAttribute("uv", new T.BufferAttribute(new Float32Array(48), 2));
    g.setIndex(indices);
    return g;
  };
})();

export function coats(maps, pocket = 0) {
  const materials = new Map();
  const lights = { value: new T.Vector4(1, 1, 1, 0) };
  const bounce = { value: pocket }, tide = { value: 0 };
  const coat = (name) => {
    if (!materials.has(name)) materials.set(name, surface(maps, name, lights, bounce, tide));
    return materials.get(name);
  };
  coat.glints = lights.value;
  coat.tide = tide;
  return coat;
}

// A small, metre-scale joinery kit. All rotations are local to the bench.
// Box UVs follow the grain on the long axis. Adjacent planks start on
// different fibres so a tabletop is not a row of identical boards.
export function workshop(coat, seed = 159, layer = LAYER) {
  const rand = random(seed);
  const batches = new Map(), object = new T.Group();

  function finish(geo, base, tone, key, planar = false) {
    const material = typeof key === "string" ? coat(key) : key;
    if (!batches.has(material)) batches.set(material, []);
    const { position: pos, normal: norm, uv, color: dye } = geo.attributes;
    // Most of the room, including spheres and tubes, already shares
    // vertices. Only the pattern on sewn cloth needs an index per face.
    if (!geo.index) geo.setIndex(Array.from({ length: pos.count }, (_, i) => i));
    const color = new T.Color(tone), values = new Uint16Array(pos.count * 3);
    const tile = sizes[key] || 0.22, u = rand(), v = rand();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (planar) {
        const side = Math.abs(norm.getX(i)) > 0.7, top = Math.abs(norm.getY(i)) > 0.7;
        uv.setXY(i, u + (side ? z : x) / tile, v + (top ? z : y) / tile);
      }
      const fleck = 65535 * (0.96 + 0.04 * Math.sin(167 * x + 291 * y + 221 * z + 36 * u));
      values[3 * i] = (dye ? dye.getX(i) : color.r) * fleck;
      values[3 * i + 1] = (dye ? dye.getY(i) : color.g) * fleck;
      values[3 * i + 2] = (dye ? dye.getZ(i) : color.b) * fleck;
    }
    geo.setAttribute("color", new T.BufferAttribute(values, 3, true));
    geo.applyMatrix4(base);
    batches.get(material).push(geo);
  }

  function bench(base = identity) {
    function cast(g, at, tone, key = "paint", turn = [], planar = false) {
      finish(g, matrix(at, turn, base), tone, key, planar);
    }
    function box(at, size, tone = 0xffffff, key = "wood", round = 0.0016, turn = []) {
      const shape = round > 0 ? cut(size, Math.min(round, Math.min(...size) * 0.46)) :
        new T.BoxGeometry(...size);
      cast(shape, at, tone, key, turn, true);
    }
    function disc(at, r, h, tone, key = "metal", turn = [], segments = 18, top = r) {
      cast(new T.CylinderGeometry(top, r, h, segments), at, tone, key, turn);
    }
    function knob(at, radii, tone, key = "metal", turn = [], n = 10) {
      const scale = Array.isArray(radii) ? radii : [radii, radii, radii];
      cast(new T.SphereGeometry(1, n, Math.max(5, n / 2 | 0)).scale(...scale), at, tone, key, turn);
    }
    function ring(at, r, wire, tone, key = "metal", turn = [], n = 28, arc = TURN) {
      cast(new T.TorusGeometry(r, wire, wire < 0.002 ? 4 : wire < 0.0033 ? 5 : 6, n, arc), at, tone, key, turn);
    }
    function rod(from, to, r, tone, key = "metal", top = r, n = 7) {
      const a = new T.Vector3(...from), b = new T.Vector3(...to);
      const dir = b.clone().sub(a);
      const geom = new T.CylinderGeometry(top, r, dir.length(), n, 1, r < 0.0021);
      geom.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, dir.normalize()));
      cast(geom, a.lerp(b, 0.5).toArray(), tone, key);
    }
    function wire(points, r, tone, key = "paint", segments = points.length * 3, sides = 5) {
      const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
      cast(new T.TubeGeometry(path, segments, r, sides, false), [0, 0, 0], tone, key);
    }
    function add(o, at = [0, 0, 0], turn = []) {
      const mount = new T.Group();
      mount.applyMatrix4(matrix(at, turn, base));
      mount.add(o);
      object.add(mount);
      return o;
    }
    function panel(at, size, material, turn = []) {
      const card = new T.Mesh(new T.PlaneGeometry(...size), material);
      card.receiveShadow = true;
      return add(card, at, turn);
    }
    function sub(at, turn = []) { return bench(matrix(at, turn, base)); }
    return { object, rand, cast, box, disc, knob, ring, rod, wire, add, panel, sub };
  }

  function assemble(name) {
    object.name = name;
    for (const [material, list] of batches) {
      const geometry = list.length === 1 ? list[0] : mergeGeometries(list);
      geometry.computeBoundingSphere();
      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      object.add(mesh);
    }
    batches.clear();
    if (layer !== null) object.traverse((o) => o.layers.set(layer));
    return object;
  }
  return { ...bench(), assemble };
}
