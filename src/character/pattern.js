// Metres, Y up. The first ring of the six cloth caches is the uncut edge.
// Looking down on the cutting table, +u runs from +X towards +Z.
export const U = 96, V = 40, NECK = 5, CUT = 1.45;
export const GRIPS = { L: 59, R: 33 };
// Leave one span open for the two ends. Match art/character/canvas.py.
export const EXITS = Array.from({ length: 16 }, (_, i) => 44 + i * 6);
export const cutAt = (i, j) => (j === NECK - 1 || j === NECK) && (i % 6 === 1 || i % 6 === 2);
const { max, min, sin, cos, exp, PI } = Math;
const tau = 2 * PI;
export function ease(x, a = 0, b = 1) {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t ** 3 * (10 + t * (6 * t - 15));
}

// All three parameters are ratios. Fullness already changes the cloth cache.
// Grow takes up slack below the tie. Wide pulls the free mouth sideways.
// Deep pays out the bottom for long goods, including negative travel for a
// short item. Keep the gathered neck at the same radius under a heavy load.
export function fitRows(rows, open, grow, wide, deep, lies) {
  const extra = min(.30, max(0, grow - 1));
  const pull = min(1, max(0, wide)) * (1 - lies);
  const length = min(1.25, max(-.48, deep)) * (1 - lies);
  for (let j = 0; j < V; j++) {
    const along = j / (V - 1);
    const free = open + (1 - open) * ease(j, NECK, NECK + 10);
    rows[2 * j] = (1 + free * extra) * (1 + pull * .78 * (1 - along * along));
    rows[2 * j + 1] = (1 + extra * (lies + (1 - lies) * free)) * (1 + free * length);
  }
  return rows;
}

// A seventh pose for the same cut. It opens across the lap. The corners
// bear load, the front panel rolls down and the base spreads on the floor.
// Pinched gathers run diagonally out from the two places his fingers pull.
export function spreadPattern() {
  const result = new Float32Array(U * V * 3);
  for (let i = 0; i < U; i++) {
    const a = tau * i / U - CUT, x = cos(a), z = sin(a);
    const side = x > 0 ? GRIPS.R : GRIPS.L;
    const distance = i - side, pin = exp(-((distance / 4.5) ** 2));
    const loose = 1 - pin;
    const front = max(0, z);
    const sag = .0847 - .0075 * z - .0103 * front * front - .0017 * x;
    const top = sag + pin * .0095
      + loose * (.0019 * sin(3 * a + .3) + .0017 * sin(5 * a - 1)
        + .00072 * sin(8 * a + .9) + .00029 * cos(13 * a - .2));
    for (let j = 0; j < V; j++) {
      const t = j / (V - 1), k = (j * U + i) * 3;
      const flat = ease(t, .77, 1);
      const tension = 1 - pin * (1 - ease(t, .04, .36));
      const branch = a + .09 * sin(5 * t + 2 * a) * t;
      const fan = sin(13 * branch + .6 * cos(8 * a)) * .0012
        + cos(8 * a - 4 * t) * .002 + sin(23 * a + 5 * t) * .00045;
      const wrinkle = tension * (.33 + .87 * ease(t, 0, .27)) * (.72 + .28 * cos(6 * t + a)) * fan;
      const belly = .004 * sin(t * PI) - .005 * ease(t, .68, .93);
      const pull = pin * .003 * (1 - ease(t, 0, .5));
      const wide = .0475 + belly + wrinkle + pull + .001 * sin(3 * a + 2 * t);
      const depth = .041 + belly + wrinkle - .0018 * cos(4 * a + 1)
        + .00165 * sin(2 * a + .49) - .0013 * front;
      // Fold the final row to a single seam like the simulated bag.
      result[k] = x * wide * (1 - flat) + .033 * x * flat;
      // Roll the cloth onto its bottom gusset, then tuck the actual seam
      // up off the floor. A single low row would leave it balanced on a tip.
      const flank = (top - .00027) * (1 - t) ** 1.15
        + .0022 * sin(3 * a + 13 * t) * sin(t * PI);
      result[k + 1] = .00027 + flank * (1 - ease(t, .711, .899)) + .00054 * ease(t, .935, 1);
      result[k + 2] = (z * depth + .0015 * x * sin(t * PI)) * (1 - flat);
    }
  }
  return result;
}
