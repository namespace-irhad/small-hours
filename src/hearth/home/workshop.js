// The inhabitants build with short scraps. Give them the same grain and
// packed normal / roughness maps as the house. Batch the fixed work by finish.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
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

function surface(maps, key) {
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
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTimber;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvTimber=(modelMatrix*vec4(transformed,1.)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uCloth; varying vec3 vTimber;")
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
        float warm = .039/(.043+dot(desk,desk)) + .032/(.04+dot(shelf,shelf)) + .042/(.055+dot(bed,bed));
        fill += vec3(.87,.383,.142) * warm * (.78 + .22*worldN.y);
        float edge = min(min(vTimber.x+.11,1.69-vTimber.x),min(vTimber.z-3.22,4.75-vTimber.z));
        fill *= .56 + .44 * smoothstep(.0,.09,edge);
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

export function coats(maps) {
  const materials = new Map();
  return (name) => {
    if (!materials.has(name)) materials.set(name, surface(maps, name));
    return materials.get(name);
  };
}

// A small, metre-scale joinery kit. All rotations are local to the bench.
// Box UVs follow the grain on the long axis. Adjacent planks start on
// different fibres so a tabletop is not a row of identical boards.
export function workshop(coat, seed = 159, layer = LAYER) {
  const rand = random(seed);
  const batches = new Map(), object = new T.Group();

  function finish(g, base, tone, key, planar = false) {
    const material = typeof key === "string" ? coat(key) : key;
    if (!batches.has(material)) batches.set(material, []);
    const geo = g.index ? g.toNonIndexed() : g;
    const { position: pos, normal: norm, uv } = geo.attributes;
    const color = new T.Color(tone), values = new Float32Array(pos.count * 3);
    const tile = sizes[key] || 0.22, u = rand(), v = rand();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (planar) {
        const side = Math.abs(norm.getX(i)) > 0.7, top = Math.abs(norm.getY(i)) > 0.7;
        uv.setXY(i, u + (side ? z : x) / tile, v + (top ? z : y) / tile);
      }
      const fleck = 0.96 + 0.04 * Math.sin(167 * x + 291 * y + 221 * z + 36 * u);
      values[3 * i] = color.r * fleck;
      values[3 * i + 1] = color.g * fleck;
      values[3 * i + 2] = color.b * fleck;
    }
    geo.setAttribute("color", new T.BufferAttribute(values, 3));
    geo.applyMatrix4(base);
    batches.get(material).push(geo);
  }

  function bench(base = identity) {
    function cast(g, at, tone, key = "paint", turn = [], planar = false) {
      finish(g, matrix(at, turn, base), tone, key, planar);
    }
    function box(at, size, tone = 0xffffff, key = "wood", round = 0.0016, turn = []) {
      const shape = round > 0 ? new RoundedBoxGeometry(...size, 1, Math.min(round, Math.min(...size) * 0.46)) :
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
      cast(new T.TorusGeometry(r, wire, 6, n, arc), at, tone, key, turn);
    }
    function rod(from, to, r, tone, key = "metal", top = r, n = 7) {
      const a = new T.Vector3(...from), b = new T.Vector3(...to);
      const dir = b.clone().sub(a);
      const geom = new T.CylinderGeometry(top, r, dir.length(), n);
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
