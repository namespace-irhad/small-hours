// The inspector uses the same world-space cloth as the shoulder strap.
// Its packing grid stays in logical metres so the mouse and Blood agree.
import { Euler, Vector3 } from "three";
import { AT } from "./figure/rest.js";
import { ease } from "./character/pattern.js";

export const PACK_SCALE = .62, RIM = .086;
const TUCK = .014;
const brow = .172 - AT.head[1], toEar = AT.head[2];
const { atan2, sin, cos, min, max, PI } = Math;

// The settler clears the head 74 mm behind the grid centre. Use some of
// the free ground to bring the binding to his wrists instead of moving his
// shoulders beyond his body. Keep the inspection camera in the cleared area.
export function inspection(state) {
  const target = new Vector3(), rot = new Euler(0, 0, 0, "YXZ");
  const centre = new Vector3(), anchor = new Vector3();
  return {
    centre, anchor, spread: 0, lift: 0, bed: 0, c: 1, s: 0, dip: 0,
    // The rule clock controls both directions, including an interrupted Tab.
    place(t) {
      const yaw = state.yaw;
      this.c = cos(yaw);
      this.s = sin(yaw);
      this.spread = ease(t, .21, .97);
      this.lift = ease(t, .01, .74);
      this.drop = .36 * max(0, .164 - (state.roof - .015));
      centre.copy(state.at);
      centre.x += this.s * TUCK;
      centre.z += this.c * TUCK;
      anchor.copy(centre);
      anchor.y += RIM - this.drop + .012 * sin(PI * this.lift);
    },
    hold() {
      // Weight transfers away from each bearing point before the hand lifts.
      this.left = ease(state.open, .23, .45) * (1 - ease(state.both ?? 0, 0, .45));
      this.right = ease(state.open, .36, .56) * (1 - ease(state.reach, 0, .45));
    },
    lean(camera, clock, t) {
      const move = ease(t, 0, .98);
      const back = .0775;
      const tall = min(state.roof - .016, .168 + min(.003, max(0, 1.6 - camera.aspect) * .018));
      const side = -.001 + .00045 * sin(clock * 1.1);
      const up = tall + .00065 * sin(clock * 1.7);
      target.set(state.at.x + this.s * back + this.c * side, state.at.y + up,
        state.at.z + this.c * back - this.s * side);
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
      const off = state.yaw - rot.y;
      rot.y += atan2(sin(off), cos(off)) * t * t * (3 - 2 * t);
      rot.x -= (angle + rot.x) * move;
      rot.z *= 1 - move;
      camera.quaternion.setFromEuler(rot);
    },
  };
}
