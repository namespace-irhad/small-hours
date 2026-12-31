// Front-plane bake and expressions in the observer's skinned head. The neck
// and skull keep their bind joints. Measurements below are bind millimetres.
import { BufferAttribute, SRGBColorSpace, Vector3 } from "three";
import { loadAll } from "../render/load.js";
import color from "../../assets/character/portrait-color.webp";
import shape from "../../assets/character/portrait-shape.webp";
import { ease } from "./pattern.js";

const { min, max, abs, exp, atan2, sin, cos, sign } = Math;
const hill = (x, r) => exp(-((x / r) ** 2));
let maps;

function sculpt(g) {
  const { position: p, uv, color } = g.attributes;
  const feature = new BufferAttribute(new Float32Array(p.count * 4), 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000, y = p.getY(i) * 1000, z = p.getZ(i) * 1000;
    const side = sign(x), u = abs(x), front = 1 - ease(z, 1.6, 5.3);
    const cheek = hill(u - 5.45, 2.8) * hill(y - 168.7, 2.33);
    const mouth = hill(u - 2.6, 1.27) * hill(y - 164, .94);
    const nose = hill(x, 1.35) * hill(y - 168.2, 2.16);
    const jaw = hill(y - 161.8, 3.26) * ease(u, 1.56, 6.03);
    const brow = hill(y - 173.94, .9) * hill(u - 3.49, 2.25);
    const inner = uv.getY(i) > .999 && uv.getX(i) > .79;
    const globe = uv.getY(i) < -.21 && uv.getX(i) < .09;
    const iris = u - 3.41, line = y - 171.73 - .047 * iris;
    const socket = globe ? 1 : (1 - ease(abs(line), .55, 1.68)) * (1 - ease(abs(iris), 1.27, 2.02)) * front;
    const ear = ease(u, 8.5, 9.8) * hill(y - 170, 2.9);
    const lift = (side === 1 ? .48 : .034) * mouth;
    const X = x + side * (.58 * jaw + .36 * cheek + .13 * socket * iris + .53 * ear) + .24 * nose * front;
    const Y = y + (lift - .21 * nose + .18 * line * socket + (side < 0 ? .17 : -.08) * brow) * front - .21 * ear;
    const Z = z - (.27 * cheek + .24 * nose + .28 * brow + .19 * hill(y - 160, 1.8)) * front;
    p.setXYZ(i, X * .001, Y * .001, Z * .001);
    // A closing lid pulls the skin over the globe. Carry the edge and tuck
    // the following fold into the upper socket. The lower lid moves less.
    const close = (line > .01 ? -.18 - 1.19 * line : -.064 - 1.03 * line) * socket;
    feature.setXYZW(i, globe ? 1 : 0, front, close * .001, brow * front * .00034);
    uv.setXY(i, (x + 12) / 24, (186 - y) / 32);
    if (inner) color.setXYZ(i, .21, .098, .077);
    else if (!globe) {
      const g = color.getX(i);
      color.setXYZ(i, g, g * (1 - .15 * ear), g * (1 - .19 * ear));
    }
  }
  g.setAttribute("feature", feature);
  g.computeVertexNormals();
}

function finish(m, gaze, blink) {
  const base = m.onBeforeCompile;
  m.normalScale.setScalar(.63);
  m.onBeforeCompile = shader => {
    base.call(m, shader);
    shader.uniforms.uGaze = gaze;
    shader.uniforms.uLid = blink;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 feature;
        varying vec4 vFace;
        uniform vec3 uGaze;
        uniform float uLid;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vFace = vec4(position.xy * 1000., feature.xy);
        if (feature.x > .5) {
          transformed.z += .00042 * uLid;
        } else {
          transformed.y += uLid * feature.z + uGaze.z * feature.w;
          transformed.z -= .00021 * uLid * smoothstep(.00001, .00034, abs(feature.z));
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec4 vFace;
        uniform vec3 uGaze;
        uniform float uLid;`)
      .replace("#include <map_fragment>", `
        vec3 pores = texture2D(normalMap, vNormalMapUv).rgb;
        vec3 pigment = texture2D(map, vMapUv).rgb;
        vec3 preshade = vec3(.35, .165, .095);
        vec2 iris = vec2(vFace.x - sign(vFace.x) * 3.383, vFace.y - 171.745) - uGaze.xy;
        float r = length(iris);
        bool eye = vFace.z > .5;
        diffuseColor.rgb *= mix(preshade, pigment, vFace.w);
        if (eye) {
          // The iris lies behind the cornea. Its irregular spokes, amber ring,
          // dark limb and pupil share the direction of the actor's attention.
          float angle = atan(iris.y, iris.x);
          float fiber = .54 + .19 * sin(angle * 33. + r * 4.)
                            + .11 * cos(angle * 27. - r * 2.);
          vec3 hazel = mix(vec3(.021, .033, .018), vec3(.23, .113, .038), fiber);
          float fill = 1. - smoothstep(.59, .76, r);
          vec3 irisColor = mix(vec3(.009, .006, .005), hazel, fill);
          irisColor = mix(vec3(.004, .003, .003), irisColor, smoothstep(.39, .45, r));
          float cover = .69 - .4 * smoothstep(.09, .62, iris.y) - .2 * uLid;
          diffuseColor.rgb = mix(irisColor, vec3(.69, .57, .42), smoothstep(.77, .83, r)) * cover;
        }`)
      .replace("#include <roughnessmap_fragment>", `
        float roughnessFactor = eye ? .18 : mix(.71, pores.z, vFace.w);`)
      .replace("#include <normal_fragment_maps>", `
        vec2 tilt = eye ? vec2(0.) : vFace.w * normalScale * (pores.xy * 2. - 1.);
        normal = normalize(tbn * vec3(tilt, sqrt(max(.01, 1. - dot(tilt, tilt)))));`)
      .replace("skinThin = .12;", "skinThin = eye ? .012 : .095;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        if (eye) {
          // The small corneal glint has to disappear when the practicals
          // are dark. Modulate its strength with the light that reaches us.
          vec3 light = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
          float spot = 1. - smoothstep(.048, .156, length(iris - vec2(.24, .18)));
          reflectedLight.directSpecular += spot * min(light * 98., vec3(1.4));
        }`);
  };
  m.customProgramCacheKey = () => "thief-portrait";
}

export async function portrait(mesh) {
  const [c, n] = await (maps ??= loadAll([color, shape], false));
  c.colorSpace = SRGBColorSpace;
  c.anisotropy = n.anisotropy = 4;
  const gaze = { value: new Vector3() }, blink = { value: 0 };
  sculpt(mesh.geometry);
  mesh.material.map = c;
  mesh.material.normalMap = n;
  finish(mesh.material, gaze, blink);
  const intervals = [3.85, 4.47, 3.27, 5.18, 3.12, 4.82];
  let time = 0, next = 2.84, cycle = 0, last = null;
  return function glance(dt, yaw, pitch, alert, busy) {
    const step = min(dt, .1);
    time += step;
    if (time > next + .24) next += intervals[cycle++ % intervals.length];
    const t = time - next;
    blink.value = ease(t, 0, .065) * (1 - ease(t, .095, .229));
    const turn = last === null ? 0 : atan2(sin(yaw - last), cos(yaw - last));
    last = yaw;
    const lead = min(.245, max(-.245, -turn * .061 / max(step, .0001)));
    const shift = 1 - exp(-step * 21);
    const g = gaze.value;
    g.x += shift * (lead - g.x);
    g.y += shift * (.143 * sin(pitch) - .086 * busy - g.y);
    g.z += (1 - exp(-step * 6)) * (max(0, min(1, alert)) - g.z);
  };
}
