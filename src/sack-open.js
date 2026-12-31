// The inspector uses the same world-space cloth as the shoulder strap.
// Its packing grid stays in logical metres so the mouse and Blood agree.
import { Euler, Quaternion, Vector3 } from "three";
import { ease } from "./character/pattern.js";

export const PACK_SCALE = .62, RIM = .086;
const TUCK = .014;
const { atan2, sin, cos, min, max, PI } = Math;

// The settler clears the head 74 mm behind the grid centre. Use some of
// the free ground to bring the binding to his wrists instead of moving his
// shoulders beyond his body. Keep the inspection camera in the cleared area.
export function inspection(state) {
  const target = new Vector3(), rot = new Euler(0, 0, 0, "YXZ"), q = new Quaternion();
  const centre = new Vector3(), anchor = new Vector3();
  return {
    centre, anchor, spread: 0, lift: 0, bed: 0, c: 1, s: 0,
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
      const back = .074;
      const tall = min(state.roof - .016, .168 + min(.003, max(0, 1.6 - camera.aspect) * .018));
      const side = -.001 + .00045 * sin(clock * 1.1);
      const up = tall + .00065 * sin(clock * 1.7);
      target.set(state.at.x + this.s * back + this.c * side, state.at.y + up,
        state.at.z + this.c * back - this.s * side);
      camera.position.lerp(target, move);
      // Sight line through the opening. Leave a band of the house above the
      // far lip. Derive the pitch from the headroom and the visible well.
      const pitch = -atan2(up - (.089 - this.drop), back - TUCK);
      rot.set(pitch, state.yaw, 0, "YXZ");
      camera.quaternion.slerp(q.setFromEuler(rot), move);
    },
  };
}
