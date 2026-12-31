import { Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { MOON } from "../layout.js";

// The night outside the window. It is drawn by direction, not by place, so it stands
// still behind the bars and the branch when the eye moves: far away. The moon hangs
// where its light comes from; from the patch on the floor one can see it.
export const dawn = { value: 0 };
export function nightSky() {
  const uniforms = { uTime: { value: 0 }, uDay: dawn, uMoon: { value: new Vector3(-MOON.x, -MOON.y, -MOON.z).normalize() } };
  const object = new Mesh(new PlaneGeometry(9, 7), new ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vWay; void main() { vec4 p = modelMatrix * vec4(position, 1.); vWay = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: /* glsl */`
      uniform float uTime, uDay; uniform vec3 uMoon; varying vec3 vWay;
      float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
      float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.1 + 3.1) * .27 + noise(p * 4.3 + 9.) * .15 + noise(p * 8.9 + 4.) * .08; }
      // A wooded slope: the ground, and the points of the firs on it.
      float fir(float a, float wide, float seed) { float c = a / wide, i = floor(c), k = hash(vec2(i, seed)), x = abs(fract(c) - .35 - .3 * hash(vec2(i, seed + 4.))); x += .05 * abs(fract(x * 9. + k) - .5); return max(0., k * 1.25 - .15 - x * (2.6 + 2. * k)) * wide * 1.1; }
      float ridge(float a, float high, float wide) { return high + .07 * noise(vec2(a * 2.3, high * 40.)) + .02 * noise(vec2(a * 14., high)) + max(fir(a, wide, high), max(fir(a + .37 * wide, wide * .8, high + 2.), fir(a, wide * .37, high + 5.))) + .003 * noise(vec2(a * 260., 1.)); }
      void main() {
        vec3 d = normalize(vWay); float up = d.y / length(d.xz), a = d.z / max(d.x, .05), near = dot(d, uMoon);
        vec3 c = mix(vec3(.0066, .0076, .0096), vec3(.0012, .0018, .0033), smoothstep(.1, .6, up));
        vec2 p = vec2(a, up * 2.4) * 3.1 + uTime * vec2(.007, .001);
        float cloud = smoothstep(.36, .7, fbm(p + .8 * fbm(p * 1.4 + 3.))), halo = exp((near - 1.) * 9.) * .16 + exp((near - 1.) * 60.) * .5 + exp((near - 1.) * 500.);
        vec2 cell = vec2(a, up) * 34., at = floor(cell); float s = hash(at + 7.); vec2 o = fract(cell) - .25 - .5 * vec2(hash(at + 1.), hash(at + 5.));
        c += vec3(.9, .95, 1.) * step(.86, s) * (s - .86) * .9 * exp(-dot(o, o) * 900.) * (1. - cloud) * smoothstep(.12, .4, up);
        c += vec3(.030, .036, .046) * halo * (.5 + .9 * cloud);
        c = mix(c, vec3(.0052, .0061, .0078) + vec3(.05, .056, .064) * halo, cloud * .75);
        float disc = smoothstep(.99984, .99988, near);
        c += vec3(1., .97, .88) * disc * (.65 + .5 * noise(vec2(a, up) * 190.)) * (1. - .75 * cloud);
        float mist = noise(vec2(a * 2. + uTime * .01, 4.));
        c = mix(c, vec3(.0026, .0032, .0043) + vec3(.0022, .0026, .0033) * mist * smoothstep(.25, .1, up), smoothstep(.003, -.003, up - ridge(a, .16, .017)));
        c = mix(c, vec3(.0007, .0009, .0014) + vec3(.003, .0036, .0046) * mist * smoothstep(.13, .02, up), smoothstep(.003, -.003, up - ridge(a + 3.7, .085, .038)));
        if (uDay > 0.) {
          float veil = fbm(p * .7 + 8.), k = uDay * uDay;
          vec3 low = mix(vec3(.05, .06, .09), mix(vec3(1.5, .86, .5), vec3(1.7, 1.45, 1.25), uDay), k), high = mix(vec3(.012, .018, .034), vec3(.62, .8, 1.1), k);
          vec3 sky = mix(low, high, smoothstep(.08, .62, up)) * (.8 + .45 * veil * cloud) * (.25 + 1.5 * k);
          float far = smoothstep(.003, -.003, up - ridge(a, .16, .017)), close = smoothstep(.003, -.003, up - ridge(a + 3.7, .085, .038));
          sky = mix(sky, low * (.22 + .2 * mist) * (.3 + k), far); sky = mix(sky, low * (.05 + .1 * mist) * (.3 + k), close);
          c = mix(c, sky, smoothstep(0., .25, uDay));
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  object.position.set(3.7, 2.6, 0.4);
  object.rotation.y = -Math.PI / 2;
  return { object, update: (t) => (uniforms.uTime.value = t) };
}
