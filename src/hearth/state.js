// The compiled layout is described once, in rules.js. Copy contiguous ranges
// from that description instead of maintaining a second C layout by hand.
import { Game } from "../rules.js";

export const BYTES = Game.size;

function section(path) {
  let at = 0, type = Game;
  for (const key of path.split(".")) {
    if (type.of) {
      if (!Number.isInteger(+key) || +key < 0 || +key >= type.n) throw Error("No such element " + path);
      type = type.of;
      at += +key * type.size;
    } else {
      const field = type.places[key];
      if (!field) throw Error("No such Blood field " + path);
      at += field.at;
      type = field.type;
    }
  }
  const bytes = type.size ?? (type === "f64" ? 8 : type === "bool" ? 1 : 4);
  return [at, at + bytes];
}

export function fields(list) {
  const runs = [];
  for (const [at, end] of list.split(/\s+/).map(section).sort(([a], [b]) => a - b)) {
    const last = runs.at(-1);
    if (last?.[1] === at) last[1] = end;
    else runs.push([at, end]);
  }
  return (from, to) => {
    if (from === to) return;
    const source = from.bytes(), dest = to.bytes();
    for (const [start, end] of runs) dest.set(source.subarray(start, end), start);
  };
}

// Ordered WebSocket delivery. A new connection always starts from zero.
// Prefix each changed range with its word offset and length in one word.
// In a busy frame a whole Game still fits in a single bounded packet.
export function encoder() {
  const n = BYTES / 4, previous = new Uint32Array(n), scratch = new Uint32Array(n + 1);
  return (bytes) => {
    if (bytes.byteLength !== BYTES) throw Error("Wrong night layout");
    const now = new Uint32Array(bytes.buffer, bytes.byteOffset, n);
    let size = 0;
    for (let i = 0; i < n;) {
      if (now[i] === previous[i]) { i++; continue; }
      const start = i++;
      // One unchanged word is cheaper than opening another range.
      while (i < n && (now[i] !== previous[i] || (i + 1 < n && now[i + 1] !== previous[i + 1]))) i++;
      const length = i - start;
      scratch[size++] = start << 16 | length;
      scratch.set(now.subarray(start, i), size);
      size += length;
    }
    previous.set(now);
    return new Uint8Array(scratch.buffer, 0, 4 * size);
  };
}

export function decoder() {
  const n = BYTES / 4, base = new Uint32Array(n), view = new Uint8Array(base.buffer);
  return (bytes) => {
    if (bytes.byteLength % 4 || bytes.byteLength > BYTES + 4) throw Error("Damaged night");
    const diff = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
    let end = 0;
    for (let i = 0; i < diff.length;) {
      const header = diff[i++], start = header >>> 16, length = header & 65535;
      if (!length || start < end || start + length > n || i + length > diff.length) throw Error("Damaged night");
      base.set(diff.subarray(i, i + length), start);
      end = start + length;
      i += length;
    }
    return view;
  };
}

// Two thieves may leave marks on the same step. Append both runs of new marks
// to the native 160-mark ring, so the walker can follow either trail.
const [trailAt] = section("trail"), [droppedAt] = section("trail.dropped");
const marks = Game.places.trail.type.places.marks.type;
const copyTrail = fields("trail");
const dropped = (g) => {
  const bytes = g.bytes();
  return new Uint32Array(bytes.buffer, bytes.byteOffset + droppedAt, 1);
};
export const markCount = (game) => dropped(game)[0];

export function joinTrails(a, b, start) {
  const total = dropped(a), end = markCount(b), size = marks.of.size;
  if (end > start) {
    const aa = a.bytes(), bb = b.bytes();
    for (let i = start; i < end; i++) {
      const at = trailAt + i % marks.n * size, to = trailAt + total[0]++ % marks.n * size;
      aa.set(bb.subarray(at, at + size), to);
    }
  }
  copyTrail(a, b);
}
