// Only data needed for this room travels over the line. The private ledger,
// unspent coins, device identity and original house record stay in the page.
import { FINDS, KIT_LIMIT, gear, good, route } from "./catalog.js";
import { validHome } from "./ledger.js";

export const VERSION = 1;
export const INVITE = /^[ABCDEFGHJKMNPQRSTVWXYZ23456789]{6}$/;
export const CUT = 6; // one picture per six 120 Hz steps
export const STEP = 1 / 120;
export const MAX_BACKLOG = 128 * 1024;
export const MEMORY_SECONDS = 11;
export const key = (code) => (typeof code === "string" ? code.trim().toUpperCase() : "");

function list(ids, check, n) {
  return Array.isArray(ids) && ids.length <= n && ids.every(check) ? [...new Set(ids)] : [];
}

const count = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9 ? n : 0;
export const kit = (ids) => list(ids, gear, KIT_LIMIT);
export const routes = (ids) => [...new Set(["house", ...list(ids, route, 3)])];

export function readDecor(data) {
  return {
    soldIds: list(data?.soldIds, good, Object.keys(FINDS).length),
    wins: { house: count(data?.wins?.house), cellar: count(data?.wins?.cellar), attic: count(data?.wins?.attic) },
    earlier: { nights: count(data?.earlier?.nights), safe: count(data?.earlier?.safe) },
    meals: count(data?.meals),
  };
}

export function readStory(data) {
  return validHome(data) ?
    { storyRevision: data.storyRevision, clues: [...data.clues], seated: [...data.seated] } :
    { storyRevision: 0, clues: [], seated: [] };
}
