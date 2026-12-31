// Surface of the sack. art/character/canvas.py bakes the raised weave and
// stitching over the cloth caches. The shape map stores tangent X,Y and
// linear roughness. The different pieces all belong to one texture atlas.
import { DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three";
import { loadAll } from "../render/load.js";
import color from "../../assets/character/canvas-color.webp";
import relief from "../../assets/character/canvas-shape.webp";

let textures;
export async function canvas() {
  const [map, normalMap] = await (textures ??= loadAll([color, relief], false));
  map.colorSpace = SRGBColorSpace;
  for (const t of [map, normalMap]) {
    t.anisotropy = 8;
    t.wrapS = RepeatWrapping;
  }
  // Lighting and bounce belong to this actor. Only the maps are shared.
  const cloth = new MeshStandardMaterial({ map, normalMap, roughness: .977,
    side: DoubleSide, vertexColors: true });
  cloth.color.setScalar(1.53);
  cloth.normalScale.setScalar(.78);
  cloth.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <roughnessmap_fragment>", `
        vec3 weave = texture2D(normalMap, vNormalMapUv).rgb;
        float roughnessFactor = clamp(roughness * weave.b, .46, .995);`)
      .replace("#include <normal_fragment_maps>", `
        vec2 tilt = normalScale * (weave.xy * 2. - 1.);
        normal = normalize(tbn * vec3(tilt, sqrt(max(.016, 1. - dot(tilt, tilt)))));`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        float nap = 1. - max(0., dot(normal, geometryViewDir));
        reflectedLight.indirectDiffuse *= vec3(1.08, 1.26, 1.58)
          * (1. + .14 * nap * nap * nap);
        if (!gl_FrontFacing) {
          reflectedLight.directDiffuse *= .8;
          reflectedLight.indirectDiffuse *= vec3(.81, .78, .76);
        }`);
  };
  cloth.customProgramCacheKey = () => "thief-canvas";
  return cloth;
}
