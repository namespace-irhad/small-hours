// The little plan by the tally and the unfolded sheet on the workbench
// share one hand. One pixel on the original drawing is one centimetre.
import { AREAS, BOXES } from "../layout.js";
import { FIND, GLASS, GRAB, LAY, SUPPER } from "./tracing.js";

const W = 1024, H = 888, X = 760, Z = 444;
const tau = Math.PI * 2;
const ink = "#4b2e1d", pale = "#f2d698", red = "#ad3020", indigo = "#315858";
const pen = (c, points, colour, width) => {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.stroke();
};
function circle(c, x, y, radius, colour) {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fill();
}
function word(c, text, x, y, size = 34, colour = ink) {
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "italic bold " + size + "px Georgia, serif";
  c.lineWidth = 6;
  c.strokeStyle = "#e5c48c";
  c.strokeText(text, x, y);
  c.fillStyle = colour;
  c.fillText(text, x, y);
}
function paper() {
  const page = document.createElement("canvas");
  page.width = W; page.height = H;
  const c = page.getContext("2d");
  let state = 143;
  const r = () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296);
  c.lineJoin = c.lineCap = "round";
  c.beginPath();
  for (let i = 3; i < W; i += 9) c.lineTo(i, 3 + 5 * r());
  for (let j = 3; j < H; j += 8) c.lineTo(W - 6 - 6 * r(), j);
  for (let i = W - 6; i > 3; i -= 10) c.lineTo(i, H - 6 - 7 * r());
  for (let j = H - 7; j > 3; j -= 9) c.lineTo(5 + 10 * r(), j);
  c.closePath(); c.clip();
  const light = c.createRadialGradient(550, 318, 0, 548, 365, 740);
  light.addColorStop(0, "#ffe7b3"); light.addColorStop(.67, "#ebcb90"); light.addColorStop(1, "#aa6b3d");
  c.fillStyle = light; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 180; i++) circle(c, W * r(), H * r(), 4 + 42 * r(), "#75422109");
  c.strokeStyle = "#824518aa"; c.lineWidth = 2; c.strokeRect(26, 24, W - 54, H - 56);
  c.strokeStyle = "#60452275"; c.lineWidth = 1; c.strokeRect(30, 28, W - 62, H - 64);

  function block(x, y, w, h, paint, edge, size, hatch = false) {
    c.save();
    c.beginPath();
    c.moveTo(x, y);
    for (const [a, b] of [[x + w, y], [x + w, y + h], [x, y + h], [x, y]]) {
      c.lineTo(a + 2 * r() - 1, b + 2 * r() - 1);
    }
    c.closePath(); c.fillStyle = paint; c.fill();
    c.strokeStyle = edge; c.lineWidth = size;
    if (size) c.stroke();
    c.clip();
    if (hatch) for (let i = -h; i < w; i += 8) pen(c, [[x + i, y], [x + i + h, y + h]], "#4c210944", 1.5);
    c.restore();
  }

  for (const a of AREAS.slice(0, 5)) {
    const x = X + a.x[0] * 100, y = Z + a.z[0] * 100;
    const w = (a.x[1] - a.x[0]) * 100, h = (a.z[1] - a.z[0]) * 100;
    block(x - 4, y - 3, w + 8, h + 7, "#a1673a78", ink, 2, true);
    block(x, y, w, h, "#e7c58e", ink, 5);
  }
  // Doorways open into the floor. Blue chalk is the crawl space, including
  // the left turn, the two narrow cuts and the fork beyond the hall.
  for (const a of AREAS.slice(5)) {
    const x = X + a.x[0] * 100, y = Z + a.z[0] * 100;
    const w = (a.x[1] - a.x[0]) * 100, h = (a.z[1] - a.z[0]) * 100;
    if (a.name.startsWith("beam-gap")) continue;
    block(x - 2, y - 2, w + 4, h + 4, a.way ? "#88a9a0" : "#e7c58e", indigo, a.way ? 2 : 0);
  }
  c.setLineDash([2, 9]);
  for (const path of [[[830, 708], [830, 674], [560, 674], [560, 765], [520, 765]],
    [[830, 674], [895, 674], [895, 618]], [[415, 539], [260, 539]], [[260, 495], [260, 595]]]) {
    pen(c, path, "#244645", 3);
  }
  c.setLineDash([]);
  const furniture = new Set(["seat", "tabletop", "bench-top", "sack", "log", "barrel", "basket", "firewood", "bed",
    "wardrobe", "pillow", "trunk", "chair-seat", "wash-box", "side-table", "pantry-barrel", "pantry-crate",
    "shelf-1", "sack-big", "sack-small", "wood-box", "settle-seat", "cupboard", "hall-crate", "hall-barrel"]);
  for (const { name, min, max } of BOXES) if (furniture.has(name)) {
    block(X + 100 * min[0], Z + 100 * min[2], 100 * (max[0] - min[0]), 100 * (max[2] - min[2]),
      "#ba7b428c", "#71472a", 2.3, true);
  }
  // Flight of steps, a heel of bread, the ring of jars and their shadows.
  for (let i = 0; i < 4; i++) block(246 - 11 * i, 745, 9, 27, "#c8935b", ink, 1.8);
  for (let i = 0; i < 6; i++) {
    circle(c, 166, 681 + i * 24, 10, ink);
    circle(c, 166, 681 + i * 24, 7.6, "#bd8351");
    circle(c, 165, 680 + i * 24, 4.4, "#e2c289");
  }
  c.save(); c.translate(631, 428); c.rotate(-.34);
  c.beginPath(); c.ellipse(0, 0, 15, 8, 0, 0, tau); c.fillStyle = "#99542d"; c.fill();
  for (const x of [-7, 0, 7]) pen(c, [[x - 1, -6], [x + 3, -2]], "#edc391", 2.1);
  c.restore();
  word(c, "Bedchamber", 220, 314);
  word(c, "Pantry", 274, 695);
  word(c, "Kitchen", 804, 533, 42);
  c.save(); c.translate(452, 235); c.rotate(-Math.PI / 2); word(c, "Hall", 0, 0); c.restore();
  word(c, "Home", 836, 778, 36, indigo);
  word(c, "The House", 733, 105, 59);
  pen(c, [[603, 148], [739, 145], [870, 148]], ink, 2.7);
  for (let i = 0; i < 5; ++i) block(650 + 20 * i, 167, 20, 7, i % 2 ? pale : ink, ink, 1.3);
  word(c, "1 m", 792, 172, 26);
  // A folded corner under the remains of a tea ring.
  c.strokeStyle = "#8740172c"; c.lineWidth = 8;
  c.beginPath(); c.arc(43, 754, 97, -1.55, .5); c.stroke();
  for (const x of [341, 683]) {
    const fold = c.createLinearGradient(x - 14, 0, x + 14, 0);
    fold.addColorStop(0, "#521e0200"); fold.addColorStop(.48, "#45120035");
    fold.addColorStop(.5, "#fffbdc66"); fold.addColorStop(1, "#ffdabe00");
    c.fillStyle = fold; c.fillRect(x - 14, 0, 28, H);
  }
  return page;
}

let base;
export function chalkSpot([x, y]) {
  return [Math.round((x - X) / 5) * 5, Math.round((y - Z) / 5) * 5];
}

// The two chalk sticks on the tea table. A pale cross and a blue circle
// can sit on exactly the same point without one obscuring the other.
function cross(c, x, y, colour, width) {
  for (const side of [-1, 1])
    pen(c, [[x - 11, y + 10 * side], [x + 1, y - 2], [x + 12, y - 12 * side]], colour, width);
}

function round(c, x, y, colour, width) {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  c.ellipse(x, y, 24, 21.5, -.36, -.4, tau - .23);
  c.stroke();
}

function chalkMarks(c, chalk) {
  if (!chalk) return;
  c.save();
  c.lineCap = "round";
  if (chalk.b) {
    const [x, z] = chalk.b;
    round(c, X + x, Z + z, "#342015", 11);
    round(c, X + x, Z + z, "#46d0d1", 6.4);
  }
  if (chalk.a) {
    const [x, z] = chalk.a;
    cross(c, X + x, Z + z, "#432612", 11);
    cross(c, X + x, Z + z, "#ffe98a", 5.2);
  }
  c.restore();
}

export function drawPlan(canvas, trace, time = Infinity, scale = 1, chalk) {
  base ??= paper();
  if (canvas.width !== W * scale || canvas.height !== H * scale) { canvas.width = W * scale; canvas.height = H * scale; }
  const c = canvas.getContext("2d");
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, W, H);
  c.drawImage(base, 0, 0);
  const tip = trace?.length ? tracePath(c, trace, time) : undefined;
  chalkMarks(c, chalk);
  return tip;
}

function tracePath(c, trace, time) {
  c.lineJoin = c.lineCap = "round";
  const previous = [];
  let pin = null;
  for (const [x, z, t, mark] of trace) {
    const next = [X + x, Z + z, t];
    // A hand carries the thief from the cross to the jar.
    const joined = pin && mark !== GLASS;
    if (time < t) {
      if (joined) {
        const f = Math.max(0, (time - pin[2]) / Math.max(1, t - pin[2]));
        const tip = [pin[0] + (next[0] - pin[0]) * f, pin[1] + (next[1] - pin[1]) * f];
        pen(c, [pin, tip], red, 5.4);
        pin = tip;
      }
      break;
    }
    if (joined) {
      const stroke = [pin, next];
      pen(c, stroke, "#692915", 8);
      pen(c, stroke, "#bd3725", 5.2);
    }
    pin = next;
    if (mark) previous.push([mark, ...next]);
  }
  for (const [mark, x, y] of previous) {
    if (mark === GRAB) {
      for (const d of [-1, 1]) pen(c, [[x - 9, y - 11 * d], [x + 9, y + 11 * d]], "#442116", 5);
    } else {
      circle(c, x, y, 10.6, ink); circle(c, x, y, 7.6, mark === FIND ? "#ffcb50" : mark === LAY ? pale :
        mark === SUPPER ? "#dc662b" : "#a6d3cd");
      if (mark === GLASS) circle(c, x, y, 4.2, indigo);
    }
  }
  if (!pin) return;
  const [x, y] = pin;
  c.save(); c.translate(x, y); c.rotate(-.65);
  pen(c, [[0, 0], [35, 4]], "#5e2a0f6f", 5);
  pen(c, [[0, 0], [36, 0]], ink, 5);
  pen(c, [[0, 0], [36, 0]], "#d7b28c", 2);
  circle(c, 36, 0, 12.3, ink); circle(c, 36, 0, 10.1, red);
  circle(c, 33, -4, 3.7, pale);
  c.restore();
  return pin;
}
