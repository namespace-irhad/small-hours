import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { openJournal, KEY } from "../../src/hearth/journal.js";
import { canWind, available, publicHome } from "../../src/hearth/ledger.js";
import { CORD } from "../../src/hearth/catalog.js";
import { twine } from "../../src/hearth/twine.js";
import { yarn } from "../../src/hearth/home/yarn.js";

function store() {
  const slots = new Map();
  return { setItem: (k, v) => slots.set(k, v), getItem: k => slots.get(k) ?? null, removeItem: k => slots.delete(k) };
}
const ticket = { token: "twelve", id: "house" };
const slip = (token, goods = [], food = 0, result = "home") => ({
  type: "settle", owner: true, receipt: { token, id: "house", result, food, goods, clues: [] },
});

test("one journey spends one thread, never an unused thread or pinned parts", () => {
  const book = openJournal({}, () => null);
  const apply = a => assert.ok(book.apply(a).ok);
  apply(slip("first", ["red_thread", "wax", "wax"], 1));
  const pin = { type: "pin", from: "lining", at: book.profile.stock.lining.findIndex(s => s?.itemId === "wax") };
  apply(pin);
  assert.equal(canWind(book.profile, "parts"), false);
  assert.equal(book.apply({ type: "wind", payment: "parts" }).ok, false);
  apply(pin);
  apply({ type: "stow" });
  apply({ type: "wind", payment: "parts" });
  assert.equal(available(book.profile, "red_thread"), 0);
  assert.equal(available(book.profile, "wax"), 1);
  assert.equal(book.apply({ type: "wind", payment: "meal" }).ok, false);
  apply(slip("failed", [], 0, "caught"));
  assert.equal(book.profile.cord, true);
  assert.equal(book.profile.meals, 1);
  assert.equal(book.apply({ type: "unwind", token: "failed" }).ok, false);
  apply({ type: "unwind", token: ticket.token });
  assert.equal(book.apply({ type: "unwind", token: ticket.token }).ok, false);
  apply(slip(ticket.token, [], 0, "caught"));
  assert.equal(book.profile.cord, undefined);
  assert.equal(available(book.profile, "wax"), 1);
  apply({ type: "wind", payment: "meal" });
  assert.equal(book.profile.meals, 0);
  assert.equal(book.profile.cord, true);
  assert.equal(publicHome(book.profile).meals, 1);
  assert.equal(publicHome(book.profile).cord, undefined);
});

test("a failed write leaves the spool in place and rejoining spends no more coins", () => {
  const storage = store(), journal = () => openJournal({}, () => storage);
  const a = journal();
  assert.ok(a.apply(slip("first", ["brass_key"])).ok);
  assert.ok(a.apply({ type: "sell", from: "lining", at: 0, itemId: "brass_key", quantity: 1 }).ok);
  const balance = a.profile.coins - CORD.price;
  assert.ok(a.apply({ type: "wind", payment: "coins" }).ok);
  const set = storage.setItem;
  storage.setItem = (k, v) => { if (k === KEY) throw Error("full"); set(k, v); };
  assert.equal(a.apply({ type: "unwind", ...ticket }).ok, false);
  assert.equal(a.profile.cord, true);
  storage.setItem = set;
  assert.ok(a.apply({ type: "unwind", ...ticket }).ok);
  const b = journal();
  assert.equal(b.profile.cord, ticket.token);
  assert.equal(b.profile.coins, balance);
  assert.ok(b.apply(slip(ticket.token)).ok);
  assert.equal(a.apply(slip(ticket.token)).ok, false);
  assert.equal(a.profile.cord, undefined);
  assert.equal(journal().profile.coins, balance);
});

const knot = (line, x, y = 0, z = 0, mode = "play") => line.follow({ player: { x, y, z }, mode });

test("knots follow the actual path, reel back and reload only for the original trip in this tab", () => {
  const storage = store();
  const line = twine(ticket, true, () => storage);
  for (let i = 0; i <= 20; ++i) knot(line, i * .04);
  for (let i = 20; i > 11; --i) knot(line, i * .04, 0, .005);
  assert.ok(Math.abs(line.length - .48) < .001);
  for (let i = 1; i <= 6; ++i) knot(line, .48, i * .04);
  line.keep();
  const next = twine(ticket, true, () => storage);
  assert.ok(Math.abs(next.length - .72) < .001);
  assert.equal(twine({ ...ticket, token: "other" }, true, () => storage).length, 0);
  assert.equal(twine({ ...ticket, id: "attic" }, true, () => storage).length, 0);
  assert.equal(twine(ticket, false, () => storage).length, 0);
  next.forget();
  assert.equal(twine(ticket, true, () => storage).length, 0);
});

test("no ribbon bridges a jar, door jump or teleport. The view reuses bounded geometry", () => {
  const scene = new Scene(), view = yarn(scene), line = twine(ticket);
  const mesh = scene.getObjectByName("The way back");
  knot(line, 0); knot(line, .05); knot(line, .06, 0, 0, "jar"); knot(line, .19);
  knot(line, .23); knot(line, 1); knot(line, 1, .1);
  view.show(line, true, .016);
  assert.ok(mesh.visible);
  assert.equal(mesh.geometry.drawRange.count, 3 * 6 * 6);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  for (let i = 1; i < 6000; ++i) knot(line, 1 + i * .035);
  view.show(line, true, .1);
  assert.ok(line.path.length <= 768);
  assert.ok(mesh.geometry.drawRange.count <= mesh.geometry.index.count);
  assert.ok(mesh.geometry.index.array.every(i => i < mesh.geometry.attributes.position.count));
  view.show(line, false, .01);
  assert.equal(mesh.visible, false);
  view.dispose();
  assert.equal(scene.children.length, 0);
});
