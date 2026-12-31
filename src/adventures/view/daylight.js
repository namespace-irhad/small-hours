// A small casting cools first at its skin. Layers of moving clinker are
// attached to the sphere, including inside a turning mould. Only a handful
// of pixels see the full temperature of the light under that shell.
import * as T from "three";
import { RATE, clamp, mix, random, smooth } from "../measure.js";
import { cycle, drip, impact, presses } from "../places/foundry.js";
import { instances } from "./marks.js";

const tau = Math.PI * 2;

export function daylight(k, time) {
  return k.own(new T.ShaderMaterial({
    uniforms: { pits: { value: k.map }, t: time },
    vertexShader: `varying vec3 from, N;
      varying vec2 mapAt;
      void main() {
        vec4 p = vec4(position, 1.);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 eye = modelViewMatrix * p;
        N = normalMatrix * normalize(n);
        from = -eye.xyz;
        mapAt = uv;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `varying vec3 from, N;
      varying vec2 mapAt;
      uniform sampler2D pits;
      uniform float t;
      void main() {
        float a = max(0.,dot(normalize(from), normalize(N)));
        vec2 drift = vec2(.021, -.043) * t;
        vec2 uv = mapAt * vec2(2.,1.);
        vec4 plume = texture2D(pits, uv + drift);
        vec4 cloud = texture2D(pits, uv * 2. + drift.yx - drift * .37 + .39 * (plume.rg - .5));
        vec4 skin = texture2D(pits, uv * 5. + .36 * (cloud.rg - .5) + drift);
        float melt = .28 * plume.r + .24 * cloud.r + .16 * plume.g + .13 * cloud.g + .13 * skin.r + .06 * skin.g;
        float crust = 1. - smoothstep(.236,.518,melt + a * .134);
        float cell = 1. - smoothstep(.002,.054,abs(melt + .087 * skin.g - .513));
        float flare = smoothstep(.5, .79, melt + .11 * a);
        float rim = 1. - smoothstep(.03, .39, a);
        vec3 copper = vec3(2.67,.377,.019), gold = vec3(6.23,2.09,.146);
        vec3 c = mix(copper, gold, .26 + .58 * a + .11 * cell) * (1. - .61 * crust);
        c += vec3(7.2,7.4,2.31) * (flare + cell * .17 + .022 * skin.b) * (.32 + .64 * a);
        c += vec3(7.4, 4.1, .41) * rim * (.58 + .62 * skin.r);
        gl_FragColor = vec4(c,1.);
      }`,
  }));
}

function corona(k, origin, time) {
  // Inner plane of luminous vapour, behind the wheel and its two shutters.
  const m = k.own(new T.ShaderMaterial({
    uniforms: { pits: { value: k.map }, t: time, light: k.furnace },
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec2 at;
      void main(){
        at = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 at;
      uniform sampler2D pits;
      uniform float t, light;
      void main(){
        float r = length(at), a = atan(at.y,at.x);
        vec4 grain = texture2D(pits,vec2(a * .31831, r * .32 - t * .06));
        float plume = (.7 + .3 * cos(a * 24. + t * .091)) * (.65 * grain.r + .35 * grain.g);
        float flare = 1. - smoothstep(.68, 1.32 + 1.81 * plume, r);
        float ray = smoothstep(.32,1.,plume);
        float strength = (.19 + .92 * ray) * flare * flare * light;
        gl_FragColor = vec4(vec3(2.67,.73,.051) * strength, 1.);
      }`,
  }));
  k.mesh(origin, new T.RingGeometry(.716, 3.23, 96), m, 0, 0, -.212, false);
}

// Every cavity passes under the same nozzle. A hot part is lifted off to
// the right. The last two sockets come back around empty. No frame counter
// sets the phase, so reconnecting while a casting is poured keeps its time.
export function carousel(k, parent, time, washed) {
  const m = k.mat, wheel = k.group(parent);
  const centre = k.group(parent), teeth = k.group(parent, 0, 0, .31);
  corona(k, parent, time);
  // Wheel and hub.
  for (const [r, size, metal] of [[1.782,.073,m.black],[1.72,.022,m.copper],
    [1.68,.039,m.brass],[1.628,.012,m.heat],[1.022,.081,m.black],
    [.957,.049,m.copper],[.906,.029,m.heat],[.716,.033,m.brass]])
    k.ring(centre, metal, 0, 0, 0, r, size, 92);
  for (let i = 0; i < 88; i++) {
    const a = tau * i / 88;
    const notch = k.box(centre, i % 4 ? m.iron : m.copper, 1.764 * Math.cos(a), 1.764 * Math.sin(a),
      0, i % 4 ? .157 : .206, .059, .119);
    notch.rotation.z = a;
  }
  k.orb(centre, m.noon, 0, 0, 0, .791, 48);
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16;
    k.box(wheel, m.iron, Math.cos(a) * 1.377, Math.sin(a) * 1.377, -.08,
      .776, .086, .121, .009).rotation.z = a;
    k.box(teeth, m.black, Math.cos(a) * .81, Math.sin(a) * .81, .012 * (i % 2),
      .296, .17, .045, .01).rotation.z = a - .45;
    k.box(teeth, m.edge, Math.cos(a) * .72, Math.sin(a) * .72, .036,
      .031, .092, .011).rotation.z = a - .45;
    if (i % 2) {
      k.peg(wheel, m.copper, 1.527 * Math.cos(a), 1.527 * Math.sin(a), .011,
        .051, .074, 6).rotation.x = Math.PI / 2;
      continue;
    }
    const x = Math.cos(a) * 1.34, y = Math.sin(a) * 1.34;
    k.peg(wheel, m.black, x, y, .052, .258, .178, 26).rotation.x = Math.PI / 2;
    k.ring(wheel, m.brass, x, y, .16, .229, .021);
    k.ring(wheel, m.heat, x, y, .189, .178, .008, 28);
    for (const s of [-1, 1])
      k.box(wheel, m.soot, x + Math.cos(a) * .255 * s, y + Math.sin(a) * .255 * s,
        .133, .19, .074, .177, .009).rotation.z = a;
  }
  // Fixed nozzle and overhead manifold.
  k.peg(centre, m.black, 0, 2.62, .205, .174, 1.127, 20);
  k.peg(centre, m.copper, 0, 2.058, .205, .094, .197, 21, .192);
  k.peg(centre, m.heat, 0, 1.961, .205, .071, .034, 20);
  k.box(centre, m.iron, 0, 3.193, .207, 6.84, .287, .363, .032);
  for (const s of [-1, 1]) {
    k.peg(centre, m.soot, s * 2.24, 1.597, .207, .126, 3.2, 12);
    k.rod(centre, m.black, [s * 2.24, 2.18, .22], [s * 1.122, 3.199, .22], .078);
    k.rod(centre, m.iron, [s * 2.24, .021, .128], [s * 1.704, 0, .088], .107);
  }
  k.batch(centre); k.batch(wheel); k.batch(teeth);
  for (const o of [centre, wheel, teeth]) for (const mesh of o.children)
    mesh.castShadow = mesh.receiveShadow = false;
  const suns = instances(k, parent, new T.SphereGeometry(1, 22, 14), m.noon, 8);
  const flow = k.peg(parent, m.noon, 0, 1.662, .205, .03, .61, 10, .064);
  flow.castShadow = flow.receiveShadow = false;
  const shutters = [], ember = k.bare(0xffa34f);
  for (const side of [-1, 1]) {
    const a = k.group(parent, side * 1.04, 0, .79);
    k.box(a, m.carbon, 0, 0, 0, .84, 1.81, .11, .02);
    k.box(a, m.brass, -side * .392, 0, .065, .027, 1.79, .023, .008);
    for (let j = -3; j <= 3; j++) {
      k.box(a, m.black, 0, j * .27, .076, .84, .084, .068, .01);
      k.peg(a, m.copper, side * .276, j * .27, .109, .041, .023, 6).rotation.x = Math.PI / 2;
    }
    casting(k, a, side, washed, ember);
    k.batch(a);
    for (const mesh of a.children) mesh.castShadow = mesh.receiveShadow = false;
    shutters.push(a);
  }
  let travel, previous;
  return (g) => {
    const t = g.night.clock, rotation = t * .063;
    wheel.rotation.z = rotation;
    teeth.rotation.z = -t * .084;
    const filling = (rotation * 8 / tau) % 1;
    flow.visible = filling < .18;
    if (flow.visible) {
      flow.scale.x = flow.scale.z = .12 + Math.sin(Math.PI * filling / .18);
      flow.position.x = -.041 * filling / .18;
      flow.rotation.z = -.16 * filling / .18;
    }
    suns.start();
    for (let i = 0; i < 8; i++) {
      const a = rotation + tau * i / 8, u = (a / tau + .75) % 1;
      const r = .17 * smooth(.0,.023,u) * (1 - smooth(.774,.833,u));
      if (r < .004) continue;
      suns.add(1.34 * Math.cos(a), 1.34 * Math.sin(a), .178, r, r, r, a * 1.17);
    }
    suns.end();
    const closed = g.level.cooled ? 1 : g.changed ? smooth(0,.913,(g.tick - g.changedAt) / RATE) : 0;
    const width = g.open("iris") ? 1.44 : 1.067 - closed * .613;
    if (previous === undefined || previous > t) travel = width;
    else travel += (width - travel) * (1 - Math.exp(-8.2 * (t - previous)));
    previous = t;
    for (const shutter of shutters)
      shutter.position.x = Math.sign(shutter.position.x) * travel;
    const seal = 1 - smooth(.417,.84,travel);
    ember.color.setRGB(1,.357,.079).multiplyScalar(.21 + 3.2 * seal);
  };
}

// Each door carries half a die on the side facing the yard. While the
// wheel is open they look like two combs. At the instant of closing they
// make the bitten outline of the stolen part. Recover the band first and
// take a second look at the lower half of the two doors.
function casting(k, panel, side, washed, ember) {
  const m = k.mat;
  const part = k.group(panel, -side * .454, .029, .142);
  const arc = (r, tube, finish, a, b, depth) => {
    const cut = Math.asin(.057 / r);
    a = Math.max(a, -Math.PI / 2 + cut);
    b = Math.min(b, Math.PI / 2 - cut);
    const geo = new T.TorusGeometry(r,tube,6,Math.ceil((b - a) * 14),b - a);
    const strip = k.mesh(part, geo, finish, 0, 0, depth);
    strip.rotation.z = side === 1 ? a : Math.PI - b;
  };
  for (const [r, size, finish, z] of [[.747,.042,m.black,0],[.719,.012,m.edge,.033],
    [.493,.041,m.iron,0],[.49,.014,m.brass,.033],[.419,.058,m.black,.023]])
    arc(r,size,finish,-1.571,1.571,z);
  if (side > 0) {
    arc(.414,.017,ember,-1.571,.465,.081);
    arc(.414,.017,ember,1.12,1.571,.081);
    k.cord(part,ember,[[.37,.186,.081],[.28,.184,.081],[.276,.267,.081],
      [.201,.262,.081],[.181,.373,.081]],.017,10,6);
  } else arc(.414,.017,ember,-1.571,1.571,.081);
  for (let i = 1; i < 14; i++) {
    const a = Math.PI * (i / 14 - .5);
    const x = side * Math.cos(a), y = Math.sin(a);
    k.rod(part, i % 2 ? m.copper : m.brass, [x * .526,y * .526,.009],
      [x * (i % 2 ? .674 : .625),y * (i % 2 ? .674 : .625),.009],.019,6);
    if (i % 2) k.orb(part, ember, x * .676,y * .676,.011,.024,6);
  }
  if (washed) {
    const waves = [[.051,.017],[.129,-.018],[.168,-.017],[.248,.026],[.319,.027],[.38,-.016]];
    for (let i = 0; i < 3; i++)
      k.cord(part,i === 0 ? ember : m.edge,waves.map(([x,y]) =>
        [side * x * (1 - .24 * i),y - .076 - i * .089,.047]),.013,11,5);
  }
}

// The grains from the spoon follow a short ballistic arc. Keep the last
// casting under the collar when a hand is already reaching into the spoon.
export function pour(k, scenery, root, g, time) {
  const m = k.mat, seat = g.level.pickups[0], high = 2.148;
  const o = k.group(scenery, seat.x, high, seat.z);
  k.peg(o, m.black, 0, .83, 0, .14, 1.77, 26);
  k.peg(o, m.iron, 0, -.034, 0, .224, .22, 26, .32);
  k.peg(o, m.copper, 0, -.193, 0, .067, .128, 26, .205);
  k.peg(o, m.heat, 0, -.267, 0, .064, .021, 20);
  for (const y of [.18, .24, .31]) k.ring(o, m.brass, 0, y, 0, .15, .024).rotation.x = Math.PI / 2;
  k.rod(o, m.black, [0, 1.696, 0], [0, 1.696, -.812], .121, 9);
  k.rod(o, m.copper, [.175, .044, 0], [.175, 1.71, 0], .026, 8);
  const origin = high - .279, landing = seat.y + .021, flight = Math.sqrt((origin - landing) / 4.905);
  const drops = instances(k, root, new T.SphereGeometry(1, 12, 8), m.noon, 8);
  const sparks = instances(k, root, new T.IcosahedronGeometry(1, 0), m.light, 48);
  const roll = random(929);
  const pool = Array.from({ length: 44 }, () => ({
    a: roll() * tau, u: roll() * .089, vy: .33 + roll() * 1.18,
    off: .29 + .37 * roll(), r: .0017 + .0021 * roll(),
  }));
  return () => {
    const t = time.value, p = g.player;
    const close = clamp((Math.hypot(p.x - seat.x, p.z - seat.z) - .123) / .138);
    const age = t % drip;
    sparks.start(); drops.start();
    if (!g.changed) {
      const grow = .013 + .039 * smooth(.72, 1.67, age) * close;
      drops.add(seat.x, origin, seat.z, grow, grow * 1.28, grow);
      for (let j = 0; j < 5; j++) {
        const u = age - .023 * j;
        if (u < 0 || u >= flight) continue;
        const r = (j ? .014 - .0013 * j : .041) * close;
        if (r > .0001) drops.add(seat.x, origin - 4.905 * u * u, seat.z, r, r * (1 + 2.56 * u), r);
      }
      if (age >= flight && age < flight + .41) for (const b of pool) {
        const u = age - flight - b.u;
        if (u <= 0) continue;
        const h = b.vy * u - 4.905 * u * u;
        if (h < 0) continue;
        const r = b.r * close;
        if (r < .0001) continue;
        sparks.add(seat.x + b.off * u * Math.cos(b.a), landing + h,
          seat.z + b.off * u * Math.sin(b.a), r, r * 2.1, r, b.a, 3.1 * u);
      }
    }
    drops.end(); sparks.end();
  };
}

// The reverse view. The five punches share a drive shaft, but their cams
// are a fifth of a turn apart. Each comes right down onto its casting.
export function pressLine(k, scenery, root, time) {
  const m = k.mat, z = 4.05, lip = 1.353, ceiling = 3.968;
  k.box(scenery, m.soot, 0, ceiling, z, 7.97, .339, .59, .024);
  k.box(scenery, m.brass, 0, ceiling - .149, z - .302, 7.93, .013, .017);
  for (const x of presses) {
    const o = k.group(scenery, x, 0, z);
    k.turn(o, m.black, 0, 0, 0, [
      [.58, -.1], [.59, .51], [.528, .58], [.497, .71], [.49, 1.101],
      [.522, 1.18], [.565, 1.22], [.567, 1.31], [.491, lip], [0, lip],
    ], 23);
    for (const h of [.511, .65, 1.124, 1.276])
      k.ring(o, h < 1 ? m.iron : m.copper, 0, h, 0, h < 1.18 ? .542 : .556, .029, 23, 5).rotation.x = Math.PI / 2;
    k.ring(o, m.ember, 0, 1.321, 0, .55, .018, 23, 5).rotation.x = Math.PI / 2;
    for (const s of [-1,1]) {
      k.peg(o, m.iron, s * .489, 2.58, .084, .057, 2.63, 9);
      k.peg(o, m.brass, s * .489, 1.489, .084, .078, .321, 10, .064);
      k.rod(o, m.black, [s * .489,2.89,.084], [0,3.64,.084], .042, 7);
    }
    k.peg(o, m.black, 0, 3.377, 0, .253, 1.17, 18, .389);
    for (let i = 0; i < 4; i++)
      k.peg(o, i % 2 ? m.copper : m.iron, 0, 2.895 + .184 * i, 0, .306 + .018 * i, .031, 18);
    for (let i = -3; i <= 3; i++) {
      const a = .3 * i;
      k.box(o, i % 2 ? m.copper : m.iron, .494 * Math.sin(a), .947, -.494 * Math.cos(a),
        .017, .291, .018).rotation.y = -a;
    }
  }
  const n = presses.length;
  const colour = instances(k, root, new T.SphereGeometry(1, 23, 15), m.noon, n);
  const ram = instances(k, root, new T.CylinderGeometry(.59, 1, 1, 24), m.iron, n);
  const stems = instances(k, root, new T.CylinderGeometry(1,1,1,12), m.carbon, n);
  const light = instances(k, root, new T.CylinderGeometry(1,1,1,24), m.heat, n);
  return () => {
    colour.start(); ram.start(); stems.start(); light.start();
    for (let i = 0; i < n; i++) {
      const x = presses[i], f = cycle(time.value, i);
      const down = smooth(.117,impact,f) * (1 - smooth(.364,.615,f));
      const radius = .298 + .098 * down;
      const h = mix(.306, .077, down) * smooth(0,.095,f) * (1 - smooth(.791,.94,f));
      const upper = lip + mix(.973, .154, down);
      if (h > .004) colour.add(x, lip + h, z, radius, h, radius, 2 * i);
      ram.add(x, upper + .117, z, .39, .228, .39);
      light.add(x, upper + .009, z, .393, .023, .393);
      stems.add(x, (upper + 3.146) / 2, z, .117, 3.146 - upper, .117);
    }
    colour.end(); ram.end(); stems.end(); light.end();
  };
}
