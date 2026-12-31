// The coin is a plate in these hands. Its 2.6 mm edge can disappear
// inside a fingertip if the hand changes straight from its side to
// underneath. Pin the thumb, then wrap the last two fingers round the
// outside while the other hand still supports the opposite rim.
//
// Two editable keys in the plane of the coin, mirrored for the left.
// Wrist in mm from its centre. Yaw, pitch, roll and finger angles in
// radians. Fitted to skinned thumb and finger pads, including the board.
import { Euler, Quaternion, Vector3 } from "three";

const side = {
  wrist: [23.081, 8.379, 10.829], turn: [-0.042, -0.024, 0.2], thumb: 0.436,
  curl: [
    [0.515, 0.367, 0.014, 0], [0.373, 1.229, 0.677, 0.051],
    [0.309, 1.084, 0.592, 0.008], [0.155, 0.717, 0.529, -0.032], [0.214, 0.6, 0.248, -0.052],
  ],
};
const under = {
  wrist: [23.981, 1.393, 8.13], turn: [-0.04, -0.362, -0.745], thumb: 0.243,
  curl: [
    [0.449, 0.585, 0.181, 0.01], [0.426, 0.993, 0.557, 0.047],
    [0.407, 0.967, 0.481, 0], [0.275, 0.75, 0.504, 0.016], [0.76, 0.285, 0.17, -0.082],
  ],
};

export function holdCoin(hand, shape, local, rising) {
  const { k } = hand, key = rising ? under : side;
  const [x, y, z] = key.wrist, [yaw, pitch, roll] = key.turn;
  const turn = new Quaternion().setFromEuler(new Euler(pitch, k * yaw, k * roll, "YXZ"));
  const f = new Vector3(0, 0, -1).applyQuaternion(turn);
  const d = new Vector3(-k, 0, 0).applyQuaternion(turn);
  const rot = hand.aim(f, d, new Quaternion()).premultiply(local);
  const arm = new Vector3(k * x, y, z).multiplyScalar(0.001).applyQuaternion(local);
  const out = new Vector3(k, 0, 0).applyQuaternion(local);
  return { spot: shape.mid.clone(), arm, rot, out, curl: key.curl, thumb: key.thumb };
}
