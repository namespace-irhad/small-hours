// His skin, his clothes and his eyes.
import { Color, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import { loadAll } from "../render/load.js";
import { FIRE } from "../layout.js";
import armsColor from "../../assets/textures/monster-arms-color.webp";
import armsNormal from "../../assets/textures/monster-arms-normal.webp";
import armsRough from "../../assets/textures/monster-arms-rough.webp";
import legsColor from "../../assets/textures/monster-legs-color.webp";
import legsNormal from "../../assets/textures/monster-legs-normal.webp";
import legsRough from "../../assets/textures/monster-legs-rough.webp";
import microShape from "../../assets/textures/monster-micro.webp";
import bodyColor from "../../assets/textures/monster-body-color.webp";
import bodyNormal from "../../assets/textures/monster-body-normal.webp";
import bodyRough from "../../assets/textures/monster-body-rough.webp";
import clothColor from "../../assets/textures/monster-cloth-color.webp";
import clothNormal from "../../assets/textures/monster-cloth-normal.webp";
import eyeColor from "../../assets/textures/monster-eye.webp";

export async function dress(object) {
  const maps = await loadAll([armsColor, armsNormal, armsRough, bodyColor, bodyNormal, bodyRough, clothColor, clothNormal, eyeColor, legsColor, legsNormal, legsRough, microShape], false);
  const [ac, an, ar, bc, bn, br, cc, cn, ec, lc, ln, lr, micro] = maps;
  for (const m of maps) m.anisotropy = 8;
  for (const m of [ac, bc, cc, ec, lc]) m.colorSpace = SRGBColorSpace;
  micro.wrapS = micro.wrapT = RepeatWrapping;
  for (const m of [cc, cn]) { m.wrapS = m.wrapT = RepeatWrapping; m.repeat.set(2.4, 2.4); }
  // fire: how bright it burns, for the blood that shines through ears and nose.
  const uniforms = { uFire: { value: new Vector3(FIRE.x, FIRE.y + 0.1, FIRE.z) }, uGlow: { value: new Color(1, 0.42, 0.16) }, uShine: { value: 0 }, uTapetum: { value: 1 }, uMicro: { value: micro } };
  const skin = (map, normalMap, roughnessMap, thin) => {
    const m = new MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 1, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt, vLies, vFaces;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLies = position; vFaces = normal;").replace("#include <project_vertex>", "#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vAt, vLies, vFaces; uniform vec3 uFire, uGlow; uniform sampler2D uMicro; vec4 micro; float microOn;
        // Furrows and pores, laid on him from three sides as he sat for the painter:
        // too fine for his own pictures. Slope in xy, height in z.
        vec4 skinNear(float s) { vec3 w = pow(abs(normalize(vFaces)), vec3(5.)); w /= w.x + w.y + w.z;
          vec3 a = texture2D(uMicro, vLies.zy * s).rgb - vec3(.5, .5, 0.), b = texture2D(uMicro, vLies.xz * s + .37).rgb - vec3(.5, .5, 0.), c = texture2D(uMicro, vLies.xy * s + .61).rgb - vec3(.5, .5, 0.);
          return vec4(vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.xy, 0.) * w.z, a.z * w.x + b.z * w.y + c.z * w.z); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
          micro = skinNear(17.) * .62 + skinNear(41.) * .38; microOn = texture2D(roughnessMap, vRoughnessMapUv).b;
          diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.62, .5, .44), vec3(1.13, 1.12, 1.1), smoothstep(.3, .78, micro.w)), microOn);`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + microOn * .3 * (.62 - micro.w), .2, 1.);`)
        // Light goes a little way into skin: the edge of the shade is wide and red.
        // Along the line where the light ends small relief would tear it to rags: the skin
        // there is lit by its large shape.
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), R1 = cross(py, normal), R2 = cross(normal, px); float det = dot(px, R1);
            vec3 slope = micro.xyz * 2. * microOn; normal = normalize(abs(det) * normal - sign(det) * (dot(slope, dFdx(vLies)) * R1 + dot(slope, dFdy(vLies)) * R2)); }
          { vec3 far3 = normalize((viewMatrix * vec4(uFire - vAt, 0.)).xyz); normal = normalize(mix(nonPerturbedNormal, normal, mix(.25, 1., smoothstep(.05, .5, abs(dot(nonPerturbedNormal, far3)))))); }`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          // Skin and the lit parts of him beside it give some light back into the dark side.
          #ifdef USE_ENVMAP
            reflectedLight.indirectDiffuse += .33 * BRDF_Lambert(diffuseColor.rgb) * getIBLIrradiance(-normal);
          #endif
          { vec3 toFire = uFire - vAt; float far2 = dot(toFire, toFire); vec3 L = normalize((viewMatrix * vec4(toFire, 0.)).xyz);
            float facing = dot(normal, L), edge = smoothstep(-.45, .1, facing) * (1. - smoothstep(.0, .5, facing));
            reflectedLight.directDiffuse += uGlow * vec3(1., .22, .1) * diffuseColor.rgb * edge * .025 / far2;
            ${thin ? "float ear = texture2D(roughnessMap, vRoughnessMapUv).r;\n reflectedLight.directDiffuse += uGlow * vec3(1., .16, .05) * ear * clamp(-facing + .2, 0., 1.) * .1 / far2;" : ""} }`);
    };
    m.customProgramCacheKey = () => "monster-skin" + thin;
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
          { vec3 toFire = uFire - vAt, L = normalize((viewMatrix * vec4(toFire, 0.)).xyz), V = normalize(vViewPosition); float rim = pow(1. - clamp(dot(normal, V), 0., 1.), 4.);
            reflectedLight.directDiffuse += uGlow * vec3(1., .5, .22) * rim * clamp(.15 - dot(L, V), 0., 1.) * (.3 + diffuseColor.rgb) * .2 / dot(toFire, toFire); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
        // Threads stand out from the gaps between them.
        { float l = dot(sampledDiffuseColor.rgb, vec3(.33)); diffuseColor.rgb *= clamp(pow(l / .27, 1.4), .45, 1.6); }
        // Years of grease, soot and sweat, darkest at the hem and along the spine.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(1., .95, .86), .55);
        float big = n3(vLies * 5.) * .6 + n3(vLies * 13.) * .3 + n3(vLies * 41.) * .1, low = smoothstep(.75, .35, vLies.y);
        diffuseColor.rgb *= mix(1.15, .42, smoothstep(.3, .72, big + low * .22));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, .86, .62), smoothstep(.45, .7, n3(vLies * 3.1 + 7.)));
        ${name === "smock" ? `// Sewn down the back with thick thread, and mended once.
        if (vLies.z > -.3) { float u = vLies.x - .3 + .004 * (n3(vLies * 20.) - .5), y = vLies.y, dash = step(.35, fract(y * 74. + n3(vLies * 40.)));
          diffuseColor.rgb *= 1. - .7 * smoothstep(.0045, .0015, abs(u));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .16, .1), .38 * dash * smoothstep(.0022, .001, abs(abs(u) - .009)));
          vec2 q = mat2(.98, -.17, .17, .98) * vec2(vLies.x - .455, y - .93); vec2 e = abs(q) - vec2(.062, .078) + .022 * (n3(vLies * 17. + 5.) - .5); float d = max(e.x, e.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .6, .62) + vec3(.012, .013, .014), smoothstep(.001, -.001, d));
          diffuseColor.rgb *= 1. - .65 * smoothstep(.004, .001, abs(d));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .16, .1), .3 * step(.45, fract((q.x + q.y) * 74. + n3(vLies * 40.))) * smoothstep(.002, .0008, abs(d + .009))); }` : ""}`);
    };
    m.customProgramCacheKey = () => "monster-cloth" + name;
    return m;
  };
  const eye = new MeshStandardMaterial({ map: ec, roughness: 0.05, metalness: 0, emissive: 0xffffff });
  eye.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <project_vertex>", "#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uShine, uTapetum; uniform vec3 uFire, uGlow; varying vec3 vAt;")
      // A wet ball: the clear front is a mirror, and what it mirrors is the fire, small and
      // bent, a warm window low down and a fainter one on the wet edge of the lid.
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        { vec3 toFire = uFire - vAt, L = normalize((viewMatrix * vec4(toFire, 0.)).xyz), V = normalize(vViewPosition), R = reflect(-V, normal), up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), across = normalize(cross(up, L));
          vec2 q = vec2(dot(R, across), dot(R, up) - dot(L, up)) / vec2(.2, .15); float seen = smoothstep(1.25, .55, length(q)) * step(0., dot(R, L)), edge = .04 + .5 * pow(1. - clamp(dot(normal, V), 0., 1.), 4.);
          reflectedLight.directSpecular += uGlow * (seen * 5. + .25 * smoothstep(2.6, .6, length(q)) * step(0., dot(R, L))) * edge * 2.;
          // And the moonlit window, cold and square, with its bars.
          vec3 W = R; W = normalize((vec4(R, 0.) * viewMatrix).xyz); float t = (2.1 - vAt.x) / max(W.x, 1e-3); vec2 at = (vAt.yz + W.yz * t - vec2(1.725, .425)) / vec2(.375, .325); vec2 bar = abs(fract(at * 1.5 + .5) - .5);
          float pane = step(.001, W.x) * smoothstep(1.12, .92, max(abs(at.x), abs(at.y))) * smoothstep(.02, .1, min(bar.x, bar.y));
          reflectedLight.directSpecular += vec3(.35, .52, .9) * pane * edge * 6.; }`)
      // The upper lid shades the ball under it.
      .replace("#include <map_fragment>", `#include <map_fragment>
        diffuseColor.rgb *= mix(.95, .3, smoothstep(-.02, .15, vMapUv.y - .5));`)
      // The mirror behind the pupil gives back what comes from where you stand.
      .replace("#include <emissivemap_fragment>", `{ float r = length(vMapUv - .5), p = smoothstep(.088, .05, r), back = pow(clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.);
        totalEmissiveRadiance = vec3(.34, .27, .08) * (p + .05 * smoothstep(.2, .08, r)) * back * uShine * uTapetum * mix(.03, 1., smoothstep(.85, 1.5, length(vViewPosition))); }`);
  };
  const materials = { arms: skin(ac, an, ar, false), shins: skin(lc, ln, lr, false), body: skin(bc, bn, br, true), smock: cloth(0x9a8a70, "smock"), breeches: cloth(0x5d5349), hair: new MeshStandardMaterial({ color: 0x86725c, roughness: 0.5, side: DoubleSide }), mouth: new MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }), eyeL: eye, eyeR: eye };
  object.traverse((o) => { if (!o.isMesh) return; o.material = materials[o.name] ?? materials.body; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; });
  return {
    materials, uniforms,
    // 0 to about 3: how strongly his eyes give the light back.
    tapetum(v) { uniforms.uTapetum.value = v; },
    // The brightness and colour of the fire in the room, for ears and nose.
    fire(color, strength = 1) { uniforms.uGlow.value.copy(color).multiplyScalar(strength); },
    shine(v) { uniforms.uShine.value = v; },
    update() {},
  };
}
