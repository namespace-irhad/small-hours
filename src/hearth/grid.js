// A stack lives at the top left stitch of its footprint. Never persist a second
// copy in a covered cell. The same fit test drives the pointer preview and moves.
import { FINDS, POCKETS, good } from "./catalog.js";

export function empty(name) {
  const { width, height } = POCKETS[name];
  return Array(width * height).fill(null);
}

export function dimensions(stack) {
  const [w, h] = FINDS[stack.itemId].size;
  return stack.turned ? [h, w] : [w, h];
}

export function cells(name, at, stack) {
  const { width, height } = POCKETS[name], [w, h] = dimensions(stack);
  if (!Number.isInteger(at) || at < 0 || at % width + w > width || Math.floor(at / width) + h > height) return null;
  const out = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push(at + i + j * width);
  return out;
}

// Each covered cell points back to its stack. null means a damaged grid.
export function occupied(name, grid) {
  const cover = Array(grid.length).fill(-1);
  for (let at = 0; at < grid.length; at++) {
    const stack = grid[at];
    if (stack === null) continue;
    if (!stack || !good(stack.itemId) || !Number.isInteger(stack.quantity) ||
      stack.quantity <= 0 || stack.quantity > FINDS[stack.itemId].stack ||
      typeof stack.turned !== "boolean" || typeof stack.kept !== "boolean") return null;
    const area = cells(name, at, stack);
    if (!area || area.some((n) => cover[n] !== -1)) return null;
    for (const n of area) cover[n] = at;
  }
  return cover;
}

export const weight = (grid) => grid.reduce((n, s) => n + (s ? FINDS[s.itemId].grams * s.quantity : 0), 0);
export const count = (grid, id, includeKept = true) => grid.reduce((n, s) =>
  n + (s?.itemId === id && (includeKept || !s.kept) ? s.quantity : 0), 0);

export function validGrid(name, grid) {
  const { width, height, grams } = POCKETS[name];
  return Array.isArray(grid) && grid.length === width * height && !!occupied(name, grid) && weight(grid) <= grams;
}

export const matches = (a, b) => a?.itemId === b.itemId && a.kept === b.kept;

// Operate on a draft. Any unplaced part means the whole transaction rolls back.
export function fit(name, grid, stack, target) {
  const item = FINDS[stack.itemId], cover = occupied(name, grid);
  const excess = weight(grid) + stack.quantity * item.grams - POCKETS[name].grams;
  if (excess > 0) return "Too heavy for the " + POCKETS[name].title.toLowerCase() + " by " + excess + " g.";
  let left = stack.quantity;
  const add = (at) => {
    const into = grid[at], put = Math.min(item.stack - into.quantity, left);
    into.quantity += put;
    left -= put;
  };
  if (target !== undefined) {
    const origin = cover[target];
    if (!Number.isInteger(target) || origin === undefined) return "Choose a stitch inside the cloth.";
    if (origin >= 0) {
      if (!matches(grid[origin], stack)) return "That stitch is taken.";
      add(origin);
      return left ? "That stack is full." : null;
    }
  } else {
    for (let i = 0; i < grid.length && left; i++) if (matches(grid[i], stack)) add(i);
  }
  // Prefer the original orientation, then turn a long piece if auto-packing.
  const [w, h] = dimensions(stack), turns = target === undefined && w !== h ? [stack.turned, !stack.turned] : [stack.turned];
  for (const turned of turns) {
    const part = { ...stack, turned };
    for (let i = target ?? 0; left && i < grid.length; i++) {
      const area = cells(name, i, part);
      if (area && area.every((n) => cover[n] < 0)) {
        const quantity = Math.min(left, item.stack);
        grid[i] = { ...part, quantity };
        for (const n of area) cover[n] = i;
        left -= quantity;
      }
      if (target !== undefined) break;
    }
  }
  return left ? "No space there. Try a free row or turn the piece." : null;
}

export const stackOf = (itemId, quantity = 1) => ({ itemId, quantity, turned: false, kept: false });

export function lift(grid, at, quantity) {
  const stack = grid[at];
  if (!Number.isInteger(at) || !stack || !Number.isInteger(quantity) || quantity < 1 || quantity > stack.quantity) return null;
  const part = { ...stack, quantity };
  if ((stack.quantity -= quantity) === 0) grid[at] = null;
  return part;
}

export function move(grids, { from, at, quantity, to, target, turn }) {
  if (!Object.hasOwn(POCKETS, from) || !Object.hasOwn(POCKETS, to)) return "Choose the sack or the drawer.";
  const part = lift(grids[from], at, quantity);
  if (!part) return "That stack has changed.";
  if (turn) part.turned = !part.turned;
  // A whole stack can trade places with another at its anchor. Dropping on
  // the tail of a long piece is too easy to do accidentally. Never rearrange
  // the rest of the cloth or turn the returning piece without being asked.
  const other = Number.isInteger(target) && grids[to][target];
  if (other && !matches(other, part)) {
    if (grids[from][at]) return "Swap the whole stack or choose an empty stitch.";
    grids[to][target] = null;
    return fit(to, grids[to], part, target) || fit(from, grids[from], other, at);
  }
  return fit(to, grids[to], part, target);
}
