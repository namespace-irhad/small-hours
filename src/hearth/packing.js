// Most pieces land in the first free stitch. An awkward last mirror or
// spoon should never require a sale when a different layout would fit.
import { FINDS, POCKETS } from "./catalog.js";
import { cells, dimensions, empty, fit, matches, occupied, weight } from "./grid.js";

const area = s => FINDS[s.itemId].size[0] * FINDS[s.itemId].size[1];
const largest = (a, b) => area(b) - area(a);
const copy = grid => grid.map(s => s && { ...s });

function insert(name, board, pieces) {
  const grid = copy(board);
  return pieces.every(piece => !fit(name, grid, piece)) ? grid : null;
}

// Fill open stacks but leave existing split stacks where the player put them.
function collect(grid, pieces) {
  const loose = [];
  for (const piece of pieces) {
    let n = piece.quantity;
    const max = FINDS[piece.itemId].stack;
    if (max > 1) for (const s of [...grid, ...loose]) {
      if (!matches(s, piece)) continue;
      const added = Math.min(max - s.quantity, n);
      s.quantity += added;
      n -= added;
      if (!n) break;
    }
    if (n) loose.push({ ...piece, quantity: n });
  }
  return loose;
}

const bit = at => 1n << BigInt(at);

// Fallback for a fragmented drawer (35 stitches) or a packed lining (15).
// At the first free stitch, either start a rectangle there or leave it for
// a single. Equal shapes need only one branch, regardless of pin and turn.
function arrange(name, board, pieces) {
  const grid = copy(board), cover = occupied(name, grid);
  const loose = collect(grid, pieces), single = [], groups = new Map();
  let skip = cover.filter(n => n < 0).length;
  for (const piece of loose) {
    if (area(piece) === 1) { single.push(piece); continue; }
    skip -= area(piece);
    const id = piece.itemId;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(piece);
  }
  if (skip < single.length) return null;
  const shapes = [...groups.values()];
  const failed = new Set();
  function place(at, mask, holes) {
    if (shapes.every(group => !group.length)) {
      for (let i = 0, k = 0; i < grid.length && k < single.length; i++) if (!(mask & bit(i))) grid[i] = single[k++];
      return true;
    }
    while (at < grid.length && mask & bit(at)) at++;
    if (at === grid.length) return false;
    const key = at + "/" + (mask >> BigInt(at)) + "/" + holes + "/" + shapes.map(group => group.length).join(".");
    if (failed.has(key)) return false;
    for (const group of shapes) {
      if (!group.length) continue;
      const next = group.pop(), [w, h] = dimensions(next);
      for (const piece of w === h ? [next] : [next, { ...next, turned: !next.turned }]) {
        const footprint = cells(name, at, piece);
        if (!footprint || footprint.some(i => mask & bit(i))) continue;
        grid[at] = piece;
        const marked = footprint.reduce((m, i) => m | bit(i), mask);
        if (place(at + 1, marked, holes)) return true;
        grid[at] = null;
      }
      group.push(next);
    }
    if (holes && place(at + 1, mask, holes - 1)) return true;
    failed.add(key);
    return false;
  }
  const fixed = cover.reduce((m, origin, i) => origin >= 0 ? m | bit(i) : m, 0n);
  return place(0, fixed, skip) ? grid : null;
}

// Try to keep every stitch. If that fails, keep pins in place and only
// finally refold the whole drawer. This never changes what a player kept.
export function pack(name, incoming, board = empty(name)) {
  if (weight(board) + weight(incoming) > POCKETS[name].grams) return null;
  const first = insert(name, board, incoming);
  if (first) return first;
  const sorted = [...incoming].sort(largest);
  const anchored = insert(name, board, sorted) ?? arrange(name, board, sorted);
  if (anchored || !board.some(Boolean)) return anchored;
  const fixed = board.map(s => s?.kept ? s : null);
  if (fixed.some(Boolean) && board.some(s => s && !s.kept)) {
    const loose = [...board.filter(s => s && !s.kept), ...incoming].sort(largest);
    const pinned = insert(name, fixed, loose) ?? arrange(name, fixed, loose);
    if (pinned) return pinned;
  }
  const all = [...board.filter(Boolean), ...incoming].sort(largest);
  return insert(name, empty(name), all) ?? arrange(name, empty(name), all);
}
