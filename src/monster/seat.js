import { Quaternion, Vector3 } from "three";

// One rigid lower-body bone. Fit it once to the cut stone beneath the two
// forefeet and the front edge of the stool. The bind pose misses the stone
// by over 12 mm and sinks up to 17 mm into the wood. Undo the small rotation
// at the hips so the torso can keep solving in the original world frame.
export function seat(bone, at) {
  const pivot = new Vector3(0.30, 0.52, -0.53);
  const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.049)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.005));
  const base = at.legs.clone().sub(pivot).applyQuaternion(turn).add(pivot);
  base.y += 0.00654;
  base.z -= 0.005;
  bone.legs.position.copy(base);
  bone.hips.position.subVectors(at.hips, base).applyQuaternion(turn.clone().invert());
  return turn;
}
