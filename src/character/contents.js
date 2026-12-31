// Presentation of the real packing grid. The hand and the floor own the
// visible prop in turn. Only the rules change what is carried or taken.
import { Box3, Group, Object3D, Quaternion, Vector3 } from "three";
import { createPile, SMALL } from "../pile.js";
import { inspection, PACK_SCALE, RIM } from "../sack-open.js";
import { ease } from "./pattern.js";
import { purchase, packedBounds } from "./purchase.js";
import { parcel } from "./parcel.js";
import { clearance, space } from "./space.js";

const { min, max, sin, cos, hypot, exp, sqrt, PI } = Math;
const small = SMALL * PACK_SCALE, up = new Vector3(0, 1, 0);
const V = () => new Vector3();
const follow = (a, b, dt, time) => a + (b - a) * (1 - exp(-dt / time));

// Measure the unloaded model in the same local coordinates as the grid.
// Keep its pivot, including the offset of items that lie on a side.
function dimensions(food) {
  const known = {}, box = new Box3(), child = new Box3();
  function of(name, o = food.get(name)) {
    if (known[name]) return known[name];
    const p = o.position.clone(), q = o.quaternion.clone(), s = o.scale.clone();
    o.position.setScalar(0);
    o.quaternion.identity();
    o.scale.setScalar(1);
    o.updateMatrixWorld(true);
    box.makeEmpty();
    o.traverse(k => {
      if (!k.geometry) return;
      k.geometry.computeBoundingBox();
      box.union(child.copy(k.geometry.boundingBox).applyMatrix4(k.matrixWorld));
    });
    o.position.copy(p);
    o.quaternion.copy(q);
    o.scale.copy(s);
    o.updateMatrixWorld(true);
    return (known[name] = { mid: box.getCenter(V()), size: box.getSize(V()) });
  }
  return { of, known };
}

// A single inspector for either an owner or an observer. It has no pointer
// of its own and knows no house furniture. Its caller supplies both.
export function contents(food, input, locate) {
  const { of, known } = dimensions(food);
  const pile = createPile(food), nest = new Group();
  const lip = new Object3D(), base = new Object3D();
  nest.name = "nest";
  lip.name = "mouth-centre";
  base.name = "bed";
  nest.add(lip, base);
  nest.visible = false;
  nest.scale.setScalar(PACK_SCALE);
  const state = {
    on: false, open: 0, yaw: 0, reach: 0, both: 0, pick: -1, over: null, out: null,
    at: V(), other: V(), hand: V(), left: V(), right: V(),
    known, of, nest, near: [], lies: {}, ready(names) { pile(names); },
  };
  const frame = state.inspection = inspection(state);
  frame.clearance = clearance(state);
  const owner = V(), right = V(), ahead = V(), v = V(), point = V(), q = new Quaternion();
  const contacts = frame.contacts = [];
  frame.support = 0;
  frame.parcel = parcel(food, PACK_SCALE);
  let found = null, prior = null, hover = false, first = false, clock = 0;

  // Project each oriented bound onto the bottom of the bag. A short
  // elliptical contact shadow travels with a piece as long as it bears
  // down on the cloth. No projector, shadow map or per-actor render target.
  const ex = V(), ey = V(), ez = V();
  function press(c, at, size, rotation, scale) {
    ex.set(.5 * size.x * scale, 0, 0).applyQuaternion(rotation);
    ey.set(0, .5 * size.y * scale, 0).applyQuaternion(rotation);
    ez.set(0, 0, .5 * size.z * scale).applyQuaternion(rotation);
    const low = at.y - sqrt(ex.y ** 2 + ey.y ** 2 + ez.y ** 2);
    c.weight = 1 - ease(low - frame.bed - frame.centre.y, .003, .016);
    if (!c.weight) return;
    const xx = ex.x ** 2 + ey.x ** 2 + ez.x ** 2 + .005 ** 2;
    const zz = ex.z ** 2 + ey.z ** 2 + ez.z ** 2 + .005 ** 2;
    const xz = ex.x * ex.z + ey.x * ey.z + ez.x * ez.z;
    const r = .66 / (xx * zz - xz ** 2);
    c.x = at.x;
    c.z = at.z;
    c.xx = zz * r;
    c.zz = xx * r;
    c.xz = -xz * r;
    contacts.push(c);
  }

  function begin(g, dt, carrying = false) {
    if ((!g.keep.open && !carrying) || g.mode !== "play") return false;
    if (state.on) {
      // An already-held movement key is still legal during inspection.
      // Keep the load within reach even as a foot crosses a step. This also
      // runs in the companion view, which may skip the local camera pass.
      const p = g.player;
      if (p.x === owner.x && p.y === owner.y && p.z === owner.z) return true;
      state.at.x += p.x - owner.x;
      state.at.y += p.y - owner.y;
      state.at.z += p.z - owner.z;
      frame.clearance.find(p);
      if (!g.keep.laid) frame.clearance.follow(p, dt);
      right.set(cos(state.yaw), 0, -sin(state.yaw));
      ahead.set(-sin(state.yaw), 0, -cos(state.yaw));
      owner.copy(p);
      return true;
    }
    const r = found ?? locate(g.player, of);
    found = null;
    if (!r) return false;
    owner.copy(g.player);
    frame.clearance.find(g.player);
    frame.angle = 0;
    state.yaw = r.yaw;
    state.roof = r.roof;
    state.at.set(r.x, r.y, r.z);
    right.set(cos(r.yaw), 0, -sin(r.yaw));
    ahead.set(-sin(r.yaw), 0, -cos(r.yaw));
    prior = null;
    hover = false;
    first = true;
    state.on = true;
    return true;
  }
  function lean(camera, g, dt) {
    if (!begin(g, dt)) return;
    frame.place(g.keep.open, g);
    frame.lean(camera, clock + dt, g.keep.open);
  }

  function acquire(a) {
    const name = a.item.name, at = state.lies[name];
    const { mid, size } = of(name), m = food.get(name);
    const local = at?.p ?? point.set(0, state.bed + .018, 0);
    const r = at?.q ?? q.identity();
    const turn = nest.quaternion.clone().multiply(r);
    const start = local.clone().add(v.copy(mid).multiplyScalar(SMALL).applyQuaternion(r))
      .applyMatrix4(nest.matrixWorld);
    const end = new Quaternion().setFromAxisAngle(up, a.turn ?? a.from.turn ?? a.item.turn ?? 0);
    const finish = mid.clone().applyQuaternion(end).add(v.set(a.from.x, a.from.y, a.from.z));
    const { both, wide, half } = packedBounds(size);
    const little = !both && (1 - ease(half, .008, .025));
    const long = ease(wide, .097, .124);
    const direction = Math.sign(v.subVectors(finish, start).dot(right)) || -1;
    const grip = state.reach > .23 ? state.hand.clone().sub(start) : V().setY(size.y * small * .37);
    state.out = {
      act: name, m, mid, size, turn, start, finish, end, wide, grip, half, both, little, long, direction,
      spreadAtTouch: state.unfolded,
      purchase: purchase(name, r, size, small), touch: {}, close: 0,
      pose: { p: V(), q: new Quaternion(), s: small }, caught: state.reach,
      bearing: { p: V(), q: new Quaternion(), s: small },
      preview: state.hand.clone(), axis: right.clone(),
    };
    // Once the rules choose a drop site, reserve the space needed to
    // return the sling around it. No extra volume in the rules or save.
    const angle = a.turn ?? a.from.turn ?? a.item.turn ?? 0;
    state.beside = { name, centre: finish, size, c: cos(angle), s: sin(angle),
      site: v.set(a.from.x, a.from.y, a.from.z).clone(), weight: 0 };
  }

  // Aim at the moving hull. One hand can cup a small piece from above.
  // A broad one is cradled on its flanks. Changing scale or orientation
  // should move the bearing points along with the food.
  function bear(out, o, side) {
    const { size, pose } = o;
    out.copy(right).multiplyScalar(side * (o.both ? .92 : .29))
      .setY(o.both ? .47 : 1).addScaledVector(ahead, o.both ? -.17 : -.08).normalize();
    v.copy(out).applyQuaternion(q.copy(pose.q).invert());
    const span = hypot(v.x / max(.001, size.x), v.y / max(.001, size.y), v.z / max(.001, size.z));
    out.multiplyScalar(.5 * pose.s / span);
  }

  function put() {
    if (!state.out?.show) return;
    const { m, pose } = state.out;
    m.position.copy(pose.p);
    m.quaternion.copy(pose.q);
    m.scale.setScalar(pose.s);
    m.visible = true;
  }

  function lift(a) {
    const o = state.out, { pose, half, wide } = o;
    const t = a.t, leave = ease(t, .431, .853), clear = ease(t, .203, .47);
    const lower = ease(t, .669, .851), scale = small + (1 - small) * ease(t, .636, .85);
    const height = max(o.start.y, state.at.y + RIM - frame.drop + .008 + half * small);
    // The elbow brings a pinched edge in as he straightens up. With
    // a heavy two-handed piece his own weight is already over the item.
    const inward = .0108 * o.little * ease(t, .204, .417);
    // His hands stay in the packed frame until the load clears the binding.
    // It passes in front of his arms, then turns as it falls to the table.
    point.lerpVectors(o.start, o.finish, leave);
    point.y = o.start.y + (height - o.start.y) * clear;
    // A short free arc clears the far roll while the near forearm
    // drops. Its rise is proportional to the projected breadth.
    point.y += .046 * wide * sin(PI * ease(t, .422, .703));
    point.y += (o.finish.y - point.y) * lower;
    point.addScaledVector(ahead, (.024 + wide * .51) * sin(PI * leave) - inward * (1 - leave));
    // The laid fish can be longer than its owner's reach. Its leading
    // tip circles past the nearer wrist before the far end comes down.
    const sweep = ease(t, .552, .684) * (1 - ease(t, .71, .851));
    point.addScaledVector(right, .114 * o.long * sweep * o.direction);
    // Tip the far side with the wrists. When he lets the food slide,
    // the hands must keep braking at the point of release, not chase it
    // through a much larger turn. Keep that point in the same world frame.
    const still = o.bearing;
    still.q.setFromAxisAngle(o.axis, .106 * ease(t, .26, .438)).multiply(o.turn);
    still.p.copy(o.start).addScaledVector(ahead, -inward);
    still.p.y += (height - o.start.y) * clear;
    still.p.sub(v.copy(o.mid).multiplyScalar(small).applyQuaternion(still.q));
    pose.q.copy(still.q).slerp(o.end, ease(t, .482, .811));
    pose.p.copy(point).sub(v.copy(o.mid).multiplyScalar(scale).applyQuaternion(pose.q));
    pose.s = scale;
    o.show = t < .86;
    if (o.show) {
      put();
      state.near.push(o.m);
      press(o.touch, point, o.size, pose.q, pose.s);
    }
    // The pads leave the roll first. A large piece comes up on both palms.
    // As it passes out of arm's reach it drops the last distance to the rule
    // position. No rule point or effect is advanced to that earlier release.
    o.phase = t;
    o.close = ease(t, .109, .198) * (1 - ease(t, .399, .488));
    state.reach = (o.caught + (1 - o.caught) * ease(t, 0, .182)) * (1 - ease(t, .41, .648));
    state.both = o.both ? ease(t, .021, .198) * (1 - ease(t, .394, .642)) : 0;
    bear(state.hand, o, 1);
    state.hand.lerp(o.grip, 1 - ease(t, 0, .187)).add(point);
    bear(state.other, o, -1);
    state.other.add(point);
  }

  function arrange(dt, g, now) {
    clock = now;
    for (const o of state.near) o.scale.setScalar(1);
    state.near.length = contacts.length = 0;
    const p = g.player, t = g.keep.open;
    const a = g.mode === "play" && p.act?.kind === "out" && food.has(p.act.item.name) ? p.act : null;
    if (!a) state.out = null;
    const drop = state.beside;
    if (drop) {
      if (a && a.item.name === drop.name) drop.weight = ease(a.t, .203, .46);
      else {
        const item = g.items.find(i => i.name === drop.name);
        if (!item || item.bagged || item.home || item.inHand || item.away ||
            v.copy(item).distanceToSquared(drop.site) > .0004 ||
            v.copy(p).distanceToSquared(drop.centre) > .0841) state.beside = null;
      }
    }
    // The camera follows the original Tab clock. If his hands are full
    // the cloth can still be resting on the floor as he looks away.
    const leaving = a && state.out?.act === a.item.name;
    // The cloth weights are already eased in place(). Keep an almost
    // constant rate in the middle so the nested curves do not hurry the
    // return past his thigh or snap the grip onto the shoulder tape.
    const back = leaving ? min(1, max(0, (a.t - .419) / .346)) : 1;
    const free = leaving ? state.out.spreadAtTouch * (1 - back) : 0;
    const cloth = state.unfolded = max(t, free);
    state.on = begin(g, dt, cloth > 0);
    nest.visible = state.on;
    state.open = state.on ? t * t * (3 - 2 * t) : 0;
    if (!state.on) {
      state.unfolded = 0;
      state.pick = -1;
      state.over = null;
      state.lies = {};
      state.reach = state.both = 0;
      if (a && state.out?.act === a.item.name) lift(a);
      return;
    }
    frame.place(t, g, cloth);
    nest.position.copy(frame.centre);
    nest.rotation.y = frame.yaw;
    nest.updateMatrixWorld();
    // Do not repack the other things before the chosen one has left. The
    // original rules retain ownership until 30% and permit an interruption.
    const names = p.bag.filter(it => food.has(it.name)).map(it => it.name);
    const heap = pile(names);
    frame.filled = min(1, p.purse.filled);
    frame.support = first ? +!!names.length : follow(frame.support, +!!names.length, dt, .125);
    const low = (names.length ? .037 : .026) - .43 * frame.drop;
    // The lining catches on the front tape as the mouth opens. An egg at
    // the bottom of a 70 mm well would require the full shoulder to follow
    // the wrist inside. Take up that slack without stacking heavy hauls
    // above the roll. Keep the original item coordinates relative to it.
    const high = heap.high * PACK_SCALE;
    // Gather the loose near lining over his forearm for a lone button,
    // thin coin or key. That final fold lets him pinch it between thumb
    // and forefinger while the elbow is still bent.
    const thin = 1 - ease(high, .002, .025);
    const gathered = !names.length ? 0 : min(.055 + .0125 * thin - .9 * frame.drop,
      .064 + .0056 * thin - .86 * frame.drop - .5 * high, RIM - .91 * frame.drop - high);
    const goal = max(gathered, .018 - .44 * frame.drop,
      low + (RIM - low - frame.drop) * frame.filled - high);
    if (first) frame.bed = goal;
    else if (!a || a.t > .34) frame.bed = follow(frame.bed, goal, dt, .143);
    if (prior !== heap) frame.parcel.fit(heap);
    frame.parcel.settle(dt, first, frame.bed, frame.spread);
    first = false;
    state.bed = frame.bed / PACK_SCALE;
    lip.position.y = (RIM - frame.drop) / PACK_SCALE;
    base.position.y = state.bed;

    if (a && state.out?.act !== a.item.name) acquire(a);
    if (frame.cradle > .995) for (const i of heap.list) {
      const o = food.get(i.name), key = i.name;
      v.set(i.x, state.bed + i.y, i.z);
      let at = state.lies[key];
      if (!at) at = state.lies[key] = { p: v.clone(), q: i.q.clone() };
      else {
        if (heap !== prior) {
          at.from = at.p.clone();
          at.turn = at.q.clone();
          at.since = 0;
          at.span = min(.45, max(.23, at.from.distanceTo(v) * PACK_SCALE / .128));
        }
        if (at.from) {
          const s = ease(at.since / at.span);
          at.p.lerpVectors(at.from, v, s);
          at.q.copy(at.turn).slerp(i.q, s);
          at.since += dt;
          if (s >= 1) at.from = at.turn = null;
        } else {
          at.p.copy(v);
          at.q.copy(i.q);
        }
      }
      if (state.out?.act === key) continue;
      o.position.copy(at.p).applyMatrix4(nest.matrixWorld);
      o.quaternion.copy(nest.quaternion).multiply(at.q);
      o.scale.setScalar(small);
      o.visible = true;
      state.near.push(o);
      const { mid, size } = of(key);
      point.copy(mid).multiplyScalar(small).applyQuaternion(o.quaternion).add(o.position);
      press(at.touch ??= {}, point, size, o.quaternion, small);
    }
    prior = heap;
    for (const key in state.lies) if (!names.includes(key)) delete state.lies[key];

    const x = input.handX, z = -input.handY;
    const under = t > .8 && !p.act ? heap.at(x, z) : null;
    state.pick = under ? g.items.findIndex(i => i.name === under.name) : -1;
    state.over = under?.name ?? null;
    if (state.out) {
      lift(a);
      hover = false;
    } else {
      state.both = 0;
      // A centred pointer may take the centre piece. Keep both hands on
      // the binding until the player actually moves the pointer or clicks.
      const reach = under && hypot(x, z) > .002;
      if (reach) {
        point.set(under.x, state.bed + under.y, under.z).applyMatrix4(nest.matrixWorld);
        if (!hover && state.reach < .08) state.hand.copy(point);
        else state.hand.lerp(point, 1 - exp(-dt / .052));
      }
      state.reach = follow(state.reach, reach ? 1 : 0, dt, .063);
      hover = !!reach;
      if (!hover && state.reach < .016) state.hand.copy(state.right);
    }
    frame.hold();
  }
  return Object.assign(state, {
    room(p) { return !!(found = locate(p, of)); },
    aimAt: lean, arrangeAt: arrange, lift, put,
  });
}

// Adventures and Hearth both create one copy per actor. The active world
// supplies its own floor, headroom and collection of non-authoritative props.
export function travelling(input, g, food, { site, fittings, kit } = {}) {
  const p = g.player;
  let bridge, search;
  const pack = contents(food, input, () => {
    // Journeys with their own landing test own both the permission to open
    // and the point that the simulation uses for placing an object beside it.
    if (g.keep.laid) return g.keep.laid;
    if (site) return site(g);
    if (!search || bridge !== g.level.shortcut?.active) {
      bridge = g.level.shortcut?.active;
      search = space(g.level.boxes.filter(b => b.active));
    }
    const around = g.items.filter(i => !i.bagged && !i.away && !i.inHand &&
      i.y >= p.y - .05 && i.y < p.y + .13).map(i => ({
        x: i.x, z: i.z, r: .39 * max(i.size[0], i.size[2]),
      }));
    return search(p, p.yaw, .172 - .088 * g.body.low, around);
  });
  // The spring, wire and felt are authored for the original 1:1 grid.
  // Keep them as a group and lift the mount with the far binding. Check
  // for both adapters so an older observer can still use a plain sack.
  const mount = new Group();
  const inspect = kit && fittings && g.gear?.size ? fittings(kit, mount, g) : null;
  if (inspect) pack.nest.add(mount);
  return Object.assign(pack, {
    walls: g.level.boxes,
    aim(camera, dt) {
      pack.aimAt(camera, g, dt);
      pack.open = ease(g.keep.open);
    },
    arrange(dt) {
      pack.arrangeAt(dt, g, g.night.clock);
      if (!inspect) return;
      const frame = pack.inspection;
      mount.visible = pack.on && frame.spread > .18;
      if (!mount.visible) return;
      mount.position.y = (RIM + .003 - frame.drop) / PACK_SCALE - .06;
      mount.scale.set(1.11, 1, 1.17).multiplyScalar(ease(frame.spread, .18, .64));
      inspect(g.items[pack.pick]);
    },
  });
}
