// A gravity-fed tap built into the sea side of the altar. The little wheel
// is operable at its true position. The gate below it shows how soon the
// water will run out, even to a second thief down on the salt.
import * as T from "three";
import { RATE, random, remaining, smooth } from "../measure.js";
import { instances } from "./marks.js";

const tau = Math.PI * 2;
const face = (mesh) => { mesh.rotation.x = Math.PI / 2; return mesh; };

function flow(k, parent) {
  const uniforms = { pits: { value: k.map }, age: { value: 0 }, pressure: { value: 0 } };
  const water = k.own(new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `uniform float age, pressure;
      varying vec2 stream;
      varying float depth;
      void main() {
        float u = uv.y, s = position.x;
        float a = age * 11. - u * 8.;
        // From the mouth at 127 mm, the fall lasts about 161 ms.
        float r = (.014 + .004 * (1. - u)) * pressure * (1. + .16 * sin(2.4 * a + s * 4.));
        float x = s * r - .046 * u * pressure + .004 * sin(a + s) * u;
        float y = -.134 * u * u + position.z * r;
        float z = .004 + .203 * u * (.54 + .46 * pressure);
        stream = vec2(uv.x, u);
        depth = position.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, z, 1.);
      }`,
    fragmentShader: `uniform float age, pressure;
      uniform sampler2D pits;
      varying vec2 stream;
      varying float depth;
      void main() {
        vec4 spray = texture2D(pits, vec2(stream.x, stream.y * .41 - age * 1.45));
        float ripple = .6 * spray.r + .34 * spray.g + .22 * spray.b;
        float light = smoothstep(.43,.91,ripple + .17 * depth);
        float edge = smoothstep(.6, .97, abs(depth));
        vec3 water = mix(vec3(.049,.28,.32), vec3(.61,1.27,1.37), light * (.74 + .21 * edge));
        gl_FragColor = vec4(water, (.41 + .49 * light) * pressure);
      }`,
  }));
  water.forceSinglePass = true;
  const jet = k.mesh(parent, new T.CylinderGeometry(1, 1, 1, 10, 24, true), water, 0, 0, .004, false);
  return (age, pressure) => {
    jet.visible = pressure > .001;
    uniforms.age.value = age;
    uniforms.pressure.value = pressure;
  };
}

function frame(k, parent) {
  const m = k.mat;
  // Three collars and a slatted mouth sit almost flush with the cut salt.
  face(k.peg(parent, m.black, 0, 0, .0005, .059, .003, 36));
  for (const [r, tube, mat] of [[.062, .004, m.brass], [.054, .002, m.copper], [.036, .003, m.edge]])
    k.ring(parent, mat, 0, 0, .0018, r, tube, 44);
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * tau / 8;
    face(k.peg(parent, m.brass, .045 * Math.sin(a), .045 * Math.cos(a), .002, .0038, .0031, 6));
  }
  for (let i = -3; i <= 3; i++) {
    const h = 2 * Math.sqrt(.036 ** 2 - (.0089 * i) ** 2);
    k.box(parent, m.iron, i * .0089, 0, .0028, .0023, h, .0021);
  }
  for (const s of [-1, 1]) {
    k.box(parent, m.brass, s * .021, .124, .001, .006, .131, .003, .00065);
    k.box(parent, m.oak, s * .012, .137, .001, .003, .128, .002);
    for (let i = 0; i < 12; i++)
      k.box(parent, m.brass, s * .015, .073 + i * .01, .0024, i % 3 ? .008 : .018, .0014, .0021);
  }
}

export function sluice(k, scenery, root, g) {
  const wheel = g.level.controls.find(c => c.action === "wash");
  const wall = g.level.boxes.find(b => b.name === "altar").max[2];
  const y = .127, x = wheel.x, z = wall + .0006;
  const fixed = k.group(scenery, x, y, z);
  frame(k, fixed);
  const moving = k.group(root, x, y, z);
  const water = flow(k, moving);
  const drop = k.bare(0x7ad9e7, 1.67);
  const tube = k.peg(moving, drop, 0, .075, .002, .0053, 1, 9);
  tube.scale.y = .001;
  tube.castShadow = tube.receiveShadow = false;
  const gate = face(k.peg(moving, k.mat.copper, 0, 0, .004, .034, .002, 36));
  const spray = instances(k, moving, new T.IcosahedronGeometry(1, 0), drop, 51);
  const roll = random(4649);
  const points = Array.from({ length: 48 }, () => ({
    t: roll(), angle: roll() * tau, life: .113 + .176 * roll(),
    speed: .21 + .21 * roll(), r: .0013 + .0024 * roll(),
  }));
  return () => {
    const charge = remaining(g, "sluice"), age = (g.tick - g.threat.washAt) / RATE;
    const open = smooth(0, .14, age) * smooth(0, .031, charge);
    const pressure = open * (.72 + .28 * charge);
    tube.visible = charge > 0;
    tube.scale.y = charge * .11;
    tube.position.y = .069 + .5 * tube.scale.y;
    gate.position.y = .082 * open;
    water(age, pressure);
    spray.start();
    if (open > .001 && age > .151) {
      for (const p of points) {
        const t = (age - .151 + p.t) % p.life, d = t * p.speed * pressure;
        const h = 4.905 * t * (p.life - t);
        const r = p.r * open * (1 - t / p.life);
        spray.add(-.046 * pressure + d * Math.cos(p.angle), -y + h,
          .012 + .203 * (.54 + .46 * pressure) + d * Math.sin(p.angle),
          r, r * (1.2 + h * 8), r, p.angle, t * 5);
      }
    }
    spray.end();
  };
}
