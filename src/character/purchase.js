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
    size: new Vector3().fromArray(data.size),
    choices: [data, ...(data.other ?? [])].map(({ q, L, R }) => ({
      q: new Quaternion().fromArray(q).normalize(), L: L && grip(L), R: grip(R),
    })),
  });
}
export function purchase(name, q, size, scale) {
  const book = fitted.get(name);
  if (!book || Math.abs(grips.scale - scale) > .00001 || book.size.distanceTo(size) > .0005) return;
  return book.choices.find(p => Math.abs(q.dot(p.q)) > .99996);
}

// Tall items lie down. Thin tools can be picked up by their stem with
// one hand. A broad piece or a long fish needs support on two sides.
export function packedBounds(size) {
  const laid = size.y > 1.3 * Math.max(size.x, size.z);
  const wide = Math.max(size.x, laid ? size.y : size.z) / 2;
  const both = wide > .052 && Math.max(size.y, size.z) > .036;
  return { wide, both, half: (laid ? size.z : size.y) * .5 };
}
