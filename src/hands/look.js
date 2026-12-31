// Skin and linen.
import { DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three";
import { workshirt } from "../character/workshirt.js";
import sleeveColor from "../../assets/character/sleeve-color.webp";
import sleeveShape from "../../assets/character/sleeve-shape.webp";
import { loadAll } from "../render/load.js";
import skinColor from "../../assets/textures/hands-skin-color.webp";
import skinNormal from "../../assets/textures/hands-skin-normal.webp";
import skinRough from "../../assets/textures/hands-skin-rough.webp";
import clothColor from "../../assets/textures/hands-cloth-color.webp";
import clothNormal from "../../assets/textures/hands-cloth-normal.webp";

export async function materials() {
  const maps = await loadAll([skinColor, skinNormal, skinRough, clothColor, clothNormal, sleeveColor, sleeveShape], false), [sc, sn, sr, cc, cn, wc, wn] = maps;
  for (const m of maps) m.anisotropy = 8;
  sc.colorSpace = cc.colorSpace = wc.colorSpace = SRGBColorSpace;
  cc.wrapS = cc.wrapT = cn.wrapS = cn.wrapT = RepeatWrapping;
  const skin = new MeshStandardMaterial({ map: sc, normalMap: sn, roughnessMap: sr, roughness: 1, metalness: 0 });
  skin.color.setHex(0xf6e0d5);
  skin.normalScale.setScalar(.94);
  skin.onBeforeCompile = (s) => {
    // Light goes into skin and comes out beside: the edge of the shade is wide and
    // red, and where a finger is thin some of it comes through from behind. The red
    // part of the roughness picture says how thin.
    s.fragmentShader = s.fragmentShader
      .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>
      float skinThin = 0.;
      void RE_Direct_Skin(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
        RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        float nl = dot(geometryNormal, directLight.direction);
        vec3 wide = vec3(.34, .2, .13), soft = clamp((nl + wide) / (1. + wide), 0., 1.) / (1. + wide) - clamp(nl, 0., 1.);
        vec3 through = vec3(1., .26, .1) * skinThin * smoothstep(.35, -.8, nl) * (.35 + .65 * pow(clamp(dot(geometryViewDir, -directLight.direction), 0., 1.), 2.));
        reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) * (max(soft, vec3(-.2)) + through * .7);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Skin`)
      .replace("#include <lights_physical_fragment>", `
      // Relief finer than a point of the picture becomes roughness instead of glitter.
      { vec3 a = dFdx(normal), b = dFdy(normal); roughnessFactor = sqrt(min(1., roughnessFactor * roughnessFactor + min(.5, .6 * (dot(a, a) + dot(b, b))))); }
      skinThin = texelRoughness.r;
      #include <lights_physical_fragment>`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      { float rim = 1. - abs(dot(normal, normalize(vViewPosition))); reflectedLight.indirectDiffuse *= vec3(1.4, 1.95, 2.6); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .42, .26) * (.05 + .1 * rim * rim + .1 * skinThin) * dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.33)); }`);
  };
  skin.customProgramCacheKey = () => "thief-skin";
  const shirt = new MeshStandardMaterial({ map: cc, normalMap: cn, side: DoubleSide, color: 0xa8977a, roughness: .96 });
  return { skin, sleeve: workshirt(wc, wn), shirt };
}
