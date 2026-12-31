// See art/character/linen.py. The cuffs are turned back on themselves in
// hands.glb. Keep those two layers, including the original twist weights.
import { DoubleSide, Matrix4, MeshStandardMaterial, Quaternion, Skeleton, Vector3 } from "three";
import { ease } from "./pattern.js";

const { sin, cos, PI } = Math;
export function workshirt(map, normalMap, brass = false) {
  const cloth = new MeshStandardMaterial({ map, normalMap, side: DoubleSide, roughness: .96 });
  cloth.normalScale.setScalar(.84);
  cloth.onBeforeCompile = (shader) => {
    if (brass) {
      shader.fragmentShader = shader.fragmentShader.replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        // The keeper occupies a reserved patch of the coat atlas.
        vec2 offset = abs(vMapUv * vec2(192., 160.) - vec2(157., 153.));
        if (offset.x < 5.3 && offset.y < 4.6) {
          metalnessFactor = clamp(1.47 - 1.43 * twill.b, .25, .9);
          roughnessFactor = clamp(twill.b, .346, .88);
        }`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <roughnessmap_fragment>", `
        vec3 twill = texture2D(normalMap, vNormalMapUv).rgb;
        float roughnessFactor = clamp(roughness * twill.b, .50, .99);`)
      .replace("#include <normal_fragment_maps>", `
        vec2 tilt = normalScale * (twill.xy * 2. - 1.);
        vec3 thread = vec3(tilt, sqrt(max(.04, 1. - dot(tilt, tilt))));
        normal = normalize(tbn * thread);`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= vec3(1.05, 1.38, 1.8);
        if (!gl_FrontFacing) reflectedLight.indirectDiffuse *= .33;`);
  };
  cloth.customProgramCacheKey = () => brass ? "thief-coat-brass" : "thief-rolled-linen";
  return cloth;
}

export function turnCuffs(g, bind) {
  const { position, uv, normal } = g.attributes, rings = new Map(), p = new Vector3(), side = new Vector3();
  // Each half has a UV seam and an inner layer at the wrist. Use the same
  // radial shift on both faces. Never use the reversed normal to inflate it.
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), right = u > 3, key = v + (right ? 4 : 0);
    if (!rings.has(key)) rings.set(key, { right, centre: new Vector3(), indices: [] });
    const ring = rings.get(key);
    ring.indices.push(i);
    ring.centre.add(p.fromBufferAttribute(position, i));
  }
  for (const { right, centre, indices } of rings.values()) {
    centre.divideScalar(indices.length);
    const name = right ? "R" : "L", wrist = bind["hand_" + name];
    const axis = bind["fore1_" + name].clone().sub(wrist).normalize();
    const aligned = axis.clone().multiplyScalar(p.subVectors(centre, wrist).dot(axis)).add(wrist);
    const radial = new Vector3();
    for (const i of indices) {
      const u = (uv.getX(i) - (right ? 5.2 : .39)) / 1.2;
      const v = (uv.getY(i) + .719332) / 1.719332;
      const a = u * PI * 2, line = v * 60 - .22 * sin(3 * a);
      const folded = 1 - ease(line, 4, 6);
      const welt = .48 * folded - .22 * (1 - ease(Math.abs(line - 5.6), 0, 1.4));
      const roll = .27 * cos(1.57 * line + .67 * sin(3 * a)) * (1 - ease(line, 3, 14));
      const shift = .001 * (welt + roll - .4 * ease(line, 7, 16) * (1 - ease(line, 37, 52)));
      p.fromBufferAttribute(position, i).sub(centre);
      // At 9.6 mm above the wrist the skinned arm measures 3.4–4.5
      // mm from the axis. Turn a half-mm lip over a gathered inner
      // layer with room for twist. Ease back into the full sleeve.
      const returnFace = side.fromBufferAttribute(normal, i).dot(p) < 0;
      // The old plane of the cuff cuts the forearm on the bias. Its
      // shallowest radius can be nearly 30% short even after the roll.
      // Gather around the forearm axis, keeping the original twist
      // blend and the UV cut. Let the slack come back above bare skin.
      const tuck = 1 - ease(line, 7.9, 17.5);
      const crease = .12 * cos(3 * a + v * 8) + .066 * sin(5 * a - .53 * line);
      const gathered = .001 * (4.997 + .164 * line + .43 * roll + crease
        + .186 * welt + (returnFace ? -.208 : .208));
      radial.copy(p).addScaledVector(axis, -p.dot(axis)).setLength(gathered).add(aligned);
      radial.addScaledVector(axis, .00017 * sin(2 * a + .41 * line));
      p.setLength(p.length() + shift).add(centre).lerp(radial, tuck);
      position.setXYZ(i, p.x, p.y, p.z);
      uv.setXY(i, .5 * ((right ? 1 : 0) + .0016 + .9968 * u), v);
    }
  }
  g.computeVertexNormals();
  // The UV seam is cut but the garment is continuous.
  const n = g.attributes.normal, seam = new Map(), v = new Vector3();
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) * 2;
    if (Math.abs(x - Math.round(x)) > .002) continue;
    const key = p.fromBufferAttribute(position, i).toArray().map(a => Math.round(a * 1e5)).join();
    if (seam.has(key)) {
      const j = seam.get(key);
      p.fromBufferAttribute(n, i).add(v.fromBufferAttribute(n, j)).normalize();
      n.setXYZ(i, p.x, p.y, p.z);
      n.setXYZ(j, p.x, p.y, p.z);
    } else seam.set(key, i);
  }
}

// The two collar pivots are behind the wearer to keep the old tube clear
// of the first-person lens. End the *garment* in the chest instead. Reuse
// the existing shoulder weights, with a sleeve-only palette for those two
// influences. Neither the hand skeleton nor any joint is moved.
export function fitShoulders(sleeve, chest) {
  const source = sleeve.skeleton;
  const bones = source.bones.slice(), inverse = source.boneInverses.slice();
  const pos = b => b.getWorldPosition(new Vector3());
  const torso = pos(chest);
  for (const [side, k] of [["L", -1], ["R", 1]]) {
    const i = bones.findIndex(b => b.name === "collar_" + side);
    const from = pos(bones[i]);
    const dir = pos(source.getBoneByName("arm1_" + side)).sub(from).normalize();
    const deflect = new Vector3(11.5 * k, -5.5, -.6).normalize();
    const turn = new Quaternion().setFromUnitVectors(dir, deflect);
    const centre = new Vector3(.012 * k, .138, .0103);
    const offset = centre.sub(torso).sub(from.applyQuaternion(turn));
    inverse[i] = new Matrix4().makeRotationFromQuaternion(turn).setPosition(offset);
    bones[i] = chest;
  }
  sleeve.skeleton = new Skeleton(bones, inverse);
}

// The shirt has real armholes, wider than a raised arm. Cut a gusset
// across each opening. Use the very same boundary vertices, including
// the waist/chest blend, so reaching for a shelf cannot pull it apart.
export function closeArmholes(g) {
  const { position, normal, uv, color, skinIndex, skinWeight } = g.attributes;
  const count = position.count, tri = g.index.array;
  const inside = new Uint8Array(count), boundary = new Map();
  for (let i = 0; i < count; i++) {
    const x = Math.abs(position.getX(i)), y = position.getY(i), z = position.getZ(i);
    inside[i] = x > .0198 && y >= .1169 && y < .1414 && z > -.001 && z < .0171;
  }
  for (let i = 0; i < tri.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = tri[i + j], b = tri[i + (j + 1) % 3];
      if (!inside[a] || !inside[b]) continue;
      if (!boundary.delete(b * count + a)) boundary.set(a * count + b, [a, b]);
    }
  }
  const edges = [...boundary.values()];
  const rings = [[.96, .00025, .82], [.906, .00048, 1.22], [.83, .0004, .89],
    [.67, .00087, .84], [.38, .00127, .71]];
  const size = count + edges.length * rings.length + 2, indices = Array.from(tri);
  for (const attr of Object.values(g.attributes)) {
    const store = attr.isInterleavedBufferAttribute ? attr.data : attr;
    const data = new store.array.constructor(size * (store.stride ?? attr.itemSize));
    data.set(store.array);
    store.array = data;
    store.count = size;
  }
  const end = size - 2, p = new Vector3(), n = new Vector3();
  const byId = new Map(edges.map(([a], i) => [a, i]));
  for (const [i, [a, b]] of edges.entries()) {
    const side = Math.sign(position.getX(a)), centre = end + (side > 0 ? 1 : 0);
    const dt = .9 * sin(position.getY(a) * 760 + position.getZ(a) * 297);
    let previous = a, next = b;
    for (let j = 0; j <= rings.length; j++) {
      const [u, swell, light] = rings[j] ?? [0, .00144, .59];
      const point = j === rings.length ? centre : count + j * edges.length + i;
      const neighbour = j === rings.length ? centre : count + j * edges.length + byId.get(b);
      indices.push(next, previous, point);
      if (point !== centre) indices.push(next, point, neighbour);
      p.set(.02176 * side, .129, .0085).lerp(n.fromBufferAttribute(position, a), u);
      p.x += side * swell * (1 + dt * u * .26);
      position.setXYZ(point, p.x, p.y, p.z);
      n.set(side, (p.y - .129) * 42, (p.z - .0085) * 65).normalize();
      normal.setXYZ(point, n.x, n.y, n.z);
      color.setXYZ(point, .09 * light, .117 * light, .145 * light);
      uv.setXY(point, p.z / .03, p.y / .03);
      skinIndex.copyAt(point, skinIndex, a);
      skinWeight.copyAt(point, skinWeight, a);
      previous = point;
      next = neighbour;
    }
  }
  g.setIndex(indices);
}
