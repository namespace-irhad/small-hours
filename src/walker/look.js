// His skin, his clothes and his eyes.
import { Color, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import { loadAll } from "../render/pictures.js";
import armsColor from "../../assets/walker/walker-limbs-color.webp";
import armsNormal from "../../assets/walker/walker-limbs-normal.webp";
import armsRough from "../../assets/walker/walker-limbs-rough.webp";
import bodyColor from "../../assets/walker/walker-body-color.webp";
import bodyNormal from "../../assets/walker/walker-body-normal.webp";
import bodyRough from "../../assets/walker/walker-body-rough.webp";
import clothColor from "../../assets/walker/walker-cloth-color.webp";
import clothNormal from "../../assets/walker/walker-cloth-normal.webp";
import eyeColor from "../../assets/walker/walker-eye.webp";
import tinColor from "../../assets/walker/walker-tin-color.webp";
import tinRough from "../../assets/walker/walker-tin-rough.webp";

// What lies under cloth is drawn as if it were a little farther away, so that a knee or a
// collarbone never comes through the cloth. `how` gives the metres, from the resting place.
const under = (s, how) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uNeck1, uNeck2;").replace("#include <project_vertex>", `#include <project_vertex>
  { vec4 back = projectionMatrix * (mvPosition - vec4(0., 0., ${how}, 0.)); gl_Position.z = back.z / back.w * gl_Position.w; }`); };

export async function dress(object, lantern) {
  const maps = await loadAll([armsColor, armsNormal, armsRough, bodyColor, bodyNormal, bodyRough, clothColor, clothNormal, eyeColor, tinColor, tinRough], false);
  const [ac, an, ar, bc, bn, br, cc, cn, ec, tc, tr] = maps;
  for (const m of maps) m.anisotropy = 8;
  for (const m of [ac, bc, cc, ec, tc]) m.colorSpace = SRGBColorSpace;
  for (const m of [tc, tr]) m.wrapS = m.wrapT = RepeatWrapping;
  for (const m of [cc, cn]) { m.wrapS = m.wrapT = RepeatWrapping; m.repeat.set(2.4, 2.4); }
  // uFire: where the flame of his lantern is, uGlow: how bright, for the light that goes through ears and nose.
  const uniforms = { uFire: { value: new Vector3(0, 1, 0) }, uGlow: { value: new Color(1, 0.5, 0.2) }, uShine: { value: 0 }, uTapetum: { value: 1 }, uNeck1: { value: new Vector3() }, uNeck2: { value: new Vector3() } };
  object.traverse((o) => { if (o.name !== "body" || !o.isSkinnedMesh) return; for (const [u, n] of [["uNeck1", "neck1"], ["uNeck2", "neck2"]]) { const k = o.skeleton.bones.findIndex((b) => b.name === n); uniforms[u].value.setFromMatrixPosition(o.skeleton.boneInverses[k].clone().invert()); } });
  const OWN = { OWN_LAMP: 1 }, skin = (map, normalMap, roughnessMap, thin) => {
    const m = new MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 1, metalness: 0 }); if (!thin) m.normalScale.set(0.8, 0.8);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <project_vertex>", "#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
      under(s, thin ? ".07 * smoothstep(.05, -.02, dot(position - uNeck1, normalize(uNeck2 - uNeck1)))" : "0.");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt; uniform vec3 uFire, uGlow;")
        // Light goes a little way into skin: the edge of the shade is wide and red.
        // Along the line where the light ends small relief would tear it to rags: the skin
        // there is lit by its large shape.
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { vec3 far3 = normalize((viewMatrix * vec4(uFire - vAt, 0.)).xyz); normal = normalize(mix(nonPerturbedNormal, normal, mix(.25, 1., smoothstep(.05, .5, abs(dot(nonPerturbedNormal, far3)))))); }`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          { vec3 way = uFire - vAt; float off2 = dot(way, way); IncidentLight own; own.visible = true; own.direction = normalize((viewMatrix * vec4(way, 0.)).xyz); own.color = uGlow * 1.05 / max(off2, .004); RE_Direct(own, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
          { vec3 q = uFire - vAt; float q2 = dot(q, q), k = q2 / max(q2 + .07, .22); // the flame is not a point: right beside it nothing burns white
            // The tin cap of the lantern keeps its light off the hand that holds it.
            k *= mix(1., .3, smoothstep(.3, .9, -q.y / sqrt(q2 + 1e-5)) * smoothstep(.5, .24, sqrt(q2)));
            reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; }
          // Skin and the lit parts of him beside it give some light back into the dark side.
          #ifdef USE_ENVMAP
            reflectedLight.indirectDiffuse += .33 * BRDF_Lambert(diffuseColor.rgb) * getIBLIrradiance(-normal);
          #endif
          { vec3 toFire = uFire - vAt; float far2 = max(.3, dot(toFire, toFire)); vec3 L = normalize((viewMatrix * vec4(toFire, 0.)).xyz);
            float facing = dot(normal, L), edge = smoothstep(-.45, .1, facing) * (1. - smoothstep(.0, .5, facing));
            reflectedLight.directDiffuse += uGlow * vec3(1., .22, .1) * diffuseColor.rgb * edge * .012 / far2;
            ${thin ? "float ear = .3 * texture2D(roughnessMap, vRoughnessMapUv).r; // the painted mask runs out over the skull: more than this and half his head is red\n reflectedLight.directDiffuse += uGlow * vec3(.8, .17, .06) * ear * clamp(-facing + .15, 0., 1.) * .01 / far2;" : ""} }`);
    };
    m.defines = { ...m.defines, ...OWN };
    m.customProgramCacheKey = () => "walker-skin" + thin;
    return m;
  };
  const cloth = (tone, name) => {
    const m = new MeshStandardMaterial({ map: cc, normalMap: cn, roughness: 0.94, metalness: 0, side: DoubleSide, color: tone, vertexColors: true }); m.normalScale.set(1.1, -1.1);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;").replace("#include <common>", "#include <common>\nvarying vec3 vLies, vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLies = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vLies, vAt; uniform vec3 uFire, uGlow;
        float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        // The loose fibres at his outline catch the fire behind him.
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          { vec3 way = uFire - vAt; float off2 = dot(way, way); IncidentLight own; own.visible = true; own.direction = normalize((viewMatrix * vec4(way, 0.)).xyz); own.color = uGlow * 1.05 / max(off2, .004); RE_Direct(own, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
          { vec3 q = uFire - vAt; float q2 = dot(q, q), k = q2 / max(q2 + .07, .22); // the flame is not a point: right beside it nothing burns white
            // The tin cap of the lantern keeps its light off the hand that holds it.
            k *= mix(1., .3, smoothstep(.3, .9, -q.y / sqrt(q2 + 1e-5)) * smoothstep(.5, .24, sqrt(q2)));
            reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; }
          { vec3 toFire = uFire - vAt, L = normalize((viewMatrix * vec4(toFire, 0.)).xyz), V = normalize(vViewPosition); float rim = pow(1. - clamp(dot(normal, V), 0., 1.), 4.);
            reflectedLight.directDiffuse += uGlow * vec3(1., .5, .22) * rim * clamp(.15 - dot(L, V), 0., 1.) * (.3 + diffuseColor.rgb) * ${name === "drawers" ? ".06" : ".16"} / max(.1, dot(toFire, toFire)); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
        // Years of grease, soot and sweat, darkest at the hem and along the spine.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(1., .97, .93), .75);
        float big = n3(vLies * 5.) * .6 + n3(vLies * 13.) * .3 + n3(vLies * 41.) * .1, low = ${name === "drawers" ? "smoothstep(.95, .6, vLies.y)" : "smoothstep(1.2, .98, vLies.y)"};
        diffuseColor.rgb *= mix(1.15, .42, smoothstep(.3, .72, big + low * .22));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, .86, .62), smoothstep(.45, .7, n3(vLies * 3.1 + 7.)));
        diffuseColor.rgb *= mix(1., .55, smoothstep(.13, .03, length(vec2(vLies.y - .69, vLies.z + .09))) * step(.4, float(${name === "drawers" ? 1 : 0}))); // knees that have knelt on every floor of the house`);
    };
    m.defines = { ...m.defines, ...OWN };
    m.customProgramCacheKey = () => "walker-cloth" + name;
    return m;
  };
  const eye = new MeshStandardMaterial({ map: ec, roughness: 0.1, metalness: 0, emissive: 0xffffff });
  eye.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uShine, uTapetum;")
      // The upper lid shades the ball under it.
      .replace("#include <map_fragment>", `#include <map_fragment>
        diffuseColor.rgb *= mix(.42, .06, smoothstep(-.02, .13, vMapUv.y - .5));`)
      // The mirror behind the pupil gives back what comes from where you stand.
      .replace("#include <emissivemap_fragment>", `{ float r = length(vMapUv - .5), p = smoothstep(.088, .05, r), back = pow(clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.);
        totalEmissiveRadiance = vec3(.34, .27, .08) * (p + .05 * smoothstep(.2, .08, r)) * back * uShine * uTapetum * .5 * mix(.03, 1., smoothstep(.85, 1.5, length(vViewPosition))); }`);
  };
  const materials = { limbs: skin(ac, an, ar, false), body: skin(bc, bn, br, true), robe: cloth(0x5c5f59, "robe"), drawers: cloth(0x34332f, "drawers"), rag: cloth(0xa39678, "rag"), rope: cloth(0xb59f74, "rope"), threads: new MeshStandardMaterial({ color: 0x2c2a24, roughness: 0.95, side: DoubleSide }), hair: new MeshStandardMaterial({ color: 0x8c877c, roughness: 0.5, side: DoubleSide }), eyeL: eye, eyeR: eye };
  object.traverse((o) => { if (!o.isMesh) return; o.material = materials[o.name] ?? materials.body; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; });
  // ---- the lantern
  const tin = new MeshStandardMaterial({ map: tc, roughnessMap: tr, metalnessMap: tr, metalness: 1, roughness: 1, side: DoubleSide }), horn = new MeshStandardMaterial({ color: 0x2c1808, roughness: 0.35, transparent: true, opacity: 0.55, side: DoubleSide, emissive: new Color(1, 0.4, 0.1), depthWrite: false });
  // Horn is cloudy, brown at the edges and black with soot above the flame.
  horn.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLies;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLies = position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLies;").replace("#include <emissivemap_fragment>", "float up = vLies.y + .172, near2 = exp(-up * up * 900.), cloud = .75 + .25 * sin(vLies.x * 160. + 3. * sin(vLies.y * 90.)) * sin(vLies.z * 130.), soot = smoothstep(.0, .045, up); totalEmissiveRadiance *= near2 * cloud * (1. - .75 * soot); diffuseColor.a = mix(diffuseColor.a, .93, soot);"); };
  const parts = { tin, wire: new MeshStandardMaterial({ color: 0x3a342e, metalness: 0.8, roughness: 0.5 }), horn, wax: new MeshStandardMaterial({ color: 0xb09a6a, roughness: 0.5, emissive: new Color(0.5, 0.2, 0.05), emissiveIntensity: 0.6 }), flame: new MeshStandardMaterial({ color: 0, emissive: new Color(1, 0.55, 0.2), emissiveIntensity: 14 }) };
  lantern.traverse((o) => { if (!o.isMesh) return; o.material = parts[o.name] ?? tin; o.castShadow = false; o.receiveShadow = false; if (o.name === "horn") o.renderOrder = 2; });
  return {
    materials, uniforms,
    // 0 to about 3: how strongly his eyes give the light back.
    tapetum(v) { uniforms.uTapetum.value = v; },
    shine(v) { uniforms.uShine.value = v; },
    // glow: 0..1, how the flame stands now.
    lamp(at, glow) { uniforms.uFire.value.copy(at); uniforms.uGlow.value.setRGB(1, 0.5, 0.2).multiplyScalar(glow); parts.flame.emissiveIntensity = 14 * glow; horn.emissiveIntensity = 0.45 * glow; },
  };
}
