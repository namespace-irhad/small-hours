// Two disturbances of the environment. A break in the air above actual
// delayed samples and a moving depression in ash along a connected route.
// No new character skeleton. Visual time never determines contact.
import * as T from "three";
import { clamp, random, smooth, RATE } from "../measure.js";

function instances(k, parent, geometry, material, n) {
  const cloud = k.own(new T.InstancedMesh(k.own(geometry), material, n));
  cloud.frustumCulled = false;
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(cloud);
  const place = new T.Object3D();
  return {
    cloud,
    start() { cloud.count = 0; },
    add(x, y, z, w, h, d, yaw = 0, tilt = 0, lean = 0) {
      if (cloud.count >= n) return;
      place.position.set(x, y, z);
      place.scale.set(w, h, d);
      place.rotation.set(tilt, yaw, lean, "YXZ");
      place.updateMatrix();
      cloud.setMatrixAt(cloud.count++, place.matrix);
    },
    end() { cloud.visible = cloud.count > 0; cloud.instanceMatrix.needsUpdate = true; },
  };
}

function impressions(k, parent, n, fragmentShader) {
  const data = new T.InstancedBufferAttribute(new Float32Array(4 * n), 4);
  const floor = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  floor.setAttribute("detail", data);
  const m = k.own(new T.ShaderMaterial({
    uniforms: { pits: { value: k.map } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 detail;
      varying vec2 v; varying vec4 how;
      void main(){
        v = uv * 2. - 1.;
        how = detail;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 v; varying vec4 how;
      uniform sampler2D pits;
      ${fragmentShader}`,
  }));
  const ink = instances(k, parent, floor, m, n);
  return {
    start: ink.start,
    stamp(x, y, z, w, d, yaw, a, b, c, e) {
      if (ink.cloud.count < n) data.setXYZW(ink.cloud.count, a, b, c, e);
      ink.add(x, y, z, w, 1, d, yaw);
    },
    end() { ink.end(); data.needsUpdate = true; },
  };
}

const soles = `void main(){
    vec2 p = v * vec2(1.65, 1.);
    p.x *= how.w;
    float grain = texture2D(pits, v * .46).g;
    float sole = length((p - vec2(.046, .21)) * vec2(1.19,.82)) - .31;
    float heel = length((p - vec2(-.012,-.307)) * vec2(1.13, 1.)) - .216;
    float cut = min(sole, heel) + .048 * (grain - .5);
    float ink = 1. - smoothstep(-.055,.047,cut);
    float salt = 1. - smoothstep(0., .075, abs(cut - .049));
    float a = atan(v.x, v.y), r = length(v);
    float broken = smoothstep(.956, .997, sin(7. * a + .91 * sin(13. * r) + grain)) * how.z * (1. - r);
    vec3 colour = mix(vec3(.014,.024,.039), vec3(.52,.76,.81), salt);
    colour += vec3(.25, .94, 1.65) * how.y * (salt + .22 * ink);
    gl_FragColor = vec4(colour, max(max(ink * .94, salt * .68), broken) * how.x);
  }`;

function split(k, parent) {
  const m = k.own(new T.ShaderMaterial({
    uniforms: { pits: { value: k.map }, t: { value: 0 }, rise: { value: 1 } },
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `varying vec2 v;
      void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 v; uniform sampler2D pits; uniform float t, rise;
      void main(){
        float y = v.y;
        float wisp = texture2D(pits, vec2(t * .044, y * .74 + t * .07)).r;
        float spine = v.x - .5 + .049 * sin(11. * y + t * 1.28) + .132 * (wisp - .5);
        float x = abs(spine);
        vec4 dust = texture2D(pits, vec2(v.x * .39 + t * .017, y * .31 + t * .24));
        float width = (.063 + .073 * cos((y - .42) * 5.3) + .09 * (dust.g - .5))
                    * smoothstep(0., .13, y) * (1. - smoothstep(.54, .94, y));
        float depth = (width - x);
        float sliver = 1. - smoothstep(.006, .16, abs(depth - .014));
        float light = exp(-abs(depth) * 114.);
        float wound = smoothstep(-.008, .003, depth);
        float curls = (.5 + .5 * cos(depth * 102. + y * 9. + wisp * 7.)) * sliver;
        vec3 cold = vec3(.121,.86,1.64);
        vec3 colour = mix(cold * .22, vec3(.0015,.002,.009), wound);
        colour += cold * (light * 2.26 + .24 * curls * curls);
        float alpha = max(wound, max(sliver * (.3 + .36 * curls), light));
        alpha *= 1. - smoothstep(.71,.97,y);
        gl_FragColor = vec4(colour, alpha * rise);
      }`,
  }));
  const plane = new T.PlaneGeometry(.48, .583).translate(0, .291, 0);
  const o = k.mesh(parent, plane, m, 0, 0, 0, false);
  return (threat, camera, t) => {
    o.visible = threat.active;
    if (!o.visible) return;
    const { x, y, z } = threat.head;
    o.position.set(x, y + .0012, z);
    o.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    m.uniforms.t.value = t;
    o.scale.x = .71 + threat.radius * 2;
  };
}

function trace(k, root, g) {
  const ink = impressions(k, root, 96, soles), cut = split(k, root);
  const glass = k.metal(0xb8e5e5, .14, .22);
  glass.emissive.setRGB(.19, .86, 1.11);
  const up = instances(k, root, new T.ConeGeometry(1, 1, 5).translate(0, .5, 0), glass, 212);
  return (eye) => {
    const t = g.threat;
    ink.start(); up.start();
    for (const m of t.marks) {
      const age = g.tick - m.tick, wait = t.delay - age;
      const rising = smooth(t.lead + 1, 11, wait) * smooth(-RATE, 0, wait);
      const remain = 1 - smooth(t.delay, t.delay + RATE, age);
      ink.stamp(m.x, m.y + .0008, m.z, .071, .082, m.yaw, remain, rising, +m.heavy, m.side);
      if (!rising) continue;
      for (let i = 0; i < 4; i++) {
        const a = m.yaw + i * 1.71 + m.tick * .07, side = i % 2 ? 1 : -1;
        const tall = rising * (.043 + m.strength * .064 + .018 * Math.sin(i * .7 + m.tick));
        up.add(m.x + Math.cos(a) * .018, m.y + .0004, m.z + Math.sin(a) * .018,
          .0067, tall, .0067, a, .12 * side, .3 * side);
      }
    }
    if (t.warning) {
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI * 2 / 7;
        up.add(t.next.x + .038 * Math.sin(a), t.next.y, t.next.z + .038 * Math.cos(a),
          .005, .031 + .011 * Math.sin(a + g.tick * .17), .005, a, .28);
      }
    }
    ink.end(); up.end();
    cut(t, eye, g.tick / RATE);
  };
}

const dents = `void main(){
    float stain = how.x, deep = how.y, danger = how.z, waking = how.w;
    float bits = texture2D(pits, v * .46).g;
    float length_ = length(v), angle = atan(v.y,v.x);
    float r = length_ * (1. + .068 * sin(10. * angle) + .102 * (bits - .5));
    float dent = 1. - smoothstep(.45, .78, r);
    float bevel = 1. - smoothstep(.01, .142, abs(r - .593));
    float heat = pow(max(0., 1. - abs(r - .61) * 17.), 2.);
    float split = smoothstep(.946,.997, sin(angle * 11. + 1.4 * sin(r * 8. + bits))) * smoothstep(.13, .57, r);
    float iron = .37 + .58 * cos(angle - 1.044);
    vec3 colour = vec3(.002, .001, .005) + vec3(.162,.096,.034) * bevel * iron;
    colour += vec3(1.,.29,.043) * (.15 * waking + .71 * deep + 3.6 * danger) * (heat + split * .48);
    float edge = 1. - smoothstep(.75,1.,r);
    gl_FragColor = vec4(max(vec3(0.), colour), max(dent, max(bevel, split)) * stain * edge);
  }`;

function hollow(k, root, g) {
  const ink = impressions(k, root, 48, dents), t = g.threat;
  const pieces = instances(k, root, new T.BoxGeometry(1, 1, 1), k.mat.iron, 80);
  const dust = instances(k, root, new T.IcosahedronGeometry(1, 0), k.mat.heat, 80);
  const roll = random(81);
  const burst = Array.from({ length: 67 }, () => ({
    a: 2 * Math.PI * roll(), s: .7 + .61 * roll(), v: roll(), w: .002 + .008 * roll(),
  }));
  return () => {
    ink.start(); pieces.start(); dust.start();
    for (const d of t.dents) {
      const age = (g.tick - d.tick) / RATE, r = d.deep ? .425 : .246;
      ink.stamp(d.x, .00063, d.z, r, r * .83, d.tick,
        1 - smooth(.28, 3.4, age), d.deep ? 1 : .36, 0, 1 - smooth(.03, .74, age));
    }
    if (t.wake > .01 || g.pinned) {
      const mark = t.strike ?? (g.pinned ? g.player : t.head);
      const progress = t.strike ? clamp((g.tick - mark.tick) / (mark.impact - mark.tick)) : 0;
      const r = .227 + .05 * progress;
      ink.stamp(mark.x, .0013, mark.z, r * 2, r * 2, .64, t.wake, 1, progress + (g.pinned ? 1 : 0), 1);
      for (const { a, v, s, w } of burst) {
        const h = (g.tick / RATE * s + v) % 1, u = .178 * (.21 + .79 * h) * s;
        const x = mark.x + Math.sin(a) * u, z = mark.z + Math.cos(a) * u;
        const y = Math.sin(h * Math.PI) * (.067 + .21 * progress) * t.wake;
        pieces.add(x, y, z, w * 1.7, .003, w, a, 3 * h, a);
        const seed = w * .28;
        dust.add(x, y * .78, z, seed, seed, seed, a);
      }
    }
    ink.end(); pieces.end(); dust.end();
  };
}

export function danger(k, root, g) {
  return k.sea ? trace(k, root, g) : hollow(k, root, g);
}
