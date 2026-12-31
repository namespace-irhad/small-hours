// Warm wrap and a little transmission, inherited from the original hands.
// Each skin surface supplies its own measure of thinness. Keep the raw
// albedo, eye treatment and relief sampler local to that surface.
export function lightSkin(s, thin = ".12") {
  s.fragmentShader = s.fragmentShader
    .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>
      float skinThin = 0.;
      void RE_Direct_Skin(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
        RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        float nl = dot(geometryNormal, directLight.direction);
        vec3 wide = vec3(.34, .2, .13), soft = clamp((nl + wide) / (1. + wide), 0., 1.) / (1. + wide) - clamp(nl, 0., 1.);
        vec3 through = vec3(1., .26, .1) * skinThin * (1. - smoothstep(-.8, .35, nl)) * (.35 + .65 * pow(clamp(dot(geometryViewDir, -directLight.direction), 0., 1.), 2.));
        reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) * (max(soft, vec3(-.2)) + through * .7);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Skin`)
    .replace("#include <lights_physical_fragment>", `
      // Relief finer than a point of the picture becomes roughness instead of glitter.
      { vec3 a = dFdx(normal), b = dFdy(normal); roughnessFactor = sqrt(min(1., roughnessFactor * roughnessFactor + min(.5, .6 * (dot(a, a) + dot(b, b))))); }
      skinThin = ${thin};
      #include <lights_physical_fragment>`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      { float rim = 1. - abs(dot(normal, normalize(vViewPosition))); reflectedLight.indirectDiffuse *= vec3(1.34, 1.79, 2.21); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .42, .26) * (.05 + .1 * rim * rim + .1 * skinThin) * dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.33)); }`);
}
