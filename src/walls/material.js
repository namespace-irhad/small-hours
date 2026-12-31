// Made by make-material.cjs out of src/room/material.js. Do not edit.
import { DoubleSide, MeshStandardMaterial, Vector2, Vector3, Vector4 } from "three";

// One shader for everything that stands still, and for the food. Two baked
// lights: the glow of the fire, which flickers, and moon and candle, which don't.
// Vertex colour carries tint and wear (stored as a root, up to 2), its alpha the
// roughness. A roughness above 1.5 marks what still burns.
export const shared = {
  uFire: { value: 1 }, uTime: { value: 0 }, uGlow: { value: 1 }, uCandle: { value: 1 },
  uFireLight: { value: null }, uColdLight: { value: null }, uTops: { value: null }, uGrain: { value: null },
  uFlame: { value: new Vector3() },
  uWarmFrom: { value: [[-0.5, 0.16, 1.95], [-1.46, 0.17, 1.95], [1.35, 0.15, 2.0]].map((p) => new Vector3(...p)) },
  uCoolFrom: { value: [[-2.25, 0.16, 2.75], [-2.25, 0.12, 3.2], [-3.75, 0.12, 0.95], [-5, 0.12, 0.65], [-4.6, 0.16, 0.65], [-5, 0.12, 1.35], [0.612, 0.12, 2.5]].map((p) => new Vector3(...p)) },
  uToward: { value: new Vector3(0.3, 0.75, -1.5) }, // where most of the flickering light comes from
  uCarried: { value: new Vector3() }, uCarriedLight: { value: new Vector3() }, // his lantern: where, and colour times strength
  uStill: { value: new Vector2(1, 1) }, uDay: { value: new Vector3() }, // how much of the moon and of the candle there is; daylight
  uWinAt: { value: new Vector4(1.6, 1.72, 0.42, 0.5) }, uWinTo: { value: new Vector3(1, 0.25, 0) }, // the window of the room: where, how big (below 0: also where the moon never came), which way out
  uReach: { value: new Vector4(1, 1, 1, 1) }, // which of the four lamps get into this room
  uLift: { value: new Vector2(2.6, 3.2) }, // how much of the baked fire and the baked cold light is shown
};
const noise = /* glsl */`
  float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
    return mix(mix(mix(hash3(i), hash3(i + o.yxx), f.x), mix(hash3(i + o.xyx), hash3(i + o.yyx), f.x), f.y),
      mix(mix(hash3(i + o.xxy), hash3(i + o.yxy), f.x), mix(hash3(i + o.xyy), hash3(i + o.yyy), f.x), f.y), f.z);
  }`;

// fill: for things that get carried, the two lights as plain numbers.
export function roomMaterial({ map, shape, grain = 0, relief = 1, fill = null, light = null }) {
  const material = new MeshStandardMaterial({ map, normalMap: shape, roughness: 1, metalness: 0, vertexColors: true, side: DoubleSide });
  const own = { uGrainScale: { value: grain }, uFillFire: { value: new Vector3(...(fill?.[0] ?? [0, 0, 0])) }, uFillCold: { value: new Vector3(...(fill?.[1] ?? [0, 0, 0])) }, uBaked: { value: fill ? 0 : 1 }, ...light };
  material.defines = { HOUSE: 1, ...material.defines };
  material.normalScale.setScalar(relief);
  material.userData.fill = own;
  material.customProgramCacheKey = () => "ways";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 uv1; varying vec2 vLight; varying vec3 vPlace;")
      .replace("#include <color_vertex>", "vColor = vec4(color * color * 2.);")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvLight = uv1; vPlace = (modelMatrix * vec4(transformed, 1.)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vLight; varying vec3 vPlace;
        uniform sampler2D uFireLight, uColdLight, uGrain; uniform vec2 uTops, uLift; uniform float uFire, uTime, uGlow, uCandle, uGrainScale, uBaked; uniform vec3 uWarmFrom[3], uCoolFrom[7]; uniform vec3 uFillFire, uFillCold, uFlame, uToward; uniform vec3 uCarried, uCarriedLight; uniform vec4 uReach; uniform vec2 uStill; uniform vec3 uDay, uWinTo; uniform vec4 uWinAt;
        ${noise}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec4 packed = texture2D(normalMap, vNormalMapUv);
        vec3 grain = uGrainScale > 0. ? texture2D(uGrain, vMapUv * uGrainScale).xyz : vec3(.5);
        diffuseColor.rgb *= .7 + .6 * grain.z;`)
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.rgb;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(packed.b * min(vColor.a, 1.2) * (1.12 - .24 * grain.z), .12, 1.);")
      .replace("#include <normal_fragment_maps>", `
        vec3 bare = normal, mapN; mapN.xy = (packed.xy * 2. - 1.) * normalScale + (grain.xy * 2. - 1.) * .4;
        mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)));
        normal = normalize(tbn * mapN);`)
      .replace("#include <emissivemap_fragment>", `
        if (vColor.a > 1.5) { // char: black, cracked across the grain, fire in some of the cracks and underneath, thin grey ash on what looks up
          float kind = smoothstep(1.5, 1.8, vColor.a), up = (vec4(bare, 0.) * viewMatrix).y, slow = uTime * .16;
          float fine = noise3(vPlace * 160.), piece = noise3(vPlace * 24. + 4.), grainy = noise3(vPlace * vec3(28., 210., 210.));
          // Cracks: where bent sheets of noise pass through their middle. No two alike, many end nowhere.
          vec3 bent = vPlace + .012 * (vec3(noise3(vPlace * 55.), noise3(vPlace * 55. + 9.), noise3(vPlace * 55. + 21.)) - .5);
          float across = abs(noise3(bent * vec3(120., 34., 34.)) - .5), length_ = abs(noise3(bent * vec3(22., 95., 95.) + 5.) - .5), open = noise3(vPlace * 19. + 13.);
          float crack = (1. - smoothstep(.0, .012 + .06 * open * open, min(across, length_ * 1.3))) * smoothstep(.25, .6, open);
          // The glow wanders through the bed like breath.
          float breath = noise3(vec3(vPlace.xz * 6., slow)) * .65 + noise3(vec3(vPlace.xz * 17. + 5., slow * 2.7)) * .35;
          float zone = exp(-pow(abs(vPlace.x - .3) / .4, 4.) - pow((vPlace.z + 2.14) / .13, 2.)), below = smoothstep(.27, .12, vPlace.y);
          float skin = smoothstep(-.3, .75, up + (fine - .5) * .6), alive = smoothstep(.3, .72, breath + .3 * (piece - .5));
          float heat = zone * (.25 + alive) * max(crack * (.35 + .5 * below), (1. - .9 * skin) * smoothstep(.35, .7, piece) * below) * (.6 + .4 * kind) * uGlow;
          if (kind < .7) { // a log: charred into blocks that have shrunk apart, the fire sits deep between them
            vec2 at = vMapUv * vec2(.5, 1.) / vec2(.015, .026) + 1.5 * vec2(noise3(vPlace * 45.), noise3(vPlace * 45. + 7.)), cell = floor(at), in_ = at - cell; float one = 9., two = 9., own = 0.;
            for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 c = vec2(i, j), h = vec2(hash3(vec3(cell + c, 3.)), hash3(vec3(cell + c, 8.))), d = abs(c + .15 + .7 * h - in_); float far = max(d.x, d.y) * .7 + .3 * length(d); if (far < one) { two = one; one = far; own = h.x; } else two = min(two, far); }
            float edge = two - one, gap = 1. - smoothstep(.01, .05 + .09 * open, edge), tall = smoothstep(0., .4, edge) * .0045 + .0012 * grainy + .0015 * own;
            vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
            normal = normalize(abs(det) * normal - sign(det) * (clamp(dFdx(tall), -.004, .004) * r1 + clamp(dFdy(tall), -.004, .004) * r2));
            float core = exp(-pow((vPlace.x - .3) / .3, 2.) - pow((vPlace.z + 2.14) / .15, 2.)), deep = gap * (.15 + 1.1 * smoothstep(.38, .72, open)) * (.25 + .75 * below);
            heat = min(1.15, core * (.35 + alive) * (.85 * deep + (1. - .7 * skin) * below * smoothstep(.45, 1.05, piece + .55 * own) * (.6 + .4 * smoothstep(.45, .1, edge)) * 1.05)) * uGlow;
            totalEmissiveRadiance += vec3(1., .05 + .2 * heat, .003 + .03 * heat * heat) * heat * heat * 7.;
            roughnessFactor = .5 + .4 * own;
            float ash = smoothstep(.0, .9, up) * smoothstep(.5, .72, .55 * noise3(vPlace * 21. + 2.) + .25 * noise3(vPlace * 70.) + .3 * fine);
            diffuseColor.rgb = mix(vec3(.017, .0145, .013) * (.5 + .9 * own + .5 * grainy) * (1. - .9 * gap), vec3(.12, .113, .105) * (.3 + .9 * fine), ash * .75 * (1. - .8 * gap));
          } else {
          totalEmissiveRadiance += vec3(1., .07 + .2 * heat, .004 + .03 * heat * heat) * heat * heat * 6.;
          diffuseColor.rgb = mix(diffuseColor.rgb * .55 * (.4 + 1.2 * grainy) * (1. - .8 * crack), vec3(.15, .142, .135) * (.35 + .9 * fine), skin * (1. - .7 * crack) * smoothstep(.42, .78, noise3(vPlace * 17. + 2.) * .55 + .25 * noise3(vPlace * 60.) + .3 * fine));
          }
        }
        float near = distance(vPlace.xz, uFlame.xz);
        if (near < .045 && vPlace.y > uFlame.y - .16) { // tallow lets the flame through
          float drop = uFlame.y - .03 - vPlace.y;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .42, .12) * uCandle * .8 * exp(-max(drop, 0.) / .016) * smoothstep(.042, .02, near);
        }`)
      .replace("#include <lights_fragment_maps>", `
        vec3 fireLight = texture2D(uFireLight, vLight).rgb, coldLight = texture2D(uColdLight, vLight).rgb;
        fireLight = mix(uFillFire, fireLight * fireLight * uTops.x, uBaked) * uFire * uLift.x;
        if (uBaked > .5 && vPlace.z < 2.45) fireLight *= mix(.35, 1., smoothstep(.12, .4, abs(vPlace.x + 1.46)));
        coldLight = mix(uFillCold, coldLight * coldLight * uTops.y, uBaked) * uLift.y;
        { // Moon and candle lie in one picture. The candle is orange, the moon is not: so each can go out by itself, and the day comes the way the moonlight came.
          float moonPart = max(0., (coldLight.b - .2 * coldLight.r) / .9), candlePart = max(0., coldLight.r - .5 * moonPart), whole = moonPart + candlePart + 1e-6;
          coldLight *= mix(uStill.y, uStill.x, moonPart / whole);
          float open = pow(min(moonPart, .12), .62);
          vec3 day = uDay * open;
          if (uBaked > .5) { vec3 to = uWinAt.xyz - vPlace; float d2 = dot(to, to); to /= sqrt(d2); day += uDay * abs(uWinAt.w) * max(0., .15 + dot(geometryNormal, (viewMatrix * vec4(to, 0.)).xyz)) * max(.05, dot(to, uWinTo)) / (d2 + .25) * (uWinAt.w < 0. ? 1. : smoothstep(0., .16, open)); }
          coldLight += day;
        }
        // Baked light has no direction. Leaning it toward where most of it comes from lets the relief show in the shade.
        if (vPlace.z < -1.84 && uBaked > .5) fireLight *= mix(1., .55 + .55 * noise3(vec3(vPlace.xy * vec2(5., 3.5) - vec2(0., uTime * 1.7), uTime * 1.3)) + .35 * noise3(vec3(vPlace.xy * 11. - vec2(0., uTime * 3.1), uTime * 2.)), smoothstep(-1.84, -2.02, vPlace.z));
        
        // From where the light comes: the cracks and holes, near ones first.
        vec3 warm = vec3(0., .05, 0.), cool = vec3(0., .3, 0.), way; float far;
        for (int i = 0; i < 3; i++) { way = uWarmFrom[i] - vPlace; far = dot(way, way) + .004; warm += way / (far * far); }
        for (int i = 0; i < 7; i++) { way = uCoolFrom[i] - vPlace; far = dot(way, way) + .004; cool += way / (far * far); }
        vec3 toFire = (viewMatrix * vec4(normalize(warm), 0.)).xyz, toSky = (viewMatrix * vec4(normalize(cool), 0.)).xyz;
        vec3 mirrored = reflect(-geometryViewDir, geometryNormal);
        fireLight *= clamp((.55 + .45 * dot(geometryNormal, toFire)) / (.55 + .45 * dot(bare, toFire)), .3, 1.7);
        coldLight *= clamp((.6 + .4 * dot(geometryNormal, toSky)) / (.6 + .4 * dot(bare, toSky)), .35, 1.6);
        irradiance += fireLight + coldLight;
        if (uReach.w > .5) { vec3 way = uCarried - vPlace; float off2 = dot(way, way); irradiance += uCarriedLight * (.6 + .4 * dot(normal, normalize((viewMatrix * vec4(way, 0.)).xyz))) / (off2 + .7); }
        #ifdef RE_IndirectSpecular
          float tight = 1. - material.roughness;
          radiance += .6 * (fireLight * mix(1., pow(max(0., .5 + .5 * dot(mirrored, toFire)), 4.) * 4., tight) + coldLight) * RECIPROCAL_PI;
        #endif`);
  };
  return material;
}
