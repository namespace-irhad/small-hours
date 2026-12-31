// A key describes wrist placement relative to the object, in mm.
// Both sides use the same convention. Positive X is outwards, Y up,
// Z towards him. Yaw, pitch, roll and curl are radians. Each finger
// has three flexions and one splay. Thumb opposition is separate.
import { Euler, Quaternion, Vector3 } from "three";

const root = new Vector3(), identity = new Quaternion();
export function gripKey(hand, key, origin = root, local = identity) {
  const { k } = hand;
  const [x, y, z] = key.wrist, [yaw, pitch, roll] = key.turn;
  const turn = new Quaternion().setFromEuler(new Euler(pitch, k * yaw, k * roll, "YXZ"));
  const f = new Vector3(0, 0, -1).applyQuaternion(turn);
  const d = new Vector3(-k, 0, 0).applyQuaternion(turn);
  const rot = hand.aim(f, d, new Quaternion()).premultiply(local);
  const arm = new Vector3(k * x, y, z).multiplyScalar(0.001).applyQuaternion(local);
  const out = new Vector3(k, 0, 0).applyQuaternion(local);
  return { spot: origin.clone(), arm, rot, out, curl: key.curl, thumb: key.thumb };
}

// Fitted to the weighted skin on the five pads, the palm and the
// inner phalanges. The bowl has a thin wall. The pot needs a low
// supporting hand on the left. The pie is too wide to hold at its
// diameter, so the hands turn round the near arc under the flange.
export const dishes = {
  nuts: {
    L: {
      wrist: [34.4861, 23.8167, 26.1023], turn: [-0.3097, -0.229, -0.4826], thumb: -0.0013,
      curl: [
        [0, 0, 0.0027, 0.0008],
        [0.1859, 0.2785, 0.2399, 0.0697],
        [0.1716, 0.2517, 0.2034, 0.0207],
        [0.1975, 0.2471, 0.1817, -0.031],
        [0.1446, 0.2198, 0.1636, -0.079],
      ],
    },
    R: {
      wrist: [34.4517, 23.7923, 26.1081], turn: [-0.3068, -0.2302, -0.4664], thumb: -0.0029,
      curl: [
        [0, 0, 0.0068, 0.0004],
        [0.205, 0.222, 0.215, 0.0691],
        [0.219, 0.1765, 0.1633, 0.0205],
        [0.26, 0.1626, 0.1383, -0.0307],
        [0.2311, 0.1338, 0.1208, -0.079],
      ],
    },
  },
  honey: {
    L: {
      wrist: [29.35, 11.48, 23.465], turn: [-0.3288, -0.1761, -0.8748], thumb: 0.1598,
      curl: [
        [0.0265, 0.1177, 0.0273, -0.0001],
        [0.2824, 0.4978, 0.3347, 0.0686],
        [0.1364, 0.4298, 0.1537, 0.0195],
        [0.1287, 0.2272, 0.1436, -0.0297],
        [0, 0.012, 0.007, -0.0629],
      ],
    },
    R: {
      wrist: [33.35, 44.1498, 22.6067], turn: [-0.2802, 0.1826, -0.0126], thumb: -0.0247,
      curl: [
        [0, 0, 0, 0.0015],
        [0.2034, 0.1403, 0.1411, 0.0691],
        [0.1579, 0.0922, 0.0944, 0.0214],
        [0.1472, 0.0685, 0.0563, -0.0307],
        [0, 0.012, 0.0072, -0.0738],
      ],
    },
  },
  pie: {
    L: {
      wrist: [44.7067, 27.4759, 64.1528], turn: [-0.7204, -0.4053, -0.2165], thumb: -0.48,
      curl: [
        [0, 0, 0, -0.0049],
        [0.1477, 0.2944, 0.2227, 0.069],
        [0.2725, 0.2808, 0.152, 0.02],
        [0.4635, 0.2831, 0.1125, -0.0302],
        [0.7799, 0.347, 0.1164, -0.0738],
      ],
    },
    R: {
      wrist: [43.0223, 25.1888, 62.3157], turn: [-0.7577, -0.3126, -0.3061], thumb: -0.48,
      curl: [
        [0, 0, 0, 0.007],
        [0.2509, 0.0555, 0.0415, 0.0695],
        [0.2994, 0.0964, 0.0643, 0.0197],
        [0.382, 0.1407, 0.0817, -0.03],
        [0.4538, 0.188, 0.1046, -0.0797],
      ],
    },
  },
};

// In the space of the lid, with the origin at its lower edge.
export const lidKnob = {
  wrist: [13.4475, 51.5929, 11.1016], turn: [0.2933, 0.067, 1.0126], thumb: -0.1175,
  curl: [
    [0.0009, 0.0063, 0.0028, 0.0007],
    [0.2069, 0.0122, 0.0327, 0.0706],
    [0.1082, 0.0915, 0.0939, 0.0214],
    [0.0837, 0.1381, 0.0646, -0.0332],
    [0.1386, 0.0207, 0.0588, -0.0865],
  ],
};

// Left palm, a little higher on the wall when taking the lid.
export const braceKey = {
  wrist: [53.0828, 35.7843, 62.1216], turn: [-0.7733, -0.2856, -0.3712], thumb: -0.3971,
  curl: [
    [0.0008, 0.0085, 0.0104, -0.0003],
    [0.1724, 0.3789, 0.3847, 0.0675],
    [0.3095, 0.4008, 0.1456, 0.02],
    [0.4894, 0.3216, 0.0965, -0.03],
    [0.6277, 0.3698, 0.1321, -0.08],
  ],
};
