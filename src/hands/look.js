// Skin and linen.
import { DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three";
import { lightSkin } from "../character/skin.js";
import { workshirt } from "../character/workshirt.js";
import sleeveColor from "../../assets/character/sleeve-color.webp";
import sleeveShape from "../../assets/character/sleeve-shape.webp";
import { loadAll } from "../render/load.js";
import skinColor from "../../assets/character/palm-color.webp";
import skinShape from "../../assets/character/palm-shape.webp";
import clothColor from "../../assets/textures/hands-cloth-color.webp";
import clothNormal from "../../assets/textures/hands-cloth-normal.webp";

let textures;
export async function materials() {
  const maps = await (textures ??= loadAll([skinColor, skinShape, clothColor, clothNormal, sleeveColor, sleeveShape], false));
  const [sc, sn, cc, cn, wc, wn] = maps;
  for (const m of maps) m.anisotropy = 8;
  sc.colorSpace = cc.colorSpace = wc.colorSpace = SRGBColorSpace;
  cc.wrapS = cc.wrapT = cn.wrapS = cn.wrapT = RepeatWrapping;
  const skin = new MeshStandardMaterial({ map: sc, normalMap: sn, roughness: 1, metalness: 0 });
  skin.color.setScalar(1.075);
  skin.normalScale.setScalar(.85);
  skin.onBeforeCompile = (s) => {
    // Light goes into skin and comes out beside: the edge of the shade is wide and
    // red, and where a finger is thin some of it comes through from behind. The alpha
    // channel of the sculpt records thinness. XY slopes and roughness
    // share its linear RGB channels. See art/character/palms.py.
    s.fragmentShader = s.fragmentShader
      .replace("#include <roughnessmap_fragment>", `
        vec4 palm = texture2D(normalMap, vNormalMapUv);
        float roughnessFactor = clamp(roughness * palm.b, .31, .97);`)
      .replace("#include <normal_fragment_maps>", `
        vec2 slope = normalScale * (palm.xy * 2. - 1.);
        normal = normalize(tbn * vec3(slope, sqrt(max(.04, 1. - dot(slope, slope)))));`);
    lightSkin(s, "palm.a");
  };
  skin.customProgramCacheKey = () => "thief-palms";
  const shirt = new MeshStandardMaterial({ map: cc, normalMap: cn, side: DoubleSide, color: 0xa8977a, roughness: .96 });
  return { skin, sleeve: workshirt(wc, wn), shirt };
}
