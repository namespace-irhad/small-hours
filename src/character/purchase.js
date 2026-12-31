// Baked contact on the packed food. Fit in the same coordinates as
// hands.onFood, with the original game hand. See art/character/purchase.mjs.
import { Quaternion, Vector3 } from "three";
import grips from "../../assets/character/grips.json" with { type: "json" };

function grip(a) {
  const v = i => new Vector3().fromArray(a, i);
  const curl = Array.from({ length: 5 }, (_, i) => a.slice(13 + i * 4, 17 + i * 4));
  return { spot: v(0), arm: v(3), out: v(6), rot: new Quaternion().fromArray(a, 9).normalize(), curl, thumb: a[33] };
}

// Several worlds use the same names for quite different shapes. Only
// reuse a hand pose when the item, size and packing orientation match.
const fitted = new Map();
for (const [key, data] of Object.entries(grips.grips)) {
  fitted.set(key, {
    q: new Quaternion().fromArray(data.q), size: new Vector3().fromArray(data.size),
    L: data.L && grip(data.L), R: grip(data.R),
  });
}
export function purchase(name, q, size, scale) {
  const pick = fitted.get(name);
  if (!pick || Math.abs(grips.scale - scale) > .00001 || pick.size.distanceTo(size) > .0005) return;
  if (Math.abs(q.dot(pick.q)) > .997) return pick;
}
