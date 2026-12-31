// A wheel by the landing opens the long shutter. The process lamp on the
// upper press can reach both lengths of shadow. The glass moves on cables.
// ShadowWays still decides exactly where each of the two openings is.
import * as T from "three";
import { remaining } from "../measure.js";
import { sights } from "./sights.js";

const tau = Math.PI * 2;
const face = (mesh) => { mesh.rotation.x = Math.PI / 2; return mesh; };
const flat = (mesh) => { mesh.rotation.x = -Math.PI / 2; return mesh; };

// Draw a thin, dusty column from the source to the part of the floor left
// clear between the round ends of the two neighbouring lengths of shadow.
function beam(k, root, net, control) {
  const e = net.find((edge) => edge.control === control);
  const pad = (n) => Math.max(...net.map((f) => f !== e && (n === f.a || n === f.b) ? f.width : 0));
  const a = pad(e.a), b = pad(e.b), u = (a + e.length - b) * .5 / e.length;
  const spot = new T.Vector3(e.x + u * e.dx, .001, e.z + u * e.dz);
  const r = new T.Vector2((e.length - a - b) * .5 + .021, e.width + .049);
  const lamp = new T.Vector3();
  const m = k.own(new T.ShaderMaterial({
    uniforms: {
      pits: { value: k.map }, t: { value: 0 }, spot: { value: spot },
      radius: { value: r }, lamp: { value: lamp }, fade: { value: 0 },
    },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform vec3 spot, lamp;
      uniform vec2 radius;
      varying vec3 from;
      varying vec2 uvRay, radial;
      void main() {
        float s = uv.y;
        vec3 p = mix(spot,lamp,s);
        vec2 wide = mix(radius,vec2(.026),s);
        p.xz += wide * position.xz;
        from = cameraPosition - p;
        radial = position.xz / wide;
        uvRay = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 from;
      varying vec2 uvRay, radial;
      uniform sampler2D pits;
      uniform float t, fade;
      void main() {
        vec4 dust = texture2D(pits, vec2(uvRay.x * 2. + t * .032,uvRay.y * .331 - t * .047));
        float toward = max(0.,dot(normalize(from.xz + .00001),normalize(radial)));
        float core = smoothstep(.06, .94, toward);
        float ash = .62 * dust.r + .38 * dust.g;
        float brightness = (.092 + .26 * pow(uvRay.y,4.)) * (.56 + ash) * core;
        gl_FragColor = vec4(vec3(1.14,.648,.19) * fade * brightness,1.);
      }`,
  }));
  const shape = new T.CylinderGeometry(1,1,1,24,9,true);
  const o = k.mesh(root, shape, m, 0, 0, 0, false);
  o.frustumCulled = false;
  return (at, t, charge) => {
    o.visible = e.cut;
    if (!o.visible) return;
    lamp.copy(at);
    m.uniforms.t.value = t;
    m.uniforms.fade.value = .6 + .4 * charge;
  };
}

function aperture(k, scenery, root, g) {
  const m = k.mat, x = -.818, y = .311, z = 1.225;
  const o = k.group(scenery, x, y, z);
  const dial = k.group(root, x, y, z);
  const lens = k.own(new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, open: { value: 0 }, pits: { value: k.map } },
    vertexShader: `varying vec2 v;
      void main(){
        v = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 v;
      uniform float t, open;
      uniform sampler2D pits;
      void main() {
        float r = length(v);
        vec2 contact = vec2(abs(v.x) - .72 * open, v.y);
        vec4 dust = texture2D(pits, contact * vec2(.31,.5));
        float seam = abs(fract(contact.y * 3.7 + .5) - .5);
        float rib = smoothstep(.31,.44,seam);
        float area = .076 + .721 * open;
        float shaft = 1. - smoothstep(area-.016,area,abs(v.x));
        float dotLight = .34 * sin(.7 * t + 2.1 * dust.g) + .7;
        vec3 iron = vec3(.016,.02,.031) + vec3(.081,.072,.054) * rib * (.54 + dust.r);
        float copper = 1. - smoothstep(.029,.067,abs(contact.x - .13));
        iron += vec3(.87,.52,.184) * (.41 + .66 * dust.g) * copper;
        vec3 core = vec3(3.77,1.16,.114) * (.29 + open * (.32 + .47 * dotLight));
        gl_FragColor = vec4(mix(iron,core,shaft) * (1. - .5 * r * r), 1.);
      }`,
  }));
  k.mesh(dial, new T.CircleGeometry(.163, 49), lens, 0, 0, .001, false);
  const pointer = k.group(dial, 0, 0, .004);
  k.box(pointer, m.brass, 0, .082, 0, .008, .166, .003);
  k.box(pointer, m.iron, 0, -.041, 0, .016, .054, .004);
  face(k.peg(pointer, m.copper, 0, 0, 0, .019, .006, 14));
  k.batch(pointer);
  for (let i = 0; i <= 17; i++) {
    const a = (i / 17 - .5) * Math.PI * 1.56;
    const tab = k.box(o, i % 3 === 0 ? m.edge : m.copper,
      .184 * Math.sin(a), .184 * Math.cos(a), .002, .005, i % 3 ? .011 : .018, .004);
    tab.rotation.z = -a;
  }
  k.cord(scenery, m.copper, [[-.391,.074,1.84],[-.425,.061,1.851],
    [-.447,.022,1.842],[-.502,.02,1.8],[-.527,.018,1.762],[-.533,.004,1.739],
    [-.552,.003,1.61],[-.547,.003,1.385],[-.564,.006,1.25],[-.596,.034,1.225],
    [-.741,.027,1.224],[-.8,.043,1.225],[-.835,.099,1.225]], .0036, 43);
  for (const [a,b] of [[-.526,1.765],[-.543,1.72],[-.548,1.51],[-.547,1.31]])
    k.box(scenery, m.brass, a, b > 1.76 ? .022 : .006, b, .018, .004, .006);
  return (open) => {
    pointer.rotation.z = (remaining(g, "iris") - .5) * 1.56 * Math.PI;
    lens.uniforms.t.value = g.night.clock;
    lens.uniforms.open.value = open;
  };
}

function carriage(k, scenery, root, g) {
  const m = k.mat;
  const c = g.level.controls.find((c) => c.action === "lamp");
  const top = 1.871, guide = k.group(scenery, -.842, top, -.137);
  k.box(guide, m.iron, 0, 0, 0, .136, .094, 1.58, .007);
  for (const s of [-1,1]) {
    const z = s * .647;
    k.rod(guide, m.iron, [-.046, 0, z], [-.046, 1.935, s > 0 ? 1.29 : -.714], .023, 7);
    k.rod(guide, m.copper, [.039, 0, z], [.039, 1.935, s > 0 ? 1.29 : -.714], .014, 6);
    k.peg(guide, m.brass, s * .043, -.069, 0, .026, .139, 10);
  }
  k.peg(guide, m.carbon, 0, -.112, 0, .162, .151, 23, .128);
  flat(k.ring(guide, m.brass, 0, -.186, 0, .161, .007));
  // The red pull on the high press runs through the two brass pulleys.
  const high = top - .077;
  k.rod(scenery, m.red, [c.x,c.y+.057,c.z], [c.x,high,c.z], .0037, 6);
  k.rod(scenery, m.iron, [c.x,high,c.z], [c.x,3.847,-.867], .011, 7);
  k.rod(scenery, m.red, [c.x,high,c.z], [-.842,high,-.137], .0037, 6);
  for (const [x, z] of [[c.x, c.z],[-.842,-.137]])
    face(k.peg(scenery, m.brass, x, high, z, .054, .023, 14));

  const o = k.group(root, -.842, 1.49, -.137);
  k.peg(o, m.iron, 0, .118, 0, .138, .084, 24, .052);
  k.peg(o, m.black, 0, -.107, 0, .075, .041, 22, .112);
  for (const y of [-.084, .093]) flat(k.ring(o, m.edge, 0, y, 0, .111, .008, 32));
  for (let i = 0; i < 6; i++)
    k.peg(o, m.brass, Math.cos(i * tau / 6) * .109, .002, Math.sin(i * tau / 6) * .109, .009, .187, 7);
  k.batch(o);
  const glass = k.bare(0xffbb4b);
  const globe = k.orb(o, glass, 0, 0, 0, .083, 19);
  globe.scale.y = 1.22;
  globe.castShadow = globe.receiveShadow = false;
  const cord = k.peg(root, m.iron, o.position.x, 0, o.position.z, .012, 1, 8);
  const point = new T.PointLight(0xffc054, 0, 1.84, 2);
  root.add(point);
  return (lower) => {
    // At full payout the bottom of the lamp clears a standing thief on
    // the press below by over 13 cm.
    o.position.y = 1.478 - .44 * lower;
    const roof = top - .131, foot = o.position.y + .132;
    cord.position.y = .5 * (roof + foot);
    cord.scale.y = roof - foot;
    const light = g.open("wick") ? 1 : 0;
    const pulse = 1 + .13 * Math.sin(g.night.clock * 7.91);
    glass.color.setRGB(1.,.52,.113).multiplyScalar(.19 + 5.74 * light * pulse);
    point.position.copy(o.position);
    point.intensity = .39 * pulse * light;
    return o.position;
  };
}

export function hoist(k, scenery, root, g) {
  const net = g.threat.ways.list;
  const cut = beam(k, root, net, "iris"), auxiliary = beam(k, root, net, "wick");
  const dial = aperture(k, scenery, root, g), drop = carriage(k, scenery, root, g);
  const glasses = sights(k,scenery,root,g);
  const slot = new T.Vector3(-.885, 1.8, .221);
  k.peg(scenery, k.mat.iron, slot.x, slot.y, slot.z, .079, .069, 20);
  const pane = k.bare(0xffb440);
  k.peg(scenery, pane, slot.x, slot.y - .036, slot.z, .066, .009, 20);
  let last, open, lower;
  return () => {
    const t = g.night.clock, clock = last == null ? 1 : Math.min(1,Math.max(0,t - last));
    last = t;
    const a = +g.open("iris"), b = +g.open("wick");
    open = a + ((open ?? a) - a) * Math.exp(-clock * 8.6);
    lower = b + ((lower ?? b) - b) * Math.exp(-clock * 7.3);
    dial(open);
    glasses();
    const lamp = drop(lower);
    pane.color.setRGB(1.,.61,.19).multiplyScalar(.043 + 3.81 * open);
    cut(a ? slot : lamp, t, a ? remaining(g, "iris") : remaining(g, "wick"));
    auxiliary(lamp, t, remaining(g, "wick"));
  };
}
