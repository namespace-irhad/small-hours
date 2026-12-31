import test from "node:test";
import assert from "node:assert/strict";
import { FINDS, GEAR, MEMORY, POCKETS } from "../../src/hearth/catalog.js";
import { count, empty, fit, occupied, stackOf, validGrid, weight } from "../../src/hearth/grid.js";
import { BACKUP, KEY, openJournal } from "../../src/hearth/journal.js";
import { available, copy, departure, newProfile, publicHome, quote, recover, reward, seat, transact, validProfile } from "../../src/hearth/ledger.js";

const receipt = (token, goods, overrides) => ({ token, id: "house", result: "home", food: 0, clues: [], goods, ...overrides });
const settle = (goods, overrides) => ({ type: "settle", receipt: receipt("night", goods, overrides), owner: true });
const key = "brass_key", spoon = "silver_spoon", thread = "red_thread", wax = "wax";
const ok = (profile, action) => {
  const out = transact(profile, { revision: profile.revision, ...action });
  assert.ok(out.ok, out.why);
  assert.ok(validProfile(out.profile));
  return out.profile;
};
const fail = (profile, action) => {
  const initial = copy(profile);
  const out = transact(profile, { revision: profile.revision, ...action });
  assert.equal(out.ok, false, JSON.stringify(action));
  assert.deepEqual(profile, initial);
  return out.why;
};
const sale = (p, id, quantity = 1, from = "lining") => ({
  type: "sell", from, at: p.stock[from].findIndex((s) => s?.itemId === id), itemId: id, quantity, revision: p.revision,
});

test("a recovered piece stays a piece until an explicit sale at the hatch", () => {
  let p = newProfile(), n = ok(p, settle([key, thread, wax]));
  assert.equal(n.coins, 0);
  assert.equal(n.sales, 0);
  assert.equal(available(n, key), 1);
  assert.deepEqual(n.soldIds, []);
  const sold = sale(n, key);
  p = ok(n, sold);
  assert.equal(p.coins, FINDS[key].price);
  assert.equal(available(p, key), 0);
  assert.deepEqual(p.soldIds, [key]);
  assert.equal(p.receipts[0].number, 1);
  fail(p, sold);
  fail(p, settle([key]));
  fail(p, sale(p, thread, 2));
  fail(p, sale(p, thread, -1));
  fail(p, { ...sale(p, wax), itemId: key });
});

test("size, packing, stack limit, turn and quick transfer share one fit test", () => {
  let p = ok(newProfile(), settle([spoon, ...Array(6).fill(wax)]));
  assert.equal(weight(p.stock.lining), 70);
  assert.equal(p.stock.lining.filter((s) => s?.itemId === wax).length, 2);
  const place = { type: "move", from: "lining", at: 0, quantity: 1, to: "drawer", target: 6 };
  fail(p, place);
  p = ok(p, { ...place, turn: true });
  const cover = occupied("drawer", p.stock.drawer);
  assert.deepEqual([6, 13, 20].map((i) => cover[i]), [6, 6, 6]);
  const split = { type: "move", from: "lining", at: 3, quantity: 2, to: "drawer", target: 0 };
  fail(p, { ...split, target: 13 });
  p = ok(p, split);
  assert.equal(p.stock.drawer[0].quantity, 2);
  assert.equal(p.stock.lining[3].quantity, 3);
  p = ok(p, { ...split, quantity: 3, target: undefined });
  assert.equal(p.stock.drawer[0].quantity, 5);
  fail(p, { ...split, quantity: 1, at: 4 });
  assert.equal(count(p.stock.drawer, wax) + count(p.stock.lining, wax), 6);
  p = ok(p, { type: "stow" });
  assert.equal(weight(p.stock.lining), 0);
  assert.equal(weight(p.stock.drawer), 70);
});

test("a pinned material survives sales, stowing and equipment fabrication", () => {
  let p = ok(newProfile(), settle([key, thread, wax, wax]));
  p = ok(p, sale(p, key));
  const lock = { type: "pin", from: "lining", at: sale(p, wax).at };
  p = ok(p, lock);
  assert.equal(available(p, wax), 0);
  fail(p, sale(p, wax));
  const make = { type: "buy", itemId: "felt_wraps", parts: true };
  fail(p, make);
  p = ok(p, { type: "stow" });
  assert.equal(count(p.stock.drawer, wax), 2);
  p = ok(p, { ...lock, from: "drawer", at: sale(p, wax, 1, "drawer").at });
  p = ok(p, make);
  assert.equal(p.coins, 4);
  assert.equal(available(p, wax), 1);
  assert.equal(available(p, thread), 0);
  assert.deepEqual(p.equippedIds, ["felt_wraps"]);
  fail(p, make);
  p = ok(p, { type: "equip", itemId: "felt_wraps" });
  assert.deepEqual(p.equippedIds, []);
  fail(p, { type: "equip", itemId: "spool" });
});

test("meals are opt-in, choices cost coins, two fittings at a time", () => {
  let p = ok(newProfile(), settle([key, spoon, thread, wax], { food: 1 }));
  const buy = { type: "buy", itemId: "felt_wraps", meal: true };
  fail(p, buy);
  assert.equal(quote(p, "felt_wraps", false, true).due, 3);
  p = ok(p, sale(p, key));
  p = ok(p, buy);
  assert.equal(p.coins, 2);
  assert.equal(p.meals, 0);
  assert.equal(available(p, thread), 1);
  // A second expedition pays for the other two fittings.
  p = ok(p, sale(p, spoon));
  p = ok(p, { type: "stow" });
  p = ok(p, { type: "settle", receipt: receipt("other", [key, spoon, "mirror_shard", "copper_wire"]) });
  p = ok(p, { type: "buy", itemId: "false_bottom", parts: true });
  p = ok(p, { type: "buy", itemId: "spool", parts: true });
  assert.deepEqual(p.gear, Object.keys(GEAR));
  assert.equal(p.coins, 2);
  fail(p, { type: "equip", itemId: "spool" });
  p = ok(p, { type: "equip", itemId: "felt_wraps" });
  p = ok(p, { type: "equip", itemId: "spool" });
  assert.deepEqual(p.equippedIds, ["false_bottom", "spool"]);
});

test("invalid grids, excessive weight and overlap never spill into saved stock", () => {
  const p = newProfile();
  let grid = empty("lining");
  for (let i = 0; i < 3; i++) assert.equal(fit("lining", grid, stackOf(spoon)), null);
  assert.match(fit("lining", grid, stackOf(key)), /heavy/);
  assert.ok(validGrid("lining", grid));
  assert.equal(weight(grid), 102);
  grid[1] = stackOf(wax);
  assert.equal(validGrid("lining", grid), false);
  p.stock.lining[0] = stackOf("constructor");
  assert.equal(validProfile(p), false);
  for (const id of ["toString", "__proto__", "tide_ring", "no_such_item", null]) fail(newProfile(), settle([id]));
  for (const name of Object.keys(POCKETS)) assert.equal(validGrid(name, []), false);
});

test("a public chalk stroke outlives a spent meal and a guest win stays out of the keeper's purse", () => {
  let p = ok(newProfile(), settle([key], { food: 2 }));
  delete p.chalk; // The first v2 drawers contained only personal marks.
  assert.ok(validProfile(p));
  const past = publicHome(p);
  p = ok(p, sale(p, key));
  p = ok(p, { type: "buy", itemId: "felt_wraps", meal: true });
  assert.equal(p.meals, 1);
  assert.equal(publicHome(p).meals, past.meals);
  const chalk = { wins: { ...past.wins, cellar: 1 }, served: 5 };
  const owner = ok(p, { type: "home", home: p.home, chalk });
  assert.equal(publicHome(owner).wins.cellar, 1);
  assert.equal(owner.wins.cellar, 0);
  assert.equal(owner.meals, 1);
  assert.equal(publicHome(owner).meals, 5);
  fail(owner, { type: "home", home: p.home, chalk });
  fail(owner, { type: "home", home: p.home, chalk: p.chalk });
  const guest = ok(newProfile(), { ...settle([], { id: "cellar", food: 3 }), owner: false });
  assert.equal(guest.wins.cellar, 1);
  assert.equal(publicHome(guest).wins.cellar, 0);
  assert.equal(guest.meals, 3);
  assert.equal(publicHome(guest).meals, 0);
});

test("departure freezes the owner's story and sales, keeping guest history and gear private", () => {
  let owner = ok(newProfile(), settle([key])), guest = newProfile();
  owner = ok(owner, sale(owner, key));
  guest.gear = guest.equippedIds = ["spool"];
  const ledger = publicHome(owner), frozen = departure(ledger, guest.equippedIds);
  assert.deepEqual(frozen, { storyRevision: 0, clues: [], soldIds: [key], equippedIds: ["spool"] });
  assert.equal("coins" in ledger, false);
  assert.equal("stock" in ledger, false);
  recover(ledger, ["tide_ring", "tide_ring"]);
  assert.equal(ledger.storyRevision, 1);
  assert.equal(seat(ledger), "tide_ring");
  recover(ledger, ["sun_crumb", "tide_ring"]);
  assert.equal(seat(ledger), "sun_crumb");
  assert.equal(ledger.storyRevision, 4);
  assert.deepEqual(frozen.clues, []);
  assert.deepEqual(guest.soldIds, []);
  assert.equal(guest.coins, 0);
});

test("only the carrier's confirmed unique finds count, memories require a successful crossing", () => {
  const p = newProfile(), ticket = { token: "ring-1", id: "cellar", seed: 17, progression: departure(publicHome(p), ["false_bottom"]) };
  const candidate = { id: "cellar:17:thread", itemId: thread, quantity: 1 };
  const outcome = {
    ...ticket, result: "home", clues: Object.values(MEMORY), food: 4,
    extracted: [candidate, candidate, { ...candidate, id: "peer" }, { ...candidate, id: "bad", quantity: 2 }],
  };
  const owns = ({ id }) => id !== "peer";
  const r = reward(ticket, outcome, owns);
  assert.deepEqual(r, receipt(ticket.token, [thread], { id: "cellar", food: 4, clues: ["tide_ring"] }));
  const owner = ok(p, { type: "settle", receipt: r, owner: true });
  assert.deepEqual(owner.home.clues, ["tide_ring"]);
  const guest = ok(p, { type: "settle", receipt: r, owner: false });
  assert.deepEqual(guest.home.clues, []);
  assert.equal(reward(ticket, { ...outcome, seed: 42 }, owns), null);
  for (const result of ["caught", "dawn", "retreat"]) {
    const failed = reward(ticket, { ...outcome, result, protectedId: candidate.id }, owns);
    assert.deepEqual(failed.clues, []);
    assert.deepEqual(failed.goods, result === "caught" ? [thread] : []);
    assert.equal(failed.food, 0);
  }
  const heavy = { ...candidate, itemId: spoon };
  assert.deepEqual(reward(ticket, { ...outcome, result: "caught", extracted: [heavy], protectedId: heavy.id }, owns).goods, []);
});

function memory() {
  const map = new Map();
  return { map, getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}

test("existing v1 house keepsakes stay put through migration, sale, reload and corrupt-primary rollback", () => {
  const db = memory();
  const legacy = { v: 1, nights: 24, safe: 89, precious: ["key"], belt: ["thread"] };
  db.setItem("thief", JSON.stringify(legacy));
  const book = openJournal(legacy, () => db);
  assert.deepEqual(book.profile.earlier, { nights: 24, safe: 89 });
  assert.equal(book.profile.coins, 0);
  assert.equal(available(book.profile, key), 0);
  assert.ok(book.apply(settle([key])).ok);
  const old = db.getItem(KEY);
  assert.ok(book.apply(sale(book.profile, key)).ok);
  assert.equal(db.getItem(BACKUP), old);
  const reopened = openJournal(legacy, () => db);
  assert.deepEqual(reopened.profile, book.profile);
  assert.equal(db.getItem("thief"), JSON.stringify(legacy));
  db.setItem(KEY, "{torn");
  const recovered = openJournal(legacy, () => db);
  assert.match(recovered.note, /Recovered/);
  assert.equal(recovered.profile.coins, 0);
  assert.equal(available(recovered.profile, key), 1);
  assert.ok(recovered.apply(sale(recovered.profile, key)).ok);
  assert.deepEqual(recovered.profile, book.profile);
});

test("write failure and stale tabs cannot sell the same stack again", () => {
  const db = memory(), book = openJournal({}, () => db);
  assert.ok(book.apply(settle([key])).ok);
  const previous = db.getItem(KEY), old = db.setItem;
  db.setItem = (k, data) => { if (k === KEY) throw Error("full"); old(k, data); };
  const sell = sale(book.profile, key);
  assert.equal(book.apply(sell).ok, false);
  assert.equal(db.getItem(KEY), previous);
  assert.equal(book.profile.coins, 0);
  db.setItem = old;
  const stale = openJournal({}, () => db);
  assert.ok(book.apply(sell).ok);
  assert.equal(stale.apply(sell).ok, false);
  assert.equal(stale.apply(sell).ok, false);
  assert.equal(stale.profile.coins, FINDS[key].price);
});

test("storage denied or unknown versions still play, never overwrite", () => {
  const db = memory(), future = '{"v":90}';
  db.setItem(KEY, future);
  for (const connect of [() => db, () => { throw Error("denied"); }]) {
    const book = openJournal({}, connect);
    assert.equal(book.durable, false);
    assert.ok(book.apply(settle([key])).ok);
    assert.equal(available(book.profile, key), 1);
  }
  assert.equal(db.getItem(KEY), future);
});

test("a bagful of transfers, turns and stale targets conserves every individual piece", () => {
  let state = 17;
  const pick = (n) => (state = (1664525 * state + 1013904223) >>> 0) % n;
  let p = ok(newProfile(), settle([spoon, key, thread, thread, wax, wax, "mirror_shard", "copper_wire"]));
  const total = (profile, id) => count(profile.stock.drawer, id) + count(profile.stock.lining, id);
  const quantities = Object.fromEntries(Object.keys(FINDS).map((id) => [id, total(p, id)]));
  let success = 0, refused = 0;
  for (let i = 0; i < 1200; i++) {
    const from = pick(5) < 2 ? "drawer" : "lining", to = pick(7) < 3 ? "drawer" : "lining";
    const places = p.stock[from].map((s, at) => s ? at : -1).filter((i) => i >= 0);
    if (!places.length) continue;
    const at = places[pick(places.length)];
    const r = transact(p, {
      type: "move", revision: p.revision, from, at, to, turn: !!pick(2),
      target: pick(3) === 0 ? undefined : pick(p.stock[to].length),
      quantity: 1 + pick(p.stock[from][at].quantity),
    });
    if (r.ok) { p = r.profile; success++; } else refused++;
    assert.ok(validProfile(p));
    for (const id of Object.keys(FINDS)) assert.equal(total(p, id), quantities[id]);
  }
  assert.ok(success > 500 && refused > 100);
});
