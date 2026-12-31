// What he draws with a burnt stick: his sack, black up to where it is full, and how many mouthfuls.
// For a moment it is there low at the side of the picture, and large on the wall over his bed.
const { min, max, sin, cos, PI } = Math;
export const rough = (n) => { let s = (n * 2654435761) >>> 0; return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0), (s ^ (s >>> 13)) >>> 0) / 4294967296; };
// A stroke of coal: many short dabs, thin where the hand is quick, open where the ground is hollow. from, to: only this part of it, 0..1.
export function stroke(g, pts, wide, dark, seed = 1, tone = "255,255,255", from = 0, to = 1) {
  const r = rough(seed * 97 + 5), wob = [r() * 9, r() * 9], k0 = wide / 5.5; let far = 0, all = 0;
  for (let i = 1; i < pts.length; i++) all += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay), n = max(1, d / (1.5 * k0));
    for (let k = 0; k < n; k++, far += d / n) {
      const t = k / n, wx = k0 * (2.2 * sin(far / k0 * 0.021 + wob[0]) + 1.1 * sin(far / k0 * 0.083 + wob[1])), press = max(dark >= 1 ? 0.74 : 0.3, 0.55 + 0.35 * sin(far / k0 * 0.013 + wob[1])) + 0.25 * (r() - 0.5), on = far / all >= from && far / all < to;
      for (let q = 0; q < 7; q++) {
        if (r() > 0.4 + 0.6 * press) continue;
        const s = wide * (0.1 + 0.26 * r() ** 2) * (0.6 + 0.6 * press), a = dark * (0.2 + 0.75 * r()) * press, x = ax + (bx - ax) * t + wx + (r() - 0.5) * wide, y = ay + (by - ay) * t + wx * 0.6 + (r() - 0.5) * wide, turn = r() * 3; if (!on) continue;
        g.fillStyle = `rgba(${tone},${a})`; g.beginPath(); g.ellipse(x, y, s, s * 0.7, turn, 0, 7); g.fill();
      }
    }
  }
}
// The sack in a field of 100 by 120: a wide edge, the cord round its neck at 30, below it the belly.
const LEFT = [[35, 31], [27, 40], [15, 54], [7, 72], [7, 91], [16, 107]], RIGHT = [[65, 31], [74, 40], [86, 53], [94, 71], [93, 92], [83, 108]];
const SACK = [[...LEFT, [32, 114], [50, 116], [68, 114], ...[...RIGHT].reverse()], [[35, 30], [29, 20], [22, 9], [33, 12], [41, 7], [50, 12], [60, 6], [68, 12], [79, 8], [71, 20], [65, 30]], [[31, 30], [50, 33.5], [70, 29.5]], [[31, 33.5], [50, 37], [69, 33]], [[69, 31], [80, 27], [87, 32], [79, 37], [70, 33], [82, 44], [84, 52]]];
const side = (list, y) => { for (let i = 1; i < list.length; i++) if (y <= list[i][1]) { const [a, b] = [list[i - 1], list[i]]; return a[0] + (b[0] - a[0]) * max(0, (y - a[1]) / (b[1] - a[1])); } return list.at(-1)[0] + (y - list.at(-1)[1]) * (list === LEFT ? 3 : -3); };
const level = (full) => 114 - 76 * full;
// To and fro with the flat of the coal, from one height up to another.
function scribble(from, to, seed) {
  const r = rough(seed + 3), out = []; let k = 0;
  // Slanting, quick, never twice the same.
  for (let y = level(from) + 3; y > level(to) - 1; y -= 2.6 + 1.6 * r(), k++) { const low = min(113, y + 4 + 3 * r()), high = max(level(to), y - 5 - 3 * r()), a = side(LEFT, low) + 3 + 5 * r(), b = side(RIGHT, high) - 3 - 5 * r(); out.push(...(k % 2 ? [[b, high], [a, low]] : [[a, low], [b, high]])); }
  return out;
}
const HEAP = [[36, 30], [64, 28], [60, 23], [34, 25], [29, 18], [70, 17], [74, 11], [27, 12], [20, 5], [80, 3], [70, -2], [28, -1], [36, -6], [66, -8]];
const arc = (x, y, rx, ry, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + rx * cos(t), y + ry * sin(t)]; });
// Digits as somebody makes them who learned them late. A field of 40 by 60.
const DIGITS = [
  [arc(19, 31, 15, 27, -1.2, -7.7, 22)], [[[8, 17], [21, 4], [20, 30], [21, 58]]], [[...arc(19, 18, 14, 14, -2.9, 0.7), [22, 38], [5, 56], [36, 54]]], [[...arc(17, 17, 13, 13, -2.6, 1.4), ...arc(17, 43, 16, 14, -1.5, 2.6)]],
  [[[24, 4], [4, 38], [36, 36]], [[27, 20], [26, 59]]], [[[33, 5], [11, 6], [8, 27], ...arc(18, 40, 15, 16, -1.9, 2.5)]], [[[28, 3], [12, 22], ...arc(19, 42, 14, 15, -2.7, -9.1, 20)]], [[[5, 7], [35, 5], [22, 30], [15, 58]], [[12, 32], [30, 30]]],
  [[...arc(19, 17, 11, 12, 1.4, -4.6, 16), ...arc(19, 43, 14, 14, -1.5, 4.7, 18)]], [[...arc(20, 19, 13, 14, 0.2, -6, 18), [32, 22], [29, 40], [20, 58]]],
];
const put = (pts, x, y, k) => pts.map(([a, b]) => [x + a * k, y + b * k]);
const number = (n, x, y, k, seed) => [...String(n)].flatMap((c, i) => DIGITS[+c].map((p, j) => [put(p, x + 44 * k * i, y + (((i * 7 + seed) % 5) - 2) * k, k), seed * 3 + i * 5 + j + +c]));
// For the wall: all of it at once, in the wall's own white.
export function sackOnWall(g, x, y, k, n) {
  SACK.forEach((p, i) => stroke(g, put(p, x, y, k), 4.6 * k, 1, 60 + i)); stroke(g, put(scribble(0, 1, 4), x, y, k), 4.6 * k, 0.8, 71);
  number(n, x + 116 * k, y + 40 * k, 1.15 * k, 5).forEach(([p, s]) => stroke(g, p, 6.4 * k, 1, s));
}

const BLACK = "15,12,9", W = 300, H = 150;
export function createCoal(parent = document.body) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), k = 1.02, X = 24, Y = 22; let scale = 0, shows = 0, stay = 0, full = 0, n = 0, over = false, jobs = [], drawn = false;
  c.style.cssText = "position:fixed;left:3.2vw;bottom:5vh;width:52vh;height:26vh;opacity:0;pointer-events:none"; c.dataset.coal = ""; parent.append(c);
  // Clay smeared on with the heel of the hand, in long pulls to the right, as on the wall over his bed: the coal is seen against it in the dark.
  // much: how thick. from, to: only this part of the pulls.
  function clay(x0, y0, x1, y1, pulls, much, seed, from = 0, to = 1) {
    const r = rough(seed);
    for (let i = 0; i < pulls; i++) {
      const y = y0 + (y1 - y0) * ((i + 0.5) / pulls) + 9 * (r() - 0.5), mid = 1 - Math.abs(2 * (i + 0.5) / pulls - 1) ** 2, a = x0 + 40 * r() * (1.3 - mid), b = x1 - 52 * r() * (1.3 - mid), rise = -7 - 9 * r(), hairs = 26; const tone = [];
      for (let h = 0; h < hairs; h++) tone.push([r(), r(), r(), r()]);
      if (i / pulls < from || i / pulls >= to) continue;
      for (const [u, v, w, z] of tone) {
        const yy = y + 5 + 26 * (u - 0.5), xa = a + 22 * v * v, xb = b - 60 * w * w, l = g.createLinearGradient(xa, 0, xb, 0), t = `${126 + 30 * z},${98 + 24 * z},${68 + 18 * z}`, k = much * (0.05 + 0.09 * v) * (0.35 + 0.65 * mid) * (1 - 1.6 * (u - 0.5) ** 2);
        l.addColorStop(0, `rgba(${t},0)`); l.addColorStop(0.16, `rgba(${t},${k})`); l.addColorStop(0.62, `rgba(${t},${k * 0.9})`); l.addColorStop(1, `rgba(${t},0)`);
        g.strokeStyle = l; g.lineWidth = 2 + 8 * w * w; g.beginPath(); g.moveTo(xa, yy); g.quadraticCurveTo((xa + xb) / 2, yy + rise, xb, yy + rise * 0.4); g.stroke();
      }
    }
  }
  function clean() { const want = max(1, min(3, (innerHeight * 0.26 * min(devicePixelRatio, 2)) / H)); if (want !== scale) (scale = want), (c.width = W * want), (c.height = H * want); g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, W, H); }
  const line = (pts, wide, dark, seed, time) => ({ time, did: 0, draw: (a, b) => stroke(g, pts, wide, dark, seed, BLACK, a, b) });
  const digits = (time) => number(n, X + 124 * k, Y + 42 * k, 1.12 * k, 5 + (n % 7)).map(([p, s], _, l) => line(p, 7.2, 1.1, s, time / l.length));
  const at = (p) => put(p, X, Y, k);
  function anew() { clean(); clay(0, 14, X + (n > 99 ? 292 : n > 9 ? 268 : 240) * k, H - 10, 14, 2.4, 3); SACK.forEach((p, i) => stroke(g, at(p), 4.4, 1.1, 60 + i, BLACK)); if (full > 0.01) stroke(g, at(scribble(0, full, 4)), 4.6, 0.95, 71, BLACK); jobs = []; if (n) digits(0).forEach((j) => j.draw(0, 1)); drawn = true; }
  return {
    canvas: c,
    // filled 0..1, count: mouthfuls in the sack, open: he looks into it, refused: something did not go in.
    update(dt, { filled, count, open, refused, away }) {
      if (away) { full = filled; n = count; over = false; stay = 0; drawn = false; } else {
        if (!drawn && (open || refused || Math.abs(filled - full) > 0.004 || count !== n)) anew();
        if (Math.abs(filled - full) > 0.004 || count !== n) {
          const more = filled > full, was = full; full = filled;
          if (!more) (n = count), anew(); else {
            // The new part first, then the number is wiped off and made anew.
            jobs.push(line(at(scribble(was, full, 4 + ((full * 50) | 0))), 4.6, 1, 72, 0.5));
            if (count !== n) { n = count; jobs.push({ time: 0.16, did: 0, draw: (a, b) => clay(X + 108 * k, Y + 34 * k, X + (n > 99 ? 268 : 232) * k, Y + 116 * k, 9, 2.3, 21, a, b) }, ...digits(0.4)); }
          }
          stay = 2.6;
        }
        if (refused && !over) { // With it the coal would go over the edge.
          over = true; stay = 2.8; if (full < 0.97) jobs.push(line(at(scribble(full, 1, 6)), 4.6, 0.8, 73, 0.3)); jobs.push(line(at(HEAP), 5.4, 1, 80, 0.4)); } else if (!refused && over) { over = false; drawn = false; if (stay > 0 || open) anew(); }
      }
      stay = max(0, stay - dt); shows += ((open || stay > 0 ? 1 : 0) > shows ? 1 : -1) * dt / (open || stay > 0 ? 0.18 : 0.6); shows = min(1, max(0, shows)); if (!open && stay <= 0 && shows === 0) drawn = false;
      for (let left = dt; jobs.length && left > 0; ) { const j = jobs[0], a = j.did, t = min(left, j.time * (1 - a)); j.did = j.time ? min(1, a + t / j.time) : 1; if (j.did > 0.999) j.did = 1; j.draw(a, j.did); left -= t; if (j.did === 1) jobs.shift(); else break; }
      c.style.opacity = (0.92 * shows).toFixed(2);
    },
  };
}
