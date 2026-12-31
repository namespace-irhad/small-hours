// Skin and linen.
import { DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three";
import { loadAll } from "../render/load.js";
import skinColor from "../../assets/textures/hands-skin-color.webp";
import skinNormal from "../../assets/textures/hands-skin-normal.webp";
import skinRough from "../../assets/textures/hands-skin-rough.webp";
import clothColor from "../../assets/textures/hands-cloth-color.webp";
import clothNormal from "../../assets/textures/hands-cloth-normal.webp";

export async function materials() {
  const maps = await loadAll([skinColor, skinNormal, skinRough, clothColor, clothNormal], false), [sc, sn, sr, cc, cn] = maps;
  for (const m of maps) m.anisotropy = 8;
  sc.colorSpace = cc.colorSpace = SRGBColorSpace;
  cc.wrapS = cc.wrapT = cn.wrapS = cn.wrapT = RepeatWrapping;
  const skin = new MeshStandardMaterial({ map: sc, normalMap: sn, roughnessMap: sr, roughness: 1, metalness: 0 });
  skin.normalScale.set(0.68, 0.68);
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
  const cloth = (tone, bag) => {
    const m = new MeshStandardMaterial({ map: cc, normalMap: cn, roughness: 0.95, metalness: 0, side: DoubleSide, color: tone });
    // On the sleeves the weave runs round the arm and would draw rings on it.
    m.normalScale.set(1, -1).multiplyScalar(bag ? 0.5 : 0.1);
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec2 vLies; varying vec3 vCloth; ${bag ? "attribute float deep; varying float vDeep;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvLies = uv; vCloth = position; ${bag ? "vDeep = deep;" : ""}`);
      s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vec3(1.05, 1.38, 1.8);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec2 vLies; varying vec3 vCloth; ${bag ? "varying float vDeep;" : ""}
        float h2(vec2 p) { p = fract(p * vec2(.3183099, .3678794) + .1); p *= 17.; return fract(p.x * p.y * (p.x + p.y) * 13.7); }
        float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
        ${bag ? "" : "diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * textureLod(map, vMapUv, 7.).rgb, .85); { vec3 c = vCloth * 1500.; float wool = n2(c.xy) * .4 + n2(c.yz + 7.) * .4 + n2(c.xz * .45 + 3.) * .5; diffuseColor.rgb *= .45 + .85 * wool; }"}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(1.05, .97, .84), .6);
        float soil = n2(vLies * 2.1) * .55 + n2(vLies * 5.3 + 3.) * .3 + n2(vLies * 17.) * .15;
        diffuseColor.rgb *= mix(1.75, .85, smoothstep(.35, .75, soil));
        ${bag ? "diffuseColor.rgb *= mix(1., .62, smoothstep(.55, 1., vDeep)); if (!gl_FrontFacing) diffuseColor.rgb *= mix(.85, .16, smoothstep(0., .6, vDeep));" : "if (!gl_FrontFacing) diffuseColor.rgb *= .3;"}`);
    };
    m.customProgramCacheKey = () => "thief-cloth" + !!bag;
    return m;
  };
  return { skin, sleeve: cloth(0xa8977a), bag: cloth(0xc2ab84, true), rope: new MeshStandardMaterial({ map: cc, normalMap: cn, roughness: 0.9, color: 0x8d8570 }) };
}
