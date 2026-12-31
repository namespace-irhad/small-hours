// What he draws on the plaster over his bed with a burnt stick: where he went in the last nights, with a
// cross where he was caught, and three marks. Nothing is written there. A canvas, white where there is coal.
import { AREAS } from "../layout.js";
import { sackOnWall } from "../coal.js";
const W = 1280, H = 640;
const rough = (n) => { let s = (n * 2654435761) >>> 0; return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0), (s ^ (s >>> 13)) >>> 0) / 4294967296; };

export function drawWall(record, fresh) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = W, c.height = H;
  g.fillStyle = "#000", g.fillRect(0, 0, W, H);
  const R = rough(record.nights + 11);
  // A stroke of coal: many short dabs, thin where the hand is quick, open where the plaster is hollow.
  function stroke(pts, wide, dark, seed = 1) {
    const r = rough(seed * 97 + 5), wob = [r() * 9, r() * 9];
    let far = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay), n = Math.max(1, d / 1.5);
      for (let k = 0; k < n; k++, far += d / n) {
        const t = k / n, wx = 2.2 * Math.sin(far * 0.021 + wob[0]) + 1.1 * Math.sin(far * 0.083 + wob[1]), press = 0.55 + 0.35 * Math.sin(far * 0.013 + wob[1]) + 0.25 * (r() - 0.5);
        for (let q = 0; q < 3; q++) {
          if (r() > 0.4 + 0.6 * press) continue;
          const s = wide * (0.25 + 0.5 * r()) * (0.6 + 0.6 * press);
          g.fillStyle = `rgba(255,255,255,${dark * (0.25 + 0.6 * r()) * press})`;
          g.beginPath(), g.ellipse(ax + (bx - ax) * t + wx + (r() - 0.5) * wide, ay + (by - ay) * t + wx * 0.6 + (r() - 0.5) * wide, s, s * 0.7, r() * 3, 0, 7), g.fill();
        }
      }
    }
  }
  // The house from above, as somebody has it in his legs: x to the right, the hole at the bottom.
  const all = AREAS.flatMap((a) => [a.x ?? [a.min[0], a.max[0]]].map((x) => [x, a.z ?? [a.min[2], a.max[2]]])), lo = [Math.min(...all.map((a) => a[0][0])), Math.min(...all.map((a) => a[1][0]))], hi = [Math.max(...all.map((a) => a[0][1])), Math.max(...all.map((a) => a[1][1]))];
  const box = [70, 60, 850, 520], k = Math.min(box[2] / (hi[0] - lo[0]), box[3] / (hi[1] - lo[1])), at = (x, z) => [box[0] + (x - lo[0]) * k, box[1] + (z - lo[1]) * k];
  record.routes.slice(-5).forEach((r, i, list) => {
    const age = list.length - 1 - i, dark = [1, 0.5, 0.34, 0.24, 0.17][age], pts = [];
    for (let j = 0; j < r.path.length; j += 2) pts.push(at(r.path[j], r.path[j + 1]));
    // He draws rounder than he walked.
    let p = pts; for (let n = 0; n < 2; n++) p = p.map((a, j) => (j && j < p.length - 1 ? [(p[j - 1][0] + 2 * a[0] + p[j + 1][0]) / 4, (p[j - 1][1] + 2 * a[1] + p[j + 1][1]) / 4] : a));
    if (p.length > 1) stroke(p, age ? 5 : 7, dark, record.nights - age + 3);
    if (r.cross) { const [x, y] = at(...r.cross), s = 24; stroke([[x - s, y - s * 0.9], [x + s * 1.1, y + s]], 10, Math.min(1, dark * 1.3), i + 40), stroke([[x + s, y - s], [x - s * 1.1, y + s * 0.8]], 10, Math.min(1, dark * 1.3), i + 50); }
  });
  // A smear where he has wiped with his sleeve.
  if (record.routes.length > 1) for (let i = 0; i < 500; i++) { const t = R(); g.fillStyle = `rgba(255,255,255,${0.012 + 0.02 * R()})`; g.beginPath(), g.ellipse(180 + 420 * t + 30 * R(), 330 - 120 * t + 50 * R(), 26, 5, -0.28, 0, 7), g.fill(); }
  // A shut eye for a night in which nobody saw him. A jug for one in which nothing broke.
  const tally = (x, y, n, seed) => { for (let i = 0; i < Math.min(n, 40); i++) { const row = (i / 10) | 0, col = i % 10, X = x + 17 * col + (col > 4 ? 10 : 0), Y = y + 42 * row; stroke([[X + 3 * R(), Y], [X - 3 + 5 * R(), Y + 28]], 4.5, 0.75, seed + i); } };
  const arc = (x, y, rx, ry, a, b, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + rx * Math.cos(t), y + ry * Math.sin(t)]; });
  // All he ever brought home, as he counts it out there (src/coal.js).
  if (record.safe) sackOnWall(g, 862, 26, 1.5, record.safe);
  if (record.unseen) stroke(arc(985, 290, 46, 24, 0.1, 3.04), 6, 0.85, 17), [0.5, 1.05, 1.57, 2.1, 2.65].forEach((a, i) => stroke([[985 + 46 * Math.cos(a), 290 + 24 * Math.sin(a)], [985 + 62 * Math.cos(a), 290 + 42 * Math.sin(a)]], 4.5, 0.75, 18 + i)), tally(1052, 285, record.unseen, 200);
  if (record.whole) stroke([[958, 432], ...arc(985, 480, 38, 40, -2.3, -7.1, 24), [1012, 432], [958, 434]], 6, 0.85, 27), stroke(arc(1026, 470, 18, 20, -1.5, 1.6), 5, 0.75, 28), tally(1066, 450, record.whole, 300);
  return c;
}
