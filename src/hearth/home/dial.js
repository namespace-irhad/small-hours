// Two folding rulers, each made from four lengths of a brass watch chain.
// The ruler supports the outside of the glass. It reaches over the raised
// bezel and returns empty to the bottle cap after the setting clicks shut.
import * as T from "three";
import { HALF, brass, bronze } from "./workshop.js";

const tilt = .29, duration = .82, link = .046, up = new T.Vector3(0, 1, 0);
const smooth = T.MathUtils.smoothstep;
const watch = (x, y, z) => new T.Vector3(x, y - .133, z - .25).applyAxisAngle(new T.Vector3(1, 0, 0), tilt);
const levels = [watch(-.116, .074, .265), watch(.116, .085, .265)];
const roots = [watch(-.151, .079, .325), watch(.151, .079, .325)];
const ids = ["tide_ring", "sun_crumb"];

// Visual only. Advance even on frames which don't draw the watch. Two
// presses in the same instant pass through the same escapement in order.
// Already seated pieces appear in place on arrival or reattachment.
export function winding() {
  const age = [Infinity, Infinity];
  return {
    advance(dt) { age[0] += dt; age[1] += dt; },
    press(id) {
      const i = ids.indexOf(id);
      if (i >= 0) age[i] = Math.min(0, age[1 - i] - duration);
    },
    reset() { age.fill(Infinity); },
    progress(i) { return age[i] / duration; },
  };
}

// All coordinates from here on are in the tilted face of the watch.
// First lift clear of the teeth of the cap. Then bring the glass upright
// and across in the air. The last part is straight down into the groove.
export function followSetting(which, u, point) {
  if (u >= 1) {
    point.set(0, 0, which ? .0315 : .0237);
    return 0;
  }
  const start = levels[which], across = smooth(u, .3, .78), down = smooth(u, .79, 1);
  const lift = smooth(u, 0, .4), clear = smooth(u, .035, .34);
  point.x = start.x * (1 - across);
  point.y = start.y * (1 - lift) + .012 * lift * (1 - across);
  point.z = start.z * (1 - clear) + .064 * clear * (1 - down) + (which ? .0315 : .0237) * down;
  return (tilt - HALF) * (1 - smooth(u, .24, .64));
}

export function hinges(which, u, joints) {
  const base = roots[which], end = joints[4];
  const angle = followSetting(which, u, end);
  const side = which ? 1 : -1, reach = which ? .011 : .044;
  const grip = which ? .013 : .006;
  end.x += side * reach;
  end.y -= grip * Math.sin(angle);
  end.z += grip * Math.cos(angle);
  joints[0].copy(base);
  joints[2].lerpVectors(base, end, .5);
  const span = end.distanceTo(base);
  // Equal-length folds about the spine. Project the preferred bend onto
  // the plane perpendicular to the spine, then solve the two triangles.
  const axis = joints[3].subVectors(end, base).normalize();
  const elbow = joints[1].set(side * .47, .85, 1);
  elbow.addScaledVector(axis, -elbow.dot(axis)).setLength(Math.sqrt(Math.max(0, link ** 2 - (span / 4) ** 2)));
  axis.copy(elbow).addScaledVector(base, .25).addScaledVector(end, .75);
  elbow.addScaledVector(base, .75).addScaledVector(end, .25);
}

function drive(group) {
  const alloy = new T.MeshStandardMaterial({ roughness: .49, metalness: .36, color: brass, emissive: 0x2f1407 });
  const rods = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 7), alloy, 8);
  const pins = new T.InstancedMesh(new T.SphereGeometry(.00365, 9, 5), alloy, 10);
  rods.name = "Eight brass links";
  pins.name = "Ten pivots";
  rods.frustumCulled = pins.frustumCulled = false;
  rods.receiveShadow = pins.receiveShadow = true;
  group.add(rods, pins);
  const points = Array.from({ length: 5 }, () => new T.Vector3());
  const pose = new T.Object3D(), axis = new T.Vector3();
  return (which, fraction) => {
    hinges(which, fraction, points);
    for (let i = 0; i < 5; ++i) {
      const p = points[i], q = points[i + 1];
      pins.setMatrixAt(which * 5 + i, pose.matrix.makeTranslation(p.x, p.y, p.z));
      if (!q) break;
      pose.position.lerpVectors(p, q, .5);
      pose.quaternion.setFromUnitVectors(up, axis.subVectors(q, p).normalize());
      pose.scale.set(.00185, link, .00185);
      pose.updateMatrix();
      rods.setMatrixAt(which * 4 + i, pose.matrix);
    }
    rods.instanceMatrix.needsUpdate = pins.instanceMatrix.needsUpdate = true;
  };
}

function glass(colour) {
  return new T.MeshStandardMaterial({
    color: colour, emissive: colour, emissiveIntensity: .38, roughness: .24, metalness: .27,
  });
}

export function dial(lens, b) {
  const parts = new T.Group();
  lens.add(parts);
  for (const side of [-1, 1]) {
    b.disc([side * .151, .0717, .325], .01, .014, bronze, "metal", [], 12, .008);
    b.ring([side * .151, .077, .325], .0084, .0015, brass, "metal", [HALF], 12);
  }
  const carry = drive(parts);
  const ring = new T.Mesh(new T.TorusGeometry(.044, .004, 9, 56), glass(0x44aaaf));
  const crumb = new T.Mesh(new T.IcosahedronGeometry(.016, 1), glass(0xffae37));
  ring.name = "Tide ring";
  crumb.name = "Crumb of sun";
  const lever = new T.Group();
  const handle = new T.Mesh(new T.CylinderGeometry(.0026, .0021, .028, 7), glass(0x91521f));
  handle.position.y = .014;
  const thumb = new T.Mesh(new T.SphereGeometry(.007, 9, 6), glass(0xb43e1c));
  thumb.position.y = .028;
  lever.add(handle, thumb);
  lever.position.set(.061, -.018, .01);
  parts.add(ring, crumb, lever);

  const glassware = [ring, crumb], moving = [NaN, NaN];
  return (home, watch, intensity) => {
    lever.rotation.z = -.81 - intensity * 1.4;
    for (let i = 0; i < 2; i++) {
      const item = glassware[i], id = ids[i];
      item.visible = home.clues.includes(id);
      const t = watch.progress(i);
      const fitted = home.seated.includes(id);
      const u = fitted ? T.MathUtils.clamp(t, 0, 1) : 0;
      item.rotation.x = followSetting(i, u, item.position);
      const hand = u < 1 ? u : 1 - T.MathUtils.clamp((t - 1.08) / .86, 0, 1);
      if (moving[i] !== hand) carry(i, hand);
      moving[i] = hand;
      item.material.emissiveIntensity = .29 + 1.58 * intensity + .69 * smooth(u, .28, .86) * (1 - smooth(t, 1, 1.56));
    }
  };
}
