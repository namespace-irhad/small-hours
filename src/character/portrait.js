// Front-plane bake and expressions in the observer's skinned head. The neck
// and skull keep their bind joints. Measurements below are bind millimetres.
import { BufferAttribute, SRGBColorSpace, Vector3 } from "three";
import { loadAll } from "../render/load.js";
import color from "../../assets/character/portrait-color.webp";
import shape from "../../assets/character/portrait-shape.webp";
import { eyes, IRIS } from "./eyes.js";
import { ease } from "./pattern.js";

const { min, max, abs, exp, atan2, sin, cos, sign } = Math;
const hill = (x, r) => exp(-((x / r) ** 2));
let maps;

function sculpt(g) {
  const { position: p, uv, color } = g.attributes;
  const affect = new BufferAttribute(new Float32Array(p.count * 3), 3);
  const feature = new BufferAttribute(new Float32Array(p.count * 4), 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000, y = p.getY(i) * 1000, z = p.getZ(i) * 1000;
    const side = sign(x), u = abs(x), front = 1 - ease(z, 1.6, 5.3);
    const cheek = hill(u - 5.45, 2.8) * hill(y - 168.7, 2.33);
    const mouth = hill(u - 2.57, 1.49) * hill(y - 164, 1.17);
    const nose = hill(x, 1.35) * hill(y - 168.2, 2.16);
    const lip = hill(x, 2.62) * hill(y - 163.91, 1.11);
    const jaw = hill(y - 161.8, 3.26) * ease(u, 1.56, 6.03);
    const brow = hill(y - 173.86, 1.11) * hill(u - 3.49, 2.7);
    const inner = uv.getY(i) > .999 && uv.getX(i) > .79;
    const globe = uv.getY(i) < -.21 && uv.getX(i) < .09;
    const iris = u - 3.41, line = y - 171.73 - .047 * iris;
    const socket = globe ? 1 : (1 - ease(abs(line), .55, 1.68)) * (1 - ease(abs(iris), 1.27, 2.02)) * front;
    const ear = ease(u, 8.5, 9.8) * hill(y - 170, 2.9);
    const lift = (side === 1 ? .64 : .171) * mouth;
    const X = x + side * (.412 * jaw + .356 * cheek + .069 * socket * iris + .67 * ear)
      + (.21 * nose + side * (.22 * lift - .076 * brow)) * front;
    const Y = y + (.78 * hill(y - 157.6, 2.72) + lift + (side > 0 ? .248 : .09) * cheek - .12 * lip - .16 * nose
      + .112 * line * socket + (side < 0 ? .17 : -.08) * brow) * front - .21 * ear;
    const Z = z - (.34 * cheek + .27 * nose + .28 * brow + .144 * hill(y - 160, 1.8)
      + .11 * lip - .23 * lift) * front;
    p.setXYZ(i, X * .001, Y * .001, Z * .001);
    // A closing lid pulls the skin over the globe. Carry the edge and tuck
    // the following fold into the upper socket. The lower lid moves less.
    const corner = (abs(X) - 3.60) / 1.43;
    const bell = Math.sqrt(max(0, 1 - corner * corner));
    const edge = 171.764 + .058 * corner;
    const upper = edge + .483 * bell, lower = edge - .411 * bell;
    const above = Y > edge;
    const crease = 171.625 + .07 * corner + .139 * corner * corner;
    const from = above ? min(Y, upper) : max(Y, lower);
    const close = (crease - from) * socket;
    const lash = (1 - ease(abs(Y - upper), .039, .153)) * (.58 + .42 * bell) * socket;
    feature.setXYZW(i, globe ? 1 : -lash, front, close * .001, brow * front * .000397);
    affect.setXYZ(i, (line > 0 ? -.079 : .112) * socket * .001, .000169 * cheek * front,
      (side > 0 ? .000386 : .000131) * mouth * front);
    uv.setXY(i, (x + 12) / 24, (186 - y) / 32);
    if (inner) color.setXYZ(i, .21, .098, .077);
    else if (!globe) {
      const hollow = hill(z - 5.25, 1.72) * hill(y - 170.24, 1.59);
      const g = color.getX(i) * (1 - .42 * ear * hollow);
      // The original tint is a normalized byte. Values above one wrap
      // into the bottom of the red channel at the outer helix.
      color.setXYZ(i, min(1, g * (1 + .29 * ear)), g * (1 - .21 * ear), g * (1 - .25 * ear));
    }
  }
  g.setAttribute("feature", feature);
  g.setAttribute("affect", affect);
  eyes(g);
  g.computeVertexNormals();
}

function finish(m, gaze, blink, mood) {
  const base = m.onBeforeCompile;
  m.normalScale.setScalar(.63);
  m.onBeforeCompile = shader => {
    base.call(m, shader);
    shader.uniforms.uGaze = gaze;
    shader.uniforms.uLid = blink;
    shader.uniforms.uMood = mood;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 feature;
        attribute vec3 affect;
        uniform vec3 uMood;
        varying vec4 vFace;
        varying float vLidY;
        uniform vec3 uGaze;
        uniform float uLid;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vFace = vec4(position.xy * 1000., feature.xy);
        if (feature.x > .5) {
          transformed.z += .000079 * uLid;
        } else {
          float narrow = uMood.y * (1. - uLid);
          transformed.y += uLid * feature.z + uMood.x * feature.w;
          transformed.y += narrow * (affect.x + affect.y) - uMood.z * affect.z;
          transformed.x -= sign(position.x) * (.49 * uMood.z * affect.z + .12 * narrow * affect.y);
          transformed.z -= .00026 * uLid * smoothstep(.00001, .00034, abs(feature.z));
          transformed.z -= (.21 * uMood.y * affect.y + .25 * uMood.z * affect.z);
        }
        vLidY = transformed.y * 1000.;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec4 vFace;
        varying float vLidY;
        uniform vec3 uGaze;
        uniform float uLid;`)
      .replace("#include <map_fragment>", `
        vec3 pores = texture2D(normalMap, vNormalMapUv).rgb;
        vec3 pigment = texture2D(map, vMapUv).rgb;
        vec3 preshade = vec3(.35, .165, .095);
        vec2 iris = vec2(vFace.x - sign(vFace.x) * (${IRIS[0]} - uGaze.z), vFace.y - ${IRIS[1]}) - uGaze.xy;
        float r = length(iris);
        bool eye = vFace.z > .5;
        diffuseColor.rgb *= mix(preshade, pigment, vFace.w);
        // The root of the lashes is on the upper lid. It must survive
        // a closed eye and the much coarser mips seen across the room.
        float lashes = smoothstep(.04, .78, -vFace.z);
        // A thin folded rim remains when the lids meet. Resolve the
        // dark hairline on the posed skin even where the upper lid's
        // sparse ring has stepped past the painted root.
        float corner = (abs(vFace.x) - 3.60) / 1.43;
        float fold = vLidY - (171.625 + .07 * corner + .139 * corner * corner);
        float seam = smoothstep(.68, .99, uLid) * (1. - smoothstep(.71, 1.14, abs(corner)));
        float feather = clamp(fwidth(fold), .041, .23);
        float ink = min(1., .104 / feather) * vFace.w;
        lashes = max(lashes, seam * ink * (1. - smoothstep(.031, .082 + feather, abs(fold))));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.092, .065, .064), lashes);
        if (eye) {
          // The iris lies behind the cornea. Its irregular spokes, amber ring,
          // dark limb and pupil share the direction of the actor's attention.
          float angle = atan(iris.y, iris.x);
          float fiber = .54 + .19 * sin(angle * 33. + r * 4.)
                            + .11 * cos(angle * 27. - r * 2.);
          vec3 hazel = mix(vec3(.019, .046, .038), vec3(.223, .157, .068), fiber);
          hazel += vec3(.072, .035, .006) * (1. - smoothstep(.41, .56, r));
          float fill = 1. - smoothstep(.623, .786, r);
          vec3 irisColor = mix(vec3(.009, .006, .005), hazel, fill);
          irisColor = mix(vec3(.004, .003, .003), irisColor, smoothstep(.376, .43, r));
          float cover = .71 - .41 * smoothstep(.06, .538, iris.y) - .36 * uLid;
          diffuseColor.rgb = mix(irisColor, vec3(.57, .457, .355), smoothstep(.78, .878, r)) * cover;
        }`)
      .replace("#include <roughnessmap_fragment>", `
        float roughnessFactor = eye ? .235 : mix(mix(.71, pores.z, vFace.w), .94, lashes);`)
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
  const mood = { value: new Vector3() };
  finish(mesh.material, gaze, blink, mood);
  const intervals = [3.85, 4.47, 3.27, 5.18, 3.12, 4.82];
  let time = 0, next = 2.84, cycle = 0, last = null;
  function glance(dt, yaw, pitch, alert, busy) {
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
    const face = mood.value;
    const startle = ease(alert, .08, .8), attend = busy * (1 - startle);
    g.y += shift * (.159 * sin(pitch) - .104 * attend + .075 * startle - g.y);
    // Converge at the hand when the eye-line drops to the near field.
    g.z += shift * (.012 + .058 * attend - g.z);
    face.x += (1 - exp(-step * 9)) * (startle - .33 * attend - face.x);
    face.y += (1 - exp(-step * 10)) * (attend - face.y);
    face.z += (1 - exp(-step * 5.6)) * (startle + .47 * attend - face.z);
  }
  return { glance, mood };
}
