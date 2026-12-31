// A transaction always works on a fresh draft. Neither the UI nor a room can
// credit coins directly. Only a sale of a real, unpinned stack does that.
import { CORD, FINDS, GEAR, KIT_LIMIT, MEMORY, POCKETS, ROUTES, clue, gear, good, route, small } from "./catalog.js";
import { count, empty, fit, lift, move, stackOf, validGrid } from "./grid.js";
import { pack } from "./packing.js";
import { validTrace } from "./tracing.js";

const MAX = 1e9, ARCHIVE = 12, STAMP_BOOK = 40;
const units = (n, max = MAX) => Number.isInteger(n) && n >= 0 && n <= max;
const names = (ids, valid, limit) => Array.isArray(ids) && ids.length <= limit && ids.every(valid) && new Set(ids).size === ids.length;
const token = (s) => typeof s === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(s);
const results = ["home", "caught", "dawn", "retreat"];
const historical = (r, key) => units(r?.[key]) ? r[key] : 0;
export const copy = (data) => structuredClone(data);

// Public notches count parties. The personal log counts the nights this
// thief got home. Early drawers stored only the second figure, so use that
// as their starting tally and write the new page on the next transaction.
const counts = (s) => Object.keys(ROUTES).every((id) => units(s?.[id]));
const validChalk = (s) => counts(s?.wins) && units(s.served);
export function board(p) {
  return p.chalk ?? { wins: p.wins, served: Math.max(p.meals, p.voyages.reduce((n, e) => n + e.food, 0)) };
}

export function addedMark(p, home) {
  const old = board(p);
  return home.meals > old.served || Object.keys(ROUTES).some((id) => home.wins[id] > old.wins[id]);
}

export function newProfile(record) {
  // The existing routes and keepsakes are still read by the old game. Bring
  // across only evidence for the drawing, never sell or duplicate an heirloom.
  return {
    v: 2, revision: 0, coins: 0, meals: 0, sales: 0, soldIds: [], gear: [], equippedIds: [],
    stock: { drawer: empty("drawer"), lining: empty("lining") },
    receipts: [], settled: [], voyages: [], wins: { house: 0, cellar: 0, attic: 0 },
    chalk: { wins: { house: 0, cellar: 0, attic: 0 }, served: 0 },
    earlier: { nights: historical(record, "nights"), safe: historical(record, "safe") },
    home: { storyRevision: 0, clues: [], seated: [] },
  };
}

export function validHome(home) {
  return !!home && units(home.storyRevision) && names(home.clues, clue, 2) &&
    names(home.seated, (id) => home.clues.includes(id), 2);
}

export function validProfile(p) {
  return p?.v === 2 && [p.revision, p.coins, p.meals, p.sales, p.earlier?.nights, p.earlier?.safe].every((n) => units(n)) &&
    validHome(p.home) && counts(p.wins) && (p.chalk === undefined || validChalk(p.chalk)) &&
    (p.cord === undefined || p.cord === true || token(p.cord)) &&
    names(p.gear, gear, Object.keys(GEAR).length) && names(p.equippedIds, (id) => p.gear.includes(id), KIT_LIMIT) &&
    names(p.soldIds, good, Object.keys(FINDS).length) && names(p.settled, token, STAMP_BOOK) &&
    (p.parcel === undefined || Array.isArray(p.parcel) && p.parcel.length <= 64 && p.parcel.every(good)) &&
    Array.isArray(p.receipts) && p.receipts.length <= ARCHIVE && p.receipts.every((r) =>
      good(r?.itemId) && units(r.number, p.sales) && !!r.quantity && units(r.quantity, FINDS[r.itemId].stack) &&
      r.paid === r.quantity * FINDS[r.itemId].price) &&
    Array.isArray(p.voyages) && p.voyages.length <= ARCHIVE && p.voyages.every((r) =>
      route(r?.id) && results.includes(r.result) && units(r.food, 512) && Array.isArray(r.goods) && r.goods.length <= 64 &&
      r.goods.every(good) && names(r.clues, clue, 1) && validTrace(r)) &&
    Object.keys(POCKETS).every((name) => validGrid(name, p.stock?.[name]));
}

export function available(p, itemId) {
  return count(p.stock.drawer, itemId, false) + count(p.stock.lining, itemId, false);
}

// The hatch accepts either coins or parts plus the fitting fee. A hot meal
// can be offered once per purchase. It never consumes food automatically.
export function quote(p, id, parts, meal) {
  const item = GEAR[id];
  const price = parts ? item.fitting : item.price;
  const due = Math.max(1, price - (meal ? 2 : 0));
  const missing = parts ? item.parts.filter((part) => !available(p, part)) : [];
  const why = p.gear.includes(id) ? "Already in the drawer." :
    missing.length ? "Still needed \u00b7 " + missing.map((part) => FINDS[part].title).join(", ") :
    meal && price === due ? "Save the meal. The fitting costs one coin." :
    meal && !p.meals ? "Bring food home for a meal." :
    due > p.coins ? "Short by " + (due - p.coins) + (due - p.coins === 1 ? " coin." : " coins.") : "";
  return { due, missing, why };
}

function useParts(p, parts) {
  for (const id of parts) {
    for (const grid of [p.stock.lining, p.stock.drawer]) {
      const at = grid.findIndex((s) => s?.itemId === id && !s.kept);
      if (at >= 0) { lift(grid, at, 1); break; }
    }
  }
}

function buy(p, { itemId, parts, meal }) {
  if (!gear(itemId)) return "That fitting is unavailable.";
  const { due, why } = quote(p, itemId, parts, meal);
  if (why) return why;
  if (parts) useParts(p, GEAR[itemId].parts);
  p.coins -= due;
  if (meal) p.meals--;
  p.gear.push(itemId);
  if (p.equippedIds.length < KIT_LIMIT) p.equippedIds.push(itemId);
}

export function canWind(p, payment) {
  if (p.cord === true) return false;
  if (payment === "meal") return p.meals > 0;
  if (payment === "coins") return p.coins >= CORD.price;
  return payment === "parts" && CORD.parts.every(id => available(p, id));
}

function wind(p, payment) {
  if (!canWind(p, payment)) return "Check the price and the thread on the desk.";
  if (payment === "meal") p.meals--;
  else if (payment === "coins") p.coins -= CORD.price;
  else useParts(p, CORD.parts);
  p.cord = true;
}

function stow(p) {
  const drawer = pack("drawer", p.stock.lining.filter(Boolean), p.stock.drawer);
  if (!drawer) return "Drawer full. Take a sale or spare parts to the brass hatch.";
  p.stock = { drawer, lining: empty("lining") };
}

// Claims are per-run item ids, not catalog ids. They must still belong to the
// carrier when a receipt is issued. A memory can never be a false-bottom find.
export function reward(ticket, outcome, owns) {
  if (!token(ticket?.token) || !route(ticket.id) || ticket.id !== outcome?.id ||
    ticket.seed !== outcome.seed || !results.includes(outcome.result)) return null;
  const home = outcome.result === "home", single = outcome.result === "caught" &&
    ticket.progression.equippedIds.includes("false_bottom");
  const seen = new Set(), goods = [];
  if (home || single) for (const x of outcome.extracted ?? []) {
    if (typeof x?.id !== "string" || seen.has(x.id) || !good(x.itemId) || x.quantity !== 1 || !owns(x)) continue;
    if (!home && (x.id !== outcome.protectedId || !small(x.itemId))) continue;
    seen.add(x.id);
    goods.push(x.itemId);
    if (single || goods.length === 64) break;
  }
  const key = MEMORY[ticket.id];
  return {
    token: ticket.token, id: ticket.id, result: outcome.result,
    food: home && units(outcome.food, 512) ? outcome.food : 0,
    goods, clues: home && key && outcome.clues?.includes(key) ? [key] : [],
  };
}

export function recover(home, clues) {
  for (const key of clues) if (clue(key) && !home.clues.includes(key)) {
    home.clues.push(key);
    home.storyRevision++;
  }
}

export function seat(home) {
  const next = home.clues.find((key) => !home.seated.includes(key));
  if (next) home.seated.push(next), home.storyRevision++;
  return next;
}

export function validSlip(s) {
  return token(s?.token) && route(s.id) && results.includes(s.result) && units(s.food, 512) &&
    Array.isArray(s.goods) && s.goods.length <= 64 && s.goods.every(good) &&
    names(s.clues, c => c === MEMORY[s.id], 1) && validTrace(s) &&
    (s.result === "home" || !s.food && !s.clues.length &&
      (!s.goods.length || s.result === "caught" && s.goods.length === 1 && small(s.goods[0])));
}

// A trip usually has the exact lining it left with. After a second window
// or a reconnect another transaction may have used that space. Bank the
// trip once. Only the unplaced items go into the tied parcel, with no option
// to add to it by hand, sell it unopened or carry it on a new expedition.
function unpack(p, goods) {
  const sorted = [...goods].sort((a, b) => FINDS[b].size[0] - FINDS[a].size[0]);
  const lining = pack("lining", sorted.map(id => stackOf(id)), p.stock.lining);
  const waiting = [];
  if (lining) p.stock.lining = lining;
  else for (const id of sorted) {
    if (fit("lining", p.stock.lining, stackOf(id)) && fit("drawer", p.stock.drawer, stackOf(id))) waiting.push(id);
  }
  if (waiting.length) p.parcel = waiting;
  else delete p.parcel;
}

function settle(p, receipt, owner) {
  if (!validSlip(receipt)) return "This slip is damaged.";
  const { token: stamp, ...entry } = receipt;
  if (p.settled.includes(stamp)) return "That trip is already counted.";
  if (p.cord === stamp) delete p.cord;
  unpack(p, [...(p.parcel ?? []), ...entry.goods]);
  if (entry.result === "home") {
    p.wins[entry.id]++;
    p.meals += entry.food;
    if (owner) {
      recover(p.home, entry.clues);
      p.chalk.wins[entry.id]++;
      p.chalk.served += entry.food;
    }
  }
  p.settled.push(stamp);
  p.settled = p.settled.slice(-STAMP_BOOK);
  p.voyages.push(entry);
  p.voyages = p.voyages.slice(-ARCHIVE);
}

function change(p, action) {
  const from = action.from, at = action.at;
  const grid = Object.hasOwn(POCKETS, from) && p.stock[from];
  const s = Number.isInteger(at) && grid && grid[at];
  switch (action.type) {
    case "move": return move(p.stock, action);
    case "unpack": {
      const count = p.parcel?.length;
      if (!count) return "The parcel is empty.";
      unpack(p, p.parcel);
      if (p.parcel?.length === count) return "Parcel still tied. Clear a few stitches first.";
      return;
    }
    case "stow": return stow(p);
    case "fold": {
      const pieces = p.stock.drawer.filter(Boolean);
      pieces.sort((a, b) => {
        const [w, h] = FINDS[a.itemId].size, [x, y] = FINDS[b.itemId].size;
        return x * y - w * h || Number(b.kept) - Number(a.kept);
      });
      const drawer = pack("drawer", pieces);
      if (!drawer) return "These pieces need more space.";
      p.stock.drawer = drawer;
      return;
    }
    case "pin":
      if (!s) return "That stitch is empty.";
      s.kept = !s.kept;
      return;
    case "sell": {
      if (!s || s.itemId !== action.itemId) return "That stack has changed.";
      if (s.kept) return "Unpin this piece before selling it.";
      const sale = lift(grid, at, action.quantity);
      if (!sale) return "Check the quantity.";
      const { itemId, quantity } = sale, paid = FINDS[itemId].price * quantity;
      p.coins += paid;
      if (!p.soldIds.includes(itemId)) p.soldIds.push(itemId);
      p.receipts.push({ number: ++p.sales, itemId, quantity, paid });
      p.receipts = p.receipts.slice(-ARCHIVE);
      return;
    }
    case "buy": return buy(p, action);
    case "wind": return wind(p, action.payment);
    case "unwind": {
      if (p.cord !== true || !token(action.token) || p.settled.includes(action.token)) return "Wind a return thread at the hatch.";
      // The first deliberate use commits the thread to this trip. A lost
      // socket can still recover it. An unused thread is safe at home.
      p.cord = action.token;
      return;
    }
    case "equip": {
      const id = action.itemId;
      if (!p.gear.includes(id)) return "Take that fitting to the hatch first.";
      if (p.equippedIds.includes(id)) p.equippedIds = p.equippedIds.filter((n) => n !== id);
      else if (p.equippedIds.length >= KIT_LIMIT) return "Only two loops. Put one fitting away.";
      else p.equippedIds.push(id);
      return;
    }
    case "settle": return settle(p, action.receipt, !!action.owner);
    case "seat":
      if (!seat(p.home)) return "The setting is empty.";
      return;
    case "home": {
      if (!validHome(action.home) || action.home.storyRevision < p.home.storyRevision ||
        p.home.clues.some((c) => !action.home.clues.includes(c)) ||
        p.home.seated.some((c) => !action.home.seated.includes(c))) return "The drawing has not changed.";
      const changed = action.home.storyRevision > p.home.storyRevision;
      if (changed) p.home = copy(action.home);
      if (action.chalk) {
        const { wins, served } = action.chalk;
        if (!validChalk(action.chalk) || served < p.chalk.served ||
          Object.keys(ROUTES).some((id) => wins[id] < p.chalk.wins[id])) return "Check the notches again.";
        if (!changed && !addedMark(p, { wins, meals: served })) return "The tally has not changed.";
        p.chalk = copy(action.chalk);
      } else if (!changed) return "The drawing has not changed.";
      return;
    }
    default: return "Unknown action.";
  }
}

export function transact(profile, action) {
  if (action?.revision !== profile.revision) return { ok: false, why: "Check the latest stock before trying again." };
  const next = copy(profile);
  next.chalk ??= copy(board(profile));
  const why = change(next, action);
  if (why) return { ok: false, why };
  next.revision++;
  return validProfile(next) ? { ok: true, profile: next } : { ok: false, why: "The drawer could not be balanced." };
}

// No visitor's balance, private history, equipment or personal inventory on the wire.
export function publicHome(profile) {
  const { wins, served } = board(profile);
  return copy({ ...profile.home, soldIds: profile.soldIds, wins, earlier: profile.earlier, meals: served });
}
export function departure(home, equippedIds) {
  return copy({ storyRevision: home.storyRevision, clues: home.clues, soldIds: home.soldIds, equippedIds });
}
