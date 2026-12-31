import test from "node:test";
import assert from "node:assert/strict";
import { count, empty, occupied, stackOf, validGrid } from "../../src/hearth/grid.js";
import { pack } from "../../src/hearth/packing.js";
import { KEY, openJournal, returnSlips } from "../../src/hearth/journal.js";
import { newProfile, transact, validProfile } from "../../src/hearth/ledger.js";

const key = "brass_key", spoon = "silver_spoon", thread = "red_thread", wax = "wax";
const slip = (token, goods) => ({ token, id: "cellar", goods, result: "home", food: 2, clues: ["tide_ring"] });
const draft = (p, action) => transact(p, { ...action, revision: p.revision });

test("stowing respects an arranged drawer, including the long piece, its pin and a split", () => {
  const p = newProfile(), { lining, drawer } = p.stock;
  drawer[5] = { ...stackOf(spoon), turned: true, kept: true };
  drawer[23] = stackOf(thread);
  drawer[32] = stackOf(thread, 3);
  lining[4] = stackOf(wax);
  const stowed = draft(p, { type: "stow" }).profile;
  for (const at of [5, 23, 32]) assert.deepEqual(stowed.stock.drawer[at], drawer[at]);
  assert.equal(stowed.stock.drawer[0].itemId, wax);
  const folded = draft(stowed, { type: "fold" }).profile;
  assert.equal(folded.stock.drawer.filter(s => s?.itemId === thread).length, 1);
  assert.equal(count(folded.stock.drawer, thread), 4);
  assert.equal(count(folded.stock.drawer, spoon, false), 0);
});

test("exact fallback places 35 occupied stitches without selling, shaving or dropping pieces", () => {
  const all = [...Array(3).fill(spoon), ...Array(13).fill(key)].map(id => stackOf(id));
  const drawer = pack("drawer", all);
  assert.ok(validGrid("drawer", drawer));
  assert.equal(count(drawer, spoon), 3);
  assert.equal(count(drawer, key), 13);
  assert.ok(!occupied("drawer", drawer).includes(-1));
  assert.equal(pack("drawer", [stackOf(thread)], drawer), null);
  // Three square shards leave three nominally spare stitches, but one
  // shard has no possible position on three rows.
  assert.equal(pack("lining", Array(3).fill(stackOf("mirror_shard"))), null);
});

test("swaps fit in both directions and reject a clipped, split or overweight return", () => {
  const p = newProfile(), { lining, drawer } = p.stock;
  lining[1] = stackOf(wax, 2);
  drawer[3] = { ...stackOf(spoon), kept: true };
  const move = { type: "move", from: "lining", at: 1, to: "drawer", target: 3, quantity: 2 };
  assert.equal(draft(p, { ...move, quantity: 1 }).ok, false);
  const swapped = draft(p, move).profile;
  assert.deepEqual(swapped.stock.lining[1], drawer[3]);
  assert.deepEqual(swapped.stock.drawer[3], lining[1]);
  lining[4] = lining[1];
  lining[1] = null;
  assert.equal(draft(p, { ...move, at: 4 }).ok, false);
  lining[4] = null;
  lining[1] = stackOf(wax, 2);
  lining[5] = stackOf(spoon);
  lining[10] = stackOf(spoon);
  lining[8] = stackOf(key);
  assert.ok(validProfile(p));
  assert.match(draft(p, move).why, /heavy/);
  assert.equal(count(lining, wax), 2);
  assert.equal(count(drawer, spoon), 1);
});

function storage() {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
}

test("a full drawer banks food and memory once and the tied parcel survives reload and a duplicate slip", () => {
  const db = storage(), tab = storage();
  const p = newProfile();
  p.stock.drawer = pack("drawer", [...Array(3).fill(spoon), ...Array(13).fill(key)].map(id => stackOf(id)));
  p.stock.lining = pack("lining", Array(3).fill(stackOf(spoon)));
  assert.ok(validProfile(p));
  db.setItem(KEY, JSON.stringify(p));
  const receipt = slip("heavy", [key]);
  const first = openJournal({}, () => db);
  const returns = returnSlips(first, () => tab);
  assert.ok(returns.accept(receipt).ok);
  assert.deepEqual(first.profile.parcel, [key]);
  assert.deepEqual(first.profile.home.clues, ["tide_ring"]);
  const second = openJournal({}, () => db);
  assert.ok(returnSlips(second, () => tab).accept(receipt).repeated);
  assert.equal(second.profile.meals, 2);
  assert.equal(second.apply({ type: "unpack" }).ok, false);
  const at = second.profile.stock.lining.findIndex(Boolean);
  assert.ok(second.apply({ type: "sell", from: "lining", at, itemId: spoon, quantity: 1 }).ok);
  assert.ok(second.apply({ type: "unpack" }).ok);
  assert.equal(second.apply({ type: "unpack" }).ok, false);
  assert.equal(second.profile.parcel, undefined);
  assert.equal(count(second.profile.stock.lining, key), 1);
  assert.equal(second.profile.voyages.length, 1);
});

test("a failed write keeps the original guest receipt for this tab, without rebilling or importing a story", () => {
  const db = storage(), tab = storage();
  db.setItem(KEY, JSON.stringify(newProfile()));
  const failed = openJournal({}, () => db);
  const previous = db.setItem;
  db.setItem = () => { throw Error("full"); };
  const receipt = slip("early", [wax, key]);
  assert.equal(returnSlips(failed, () => tab).accept(receipt, true).ok, false);
  assert.deepEqual(failed.profile.stock.lining, empty("lining"));
  db.setItem = previous;
  const loaded = openJournal({}, () => db), backlog = returnSlips(loaded, () => tab);
  assert.deepEqual(backlog.waiting, { receipt, shared: true });
  assert.ok(backlog.accept(receipt, true).ok);
  assert.equal(returnSlips(loaded, () => tab).waiting, undefined);
  assert.ok(backlog.accept(receipt, true).repeated);
  assert.equal(loaded.profile.voyages.length, 1);
  assert.deepEqual(loaded.profile.home.clues, []);
  assert.equal(count(loaded.profile.stock.lining, wax), 1);
  assert.equal(count(loaded.profile.stock.lining, key), 1);
});

test("a simultaneous return rebases the second immutable slip, keeping each stamp once", () => {
  const db = storage();
  const first = openJournal({}, () => db), second = openJournal({}, () => db);
  assert.ok(returnSlips(first).accept(slip("one", [wax])).ok);
  const r = returnSlips(second);
  assert.ok(r.accept(slip("two", [thread])).ok);
  assert.equal(second.profile.meals, 4);
  assert.equal(second.profile.home.storyRevision, 1);
  assert.equal(count(second.profile.stock.lining, thread), 1);
  assert.equal(count(second.profile.stock.lining, wax), 1);
  assert.ok(returnSlips(first).accept(slip("two", [thread])).repeated);
  assert.deepEqual(first.profile, second.profile);
});
