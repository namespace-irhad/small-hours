import * as T from "three";

// The original bread, fruit and linen. The house owns these materials and
// meshes. Only the transforms on the new instances are used during a trip.
export function borrow(model, root = true) {
  const copy = model.isMesh ? new T.Mesh(model.geometry, model.material) : new T.Group();
  copy.name = model.name;
  copy.castShadow = model.castShadow;
  copy.receiveShadow = model.receiveShadow;
  if (!root) {
    copy.position.copy(model.position);
    copy.quaternion.copy(model.quaternion);
    copy.scale.copy(model.scale);
  }
  for (const o of model.children) copy.add(borrow(o, false));
  copy.userData.moves = true;
  return copy;
}

const flat = (o) => { o.rotation.x = -Math.PI / 2; return o; };

function tideRing(k, o) {
  const m = k.mat;
  k.turn(o, m.edge, 0, 0, 0, [
    [.013, .0004], [.016, .0004], [.017, .0014], [.017, .005], [.016, .006],
    [.013, .006], [.0125, .0052], [.0125, .0014], [.013, .0004],
  ], 48);
  const enamel = k.bare(0x79f6ee, 1.8);
  flat(k.ring(o, m.brass, 0, .006, 0, .0143, .00066));
  flat(k.ring(o, enamel, 0, .0064, 0, .0155, .00043));
  for (let i = 0; i < 2; i++) {
    const x = -.0034 + .0068 * i;
    k.peg(o, m.brass, x, .006, .0147, .0031, .0024, 9);
    k.orb(o, enamel, x, .007, .0147, .00184, 10).scale.y = .68;
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    k.peg(o, m.edge, Math.cos(a) * .015, .0067, Math.sin(a) * .015, .00046, .0006, 6);
  }
}

function sunlight(k, o) {
  const shell = k.metal(0xffd459, .21, .36, 29, 1.12);
  shell.emissive.setRGB(6.7, 2.28, .23);
  k.mesh(o, new T.IcosahedronGeometry(.0154, 2), shell, 0, .0158, 0);
  const rim = k.bare(0xffffb5, 9);
  for (let i = 0; i < 3; i++) {
    const a = k.ring(o, i === 1 ? k.mat.copper : rim, 0, .0158, 0, .0156, .00078, 36, 6);
    a.rotation.set(.4 + .55 * i, i * 2.2, .22 * i);
  }
}

function key(k, o) {
  const m = k.mat;
  flat(k.ring(o, m.brass, -.0355, .0042, 0, .0103, .0028));
  flat(k.ring(o, m.edge, -.0355, .0063, 0, .0103, .00062));
  k.rod(o, m.brass, [-.026, .0042, 0], [.048, .0042, 0], .0031, 18);
  for (const x of [-.024, -.016, -.012, .026, .029, .046]) {
    k.peg(o, m.edge, x, .0042, 0, .0041, .0017, 18).rotation.z = Math.PI / 2;
  }
  for (let i = 0; i < 4; i++)
    k.peg(o, m.red, -.022 + .0015 * i, .0042, 0, .00367, .00142, 14).rotation.z = Math.PI / 2;
  k.box(o, m.brass, .041, .004, .0058, .006, .0058, .0102, .00054);
  k.box(o, m.brass, .033, .004, .0049, .004, .0058, .007, .00032);
  // A single bent tooth. This nick is also on the wrong side of the hatch.
  k.box(o, m.edge, .0316, .0044, .0095, .0042, .0054, .0055, .00053).rotation.y = -.67;
}

function bobbin(k, o, wire) {
  const h = wire ? .032 : .042, r = wire ? .0148 : .018, m = k.mat;
  for (const y of [.0015, h - .0015]) {
    k.peg(o, wire ? m.iron : m.pine, 0, y, 0, r, .003, 24);
    flat(k.ring(o, wire ? m.brass : m.wood, 0, y + .0014, 0, r * .8, .00054, 24, 6));
  }
  k.peg(o, wire ? m.copper : m.red, 0, h * .5, 0, r * .75, h - .006, 18);
  k.peg(o, m.soot, 0, h, 0, r * .23, .00018, 16);
  const path = [], turns = wire ? 10 : 15;
  for (let i = 0; i <= turns * 10; i++) {
    const a = (i + 1) * Math.PI * .2, t = i / (turns * 10), radius = r * (.76 + .04 * Math.sin(i * .11));
    path.push([Math.sin(a) * radius, .004 + (h - .008) * t, Math.cos(a) * radius]);
  }
  k.cord(o, wire ? m.copper : m.red, path, wire ? .00118 : .00124, turns * 15, 6);
}

function shard(k, o) {
  const m = k.mat;
  const pts = [[-.029, -.011], [-.02, -.032], [.008, -.035], [.029, -.007], [.023, .028],
    [.012, .039], [-.003, .029], [-.022, .021]];
  const plate = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)));
  const glass = k.metal(0x9bc5d2, .13, .9, 2.1, .12);
  const base = new T.ExtrudeGeometry(plate, { depth: .007, bevelThickness: .0021, bevelSize: .001,
    bevelSegments: 1, curveSegments: 1 });
  flat(k.mesh(o, base, m.iron, 0, .0025, 0));
  flat(k.mesh(o, new T.ShapeGeometry(plate), glass, 0, .0118, 0));
  for (const p of [[[.004, .039], [.001, .014], [.007, .004], [-.003, -.017], [-.01, -.033]],
    [[.007, .004], [.012, .004], [.028, -.005]], [[-.002, -.018], [-.012, -.008], [-.029, -.011]]])
    k.cord(o, m.soot, p.map(([x, z]) => [x, .0118, z]), .00064, p.length * 2, 5);
}

function candle(k, o) {
  const m = k.mat, wax = k.metal(0xf6ca7a, .66, 0, 6.8, .5);
  k.turn(o, wax, 0, 0, 0, [[0, 0], [.0166, 0], [.0166, .004], [.0147, .016],
    [.0151, .024], [.012, .0246], [.006, .0198], [0, .019]], 26);
  k.cord(o, m.soot, [[0, .018, 0], [0, .026, 0], [.0024, .031, .003]], .0012, 10);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.3, size = .005 + .004 * Math.sin(a);
    k.orb(o, wax, Math.sin(a) * .014, .023 - size * .6, Math.cos(a) * .014, .0024, 12).scale.y = 1 + size * 300;
  }
}

function spoon(k, o) {
  const m = k.mat;
  const bowl = k.turn(o, m.silver, -.041, 0, 0,
    [[0, 0], [.006, .0016], [.01, .005], [.012, .009], [.012, .0105], [.0115, .0105], [.009, .006], [.005, .0028], [0, .0012]], 26);
  bowl.scale.x = 1.46;
  k.cord(o, m.silver, [[-.026, .009, 0], [-.018, .012, 0], [.021, .008, 0], [.052, .003, 0]], .0024, 24, 10);
  k.orb(o, m.silver, .045, .0036, 0, .0052).scale.set(2.6, .45, 1);
  k.peg(o, m.brass, .049, .0058, 0, .0024, .0004, 12);
}

const make = { tide_ring: tideRing, sun_crumb: sunlight, brass_key: key, red_thread: (k, o) => bobbin(k, o, false),
  copper_wire: (k, o) => bobbin(k, o, true), mirror_shard: shard, wax: candle, silver_spoon: spoon };

function shade(k) {
  return k.own(new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv;
      void main() {
        float s = max(0., 1. - 4. * dot(vUv - .5, vUv - .5));
        gl_FragColor = vec4(.008, .006, .008, .68 * s * s);
      }`,
  }));
}

export function cargo(kit, root, g, room) {
  const food = new Map(), shadow = shade(kit), pool = [];
  for (const it of [...g.items, g.crumb]) {
    let o;
    if (make[it.cargo]) {
      o = kit.group(root);
      make[it.cargo](kit, o);
      kit.batch(o);
    } else {
      o = borrow(room.food.get(it.name));
      root.add(o);
    }
    o.userData.moves = true;
    o.name = it.cargo ?? it.name;
    food.set(it.name, o);
    const blob = flat(kit.mesh(root, new T.PlaneGeometry(1, 1), shadow, 0, 0, 0, false));
    const [x, , z] = it.size ?? [.013, .01, .013];
    blob.scale.set(x * 1.55, z * 1.55, 1);
    pool.push({ it, blob, o });
  }
  const signal = kit.group(root);
  const dot = kit.bare(kit.sea ? 0x99e8ff : 0xffc154, 3.8);
  const lost = g.items.find((it) => it.memory);
  for (let i = 0; i < 11; i++) kit.orb(signal, dot, 0, 0, 0, .00144, 6);
  function update() {
    const now = g.night.clock;
    for (const { it, o, blob } of pool) {
      const home = it === g.crumb ? false : !it.away && !it.bagged && !it.inHand && !it.flying;
      o.visible = home || it.inHand || it.flying;
      blob.visible = home;
      if (home || it.flying) {
        o.position.set(it.x, it.y + (it === g.crumb ? .006 : 0), it.z);
        o.rotation.set(it.flying ? now * 9 : 0, it.turn ?? 0, it.flying ? now * 5 : 0);
        o.scale.setScalar(1);
      }
      if (home) {
        blob.position.set(it.x, it.y + .00064, it.z);
        blob.rotation.set(-Math.PI / 2, it.turn, 0, "YXZ");
      }
    }
    // The room's light changes for everyone, but a companion's theft is
    // never the reason your own ring vanishes. Follow it if set down.
    signal.visible = !!lost && !lost.inHand && !lost.bagged && !lost.away && !lost.flying;
    if (signal.visible) {
      signal.position.set(lost.x, lost.y, lost.z);
      for (let i = 0; i < signal.children.length; i++) {
        const u = (i * .31 + now * (.24 + .07 * Math.cos(i))) % 1;
        const a = now * .6 + i * 2.4, r = .014 + .028 * u;
        const o = signal.children[i];
        o.position.set(r * Math.sin(a), .016 + u * .219, r * Math.cos(a));
        o.scale.setScalar(.15 + .9 * Math.sin(u * Math.PI));
      }
    }
  }
  return { food, update };
}
