import * as T from "three";
import { clamp, smooth } from "../measure.js";
import { instances } from "./marks.js";
import { silvering } from "./silvering.js";
import { impacts } from "./impacts.js";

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
  // The same moving clinker as the suns overhead, seen close enough to
  // pick out a break in the crust. It fits the original 32 mm marble grip.
  const shape = new T.IcosahedronGeometry(1, 3), p = shape.attributes.position;
  const torn = new T.Vector3(.49, .78, -.394).normalize(), v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const chip = Math.max(0, v.dot(torn) - .859);
    const size = .01526 + .00066 * Math.cos(v.x * 8 + v.z) * Math.sin(v.y * 11 + v.z * 9);
    v.multiplyScalar(size).addScaledVector(torn, -chip * .035);
    p.setXYZ(i, v.x, Math.max(v.y, -.0138), v.z);
  }
  shape.computeVertexNormals();
  k.mesh(o, shape, k.mat.noon, 0, .01397, 0);
  // A thread of scorched brass clings to the edge of the broken mould.
  const pins = [[-.0152, .0136, 0], [-.0132, .0181, .0068], [-.0081, .023, .0096],
    [-.002, .025, .0109], [.0032, .0277, .0077], [.0076, .0253, .0059]];
  k.cord(o, k.mat.copper, pins, .00087, 17);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.41;
    const x = .0124 * Math.sin(a), z = .0124 * Math.cos(a);
    const scale = k.mesh(o, new T.IcosahedronGeometry(.0026, 0), k.mat.brass, x, .0052, z);
    scale.rotation.set(.31, a, .49);
    scale.scale.set(1.46, .68, 1.02);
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
  const glass = silvering(k);
  const base = new T.ExtrudeGeometry(plate, { depth: .007, bevelThickness: .0021, bevelSize: .001,
    bevelSegments: 1, curveSegments: 1 });
  flat(k.mesh(o, base, m.iron, 0, .0025, 0));
  flat(k.mesh(o, new T.ShapeGeometry(plate), glass, 0, .0118, 0));
  for (const p of [[[.012, .039], [.001, .014], [.007, .004], [-.003, -.017], [-.01, -.033]],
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

// Light belongs to the little object. Keep the glow on the other player's
// unclaimed impression even after a theft. Once it is inside the sack the
// light is too faint to reach the floor or act as a second process lamp.
function memory(k, root, g, food) {
  const it = g.items.find((item) => item.memory);
  if (!it) return () => {};
  const model = food.get(it.name), sea = k.sea;
  const light = new T.PointLight(sea ? 0x65dce7 : 0xffb02c, 0);
  root.add(light);
  const dot = k.bare(sea ? 0x99e8ff : 0xffbb56, 3.8);
  const specks = instances(k, root, new T.IcosahedronGeometry(.00151, 0), dot, 16);
  return () => {
    const now = g.night.clock, p = g.player;
    const dropped = g.body.left.includes(it), resting = !it.bagged && !it.inHand && !it.away && !it.flying;
    const at = dropped ? g.body.sack : it;
    // Moving in the hands or seen in the open sack. Use the finished
    // object transform, leaving all grip and rig choices with the house.
    if (resting || dropped) {
      const height = Math.max(.018, g.space.roof(at, .015) - .017);
      const sole = dropped ? .083 : sea ? .01 : .029;
      const high = dropped ? .115 : sea ? .143 : .211;
      light.position.set(at.x, at.y + Math.min(high, height), at.z);
      light.distance = dropped ? .36 : 2.1;
      light.intensity = dropped ? .0071 : (sea ? .148 : .119) * Math.min(1, (height / high) ** 2);
      const span = Math.min(dropped ? .146 : .219, height - sole);
      specks.start();
      for (let i = 0; i < 12 && span > .007; i++) {
        const u = (i * .31 + now * (.24 + .07 * Math.cos(i))) % 1;
        const a = now * .64 + i * 2.4, r = (dropped ? .023 : .012) + .026 * u;
        const size = .17 + .9 * Math.sin(u * Math.PI);
        specks.add(at.x + r * Math.sin(a), at.y + sole + u * span, at.z + r * Math.cos(a),
          size, size * (sea ? 1 : 1.86), size, a, a * .33);
      }
      specks.end();
    } else {
      specks.cloud.visible = false;
      const shown = model.visible;
      if (shown) {
        light.position.copy(model.position);
        light.position.y += sea ? .021 : .034;
      } else {
        const x = -.066 * Math.cos(p.yaw), z = .066 * Math.sin(p.yaw);
        light.position.set(p.x + x, p.y + .083 - .043 * g.body.low, p.z + z);
      }
      light.distance = shown ? .228 : .105;
      light.intensity = shown ? (sea ? .00185 : .0039) : (sea ? .00023 : .00044);
    }
  };
}

export function cargo(kit, root, g, room) {
  const food = new Map(), shadow = shade(kit), pool = [];
  const scatter = impacts(kit, root, g);
  const axis = new T.Vector3(), pivot = new T.Vector3(), q = new T.Quaternion();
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
    pool.push({ it, blob, o, turn: new T.Quaternion(), previous: null });
  }
  // Rotate around the centre, not around a point on the floor. The apple
  // rolls one revolution per circumference. The long finds tip with the arc
  // and lie flat before contact. Their yaw stays common to both players.
  function fly(piece) {
    const { it, o, turn, previous } = piece;
    const [w, h, d] = it.size ?? [.013, .012, .013];
    const speed = Math.hypot(it.vx, it.vz), half = h * .5;
    let up = half;
    if (it.name === "apple") {
      const r = (w + d) * .25;
      if (previous) {
        const dx = it.x - previous.x, dz = it.z - previous.z;
        const angle = Math.hypot(dx, dz) / r;
        if (angle > 0) turn.premultiply(q.setFromAxisAngle(axis.set(dz, 0, -dx).normalize(), angle));
      } else piece.previous = new T.Vector3();
      piece.previous.set(it.x, it.y, it.z);
      o.quaternion.premultiply(q.identity().slerp(turn, smooth(.045, .21, speed)));
      const y = pivot.set(0, 1, 0).applyQuaternion(o.quaternion).y;
      up = Math.sqrt(half * half * y * y + r * r * (1 - y * y));
    } else if (speed > .01) {
      const above = it.y - g.space.ground(it.x, it.y + .001, it.z, .012);
      const below = g.space.roof(it, .019) - h;
      const tip = Math.atan2(it.vy, speed) * .44 * clamp(Math.min(above, below) / Math.max(w, d));
      o.quaternion.premultiply(q.setFromAxisAngle(axis.set(-it.vz, 0, it.vx).normalize(), tip));
    }
    o.position.y += up;
    if (it !== g.crumb) o.position.sub(pivot.set(0, half, 0).applyQuaternion(o.quaternion));
  }
  function update() {
    scatter();
    for (const piece of pool) {
      const { it, o, blob } = piece;
      const home = it === g.crumb ? false : !it.away && !it.bagged && !it.inHand && !it.flying;
      o.visible = home || it.inHand || it.flying;
      blob.visible = home;
      if (home || it.flying) {
        o.position.set(it.x, it.y, it.z);
        o.rotation.set(0, it.turn ?? 0, 0);
        if (it.flying) fly(piece);
        else if (piece.previous) { piece.previous = null; piece.turn.identity(); }
        o.scale.setScalar(1);
      }
      if (home) {
        blob.position.set(it.x, it.y + .00064, it.z);
        blob.rotation.set(-Math.PI / 2, it.turn, 0, "YXZ");
      }
    }
  }
  return { food, update, light: memory(kit, root, g, food) };
}
