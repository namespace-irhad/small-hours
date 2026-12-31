// Metres and seconds, as in the original house. The same 120 Hz step also
// timestamps prints and shared events. Never use the render clock for a decision.
export { THIEF } from "../plan/kitchen.js";
export const RATE = 120, STEP = 1 / RATE, DAWN = 600 * RATE;
export const span = Object.freeze({ sluice: 8.5, iris: 17, wick: 15 });
export const remaining = (g, name) => clamp((g.until(name) - g.tick) / (RATE * span[name]));
export const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(n, b));
export const mix = (a, b, t) => a + (b - a) * t;
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const pt = (x, y, z) => ({ x, y, z });
export const here = ({ x, y, z }) => pt(x, y, z);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angle = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;

// Give scenery, placement and audio separate streams so adding a detail to a
// render never changes the heist. A zero seed is a first-class seed.
export function random(seed) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let x = Math.imul(n ^ (n >>> 15), n | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
