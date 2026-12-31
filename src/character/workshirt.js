// See art/character/linen.py. The cuffs are turned back on themselves in
// hands.glb. Keep those two layers, including the original twist weights.
import { DoubleSide, MeshStandardMaterial, Vector3 } from "three";
import { ease } from "./pattern.js";

const { sin, cos, PI } = Math;
export function workshirt(map, normalMap) {
  const cloth = new MeshStandardMaterial({ map, normalMap, side: DoubleSide, roughness: .96 });
  cloth.normalScale.setScalar(.84);
  cloth.onBeforeCompile = (shader) => {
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
  cloth.customProgramCacheKey = () => "thief-rolled-linen";
  return cloth;
}

export function turnCuffs(g) {
  const { position, uv } = g.attributes, rings = new Map(), p = new Vector3();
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
    for (const i of indices) {
      const u = (uv.getX(i) - (right ? 5.2 : .39)) / 1.2;
      const v = (uv.getY(i) + .719332) / 1.719332;
      const a = u * PI * 2, line = v * 60 - .22 * sin(3 * a);
      const folded = 1 - ease(line, 4, 6);
      const welt = .48 * folded - .22 * (1 - ease(Math.abs(line - 5.6), 0, 1.4));
      const roll = .27 * cos(1.57 * line + .67 * sin(3 * a)) * (1 - ease(line, 3, 14));
      const shift = .001 * (welt + roll - .4 * ease(line, 7, 16) * (1 - ease(line, 37, 52)));
      p.fromBufferAttribute(position, i).sub(centre);
      p.setLength(p.length() + shift).add(centre);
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

// The shirt body was cut from the same bolt. Preserve the existing vertex
// occlusion, warm neck facing and lace. Lower pieces get their own dye.
export function dyeShirt(g) {
  const { position: p, color: c } = g.attributes;
  for (let i = 0; i < c.count; i++) {
    const height = p.getY(i), r = c.getX(i), b = c.getZ(i);
    const blue = ease(height, .102, .111) * ease(r / (b || 1), 1.5, 1.75);
    const fall = 1 - ease(height, .145, .159);
    c.setXYZ(i, r * (1 - .61 * blue), c.getY(i) * (1 - .29 * blue), b * (1 + .33 * blue * fall));
  }
}
