// The inspector uses the same world-space cloth as the shoulder strap.
// Its packing grid stays in logical metres so the mouse and Blood agree.
import { Euler, Vector3 } from "three";
import { AT } from "./figure/rest.js";
import { ease } from "./character/pattern.js";

export const PACK_SCALE = .62, RIM = .086;
const TUCK = .014;
const brow = .172 - AT.head[1], toEar = AT.head[2];
const { atan2, sin, cos, min, max, PI, abs } = Math;

// Integral of a trapezoidal rate. Ease the two ends of a turn but give
// him time to move his shoulders round before his fingers close.
function pivot(t) {
  const ramp = .18;
  if (t >= 1) return 1;
  if (t <= ramp) return t * t / (2 * ramp * (1 - ramp));
  if (t >= 1 - ramp) return 1 - (1 - t) ** 2 / (2 * ramp * (1 - ramp));
  return (t - .5 * ramp) / (1 - ramp);
}

// The settler clears the head 74 mm behind the grid centre. Use some of
// the free ground to bring the binding to his wrists instead of moving his
// shoulders beyond his body. Keep the inspection camera in the cleared area.
export function inspection(state) {
  const target = new Vector3(), rot = new Euler(0, 0, 0, "YXZ");
  const centre = new Vector3(), anchor = new Vector3();
  return {
    centre, anchor, spread: 0, lift: 0, bed: 0, c: 1, s: 0, dip: 0,
    // The rule clock controls both directions, including an interrupted Tab.
    place(t, g, cloth = t) {
      const p = g.player, low = this.low = g.body.low;
      const delta = state.yaw - p.yaw - this.angle;
      const turn = this.angle += atan2(sin(delta), cos(delta));
      const angle = abs(turn), side = this.side = ease(angle, .12, 1.8);
      this.turn = pivot(t / (1 - side * .083));
      this.start = p.yaw;
      this.yaw = p.yaw + turn * this.turn;
      this.c = cos(this.yaw);
      this.s = sin(this.yaw);
      this.spread = ease(cloth, .21 + .06 * side, .97);
      this.lift = ease(cloth, .037 + .08 * side, .574 + .06 * side);
      this.cradle = ease(cloth, .14 + .19 * side, .435 + .185 * side);
      // Over the piece, before the arms lift. Move from the hips. The
      // load remains on the quilt while the shoulders come over his hands.
      const out = p.act?.kind === "out" && p.act;
      const u = out ? out.t : 0;
      this.bow = ease(u, .009, .196) * (1 - ease(u, .209, .456));
      this.fine = out && out.item.size ? 1 - ease(max(out.item.size[0], out.item.size[2]), .066, .107) : 0;
      this.drop = max(.032 * low, .55 * max(0, .168 - (state.roof - .016)));
      // Rotate the load about the planted feet, not about the final point
      // on the floor. Take it round on the inside of the turn, close to the
      // ribs, until the forearms can reach both sides together.
      const arc = this.yaw - state.yaw, c = cos(arc), s = sin(arc);
      const dx = state.at.x - p.x, dz = state.at.z - p.z;
      const close = side * (1 - ease(t, .32, .675));
      const back = TUCK + .022 * close, across = -.021 * close * Math.sign(turn);
      centre.set(p.x + c * dx + s * dz + this.s * back + this.c * across,
        state.at.y, p.z + c * dz - s * dx + this.c * back - this.s * across);
      // Keep the emerging corners clear as one goes past masonry. Slide
      // the support as a whole so packed items retain their local position.
      this.clearance.slide(p, centre, .035 + .023 * max(this.spread, this.cradle));
      // The seam takes the load first. The forearms are still bent, with
      // the knot high and a little closer to the trunk than the seam.
      // If Tab closes while the grip is occupied, let the slack binding
      // fall away from the parcel. Raising the tie early would draw the
      // far edge straight through a broad piece while the hands let go.
      const slack = ease(u, .07, .31) * (1 - ease(u, .626, .82));
      const high = ease(cloth, .105, .418) * (1 - ease(cloth, .48, .81)) * (1 - slack);
      anchor.copy(centre);
      anchor.x += this.s * .012 * high;
      anchor.z += this.c * .012 * high;
      anchor.y += RIM - this.drop + .016 * high + .005 * sin(PI * this.lift);
    },
    hold() {
      // Weight transfers away from each bearing point before the hand lifts.
      this.left = ease(state.open, .23 + .15 * this.side, .45 + .13 * this.side) * (1 - ease(state.both ?? 0, 0, .45));
      this.right = ease(state.open, .36 + .1 * this.side, .56 + .102 * this.side) * (1 - ease(state.reach, 0, .45));
      // The binding yields under each sleeve, then lifts off the quilt
      // as the forearms rise. The other side still holds a small piece.
      const press = this.spread * (1 - ease(state.out?.phase ?? 0, .255, .397));
      this.outside = state.out?.both ? ease(state.out.size.z, .121, .18) : 0;
      this.underL = press * ease(state.both, .17, .82);
      this.underR = press * ease(state.reach, .17, .82);
    },
    lean(camera, clock, t) {
      const move = ease(t, 0, .98);
      const bend = .014 + .0044 * this.fine + .0053 * this.low;
      const back = .0775 - .006 * this.low - bend * this.bow;
      const narrow = min(.003, max(0, 1.6 - camera.aspect) * .018);
      const tall = min(state.roof - .016, .168 + narrow - .039 * this.low);
      const side = -.001 + .00045 * sin(clock * 1.1);
      const up = tall - (.013 + .0015 * this.fine + narrow) * this.bow + .00065 * sin(clock * 1.7);
      const c = cos(state.yaw), s = sin(state.yaw);
      target.set(state.at.x + s * back + c * side, state.at.y + up,
        state.at.z + c * back - s * side);
      camera.position.lerp(target, move);
      // The reference point for shoulders is above the visible eye during a
      // nod. Lower the eye on the arc around the ear so looking into the
      // sack does not add ten millimetres to the length of his neck.
      const height = up - (.089 - this.drop);
      let angle = atan2(height, back - TUCK);
      for (let i = 0; i < 3; i++) {
        this.dip = toEar * sin(angle) + brow * (1 - cos(angle));
        angle = atan2(height - this.dip, back - TUCK);
      }
      this.dip *= move;
      // Turn on a level horizon even when the nearest usable spot is at
      // his side. Never replace the player's actual aim on the way back.
      rot.setFromQuaternion(camera.quaternion, "YXZ");
      const off = this.start - rot.y;
      rot.y += atan2(sin(off), cos(off)) * this.turn + this.yaw - this.start;
      rot.x -= (angle + rot.x) * move;
      rot.z *= 1 - move;
      camera.quaternion.setFromEuler(rot);
    },
  };
}
