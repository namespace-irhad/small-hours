// Optional contract check. Supply a disposable snapshot of the sibling
// branch. Nothing from Hearth is needed to build or play these levels.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createAdventure } from "../../src/adventures/index.js";
import { traveller } from "./route.js";

if (!process.argv[2]) throw Error("Pass the path to the Hearth snapshot");
const ledger = await import(pathToFileURL(resolve(process.argv[2], "src/hearth/ledger.js")));
const { departure, newProfile, publicHome, recover, reward, transact, validProfile } = ledger;
function apply(profile, action) {
  const r = transact(profile, { revision: profile.revision, ...action });
  assert.ok(r.ok, r.why);
  assert.ok(validProfile(r.profile));
  return r.profile;
}
function play(home, profile, token, actorId, world) {
  const progression = departure(home, profile.equippedIds);
  const ticket = { token, id: "cellar", seed: 137, progression };
  const claims = new Set();
  function onEvent(e) {
    if (e.type === "loot") claims.add(e.id);
    if (e.type === "release") claims.delete(e.id);
  }
  const run = createAdventure({ ...ticket, actorId, world, onEvent });
  const settle = () => reward(ticket, run.outcome, (x) => claims.has(x.id));
  return { run, t: traveller(run), settle };
}
const host = newProfile(), guest = newProfile(), originalGuest = structuredClone(guest);
const first = play(publicHome(host), host, "key", "host");
{
  const { go, press } = first.t;
  go(0, 0.72); go(0.475, 0.48); go(0.477, -0.228); press("brass_key");
  go(0.48, 0.225); go(1.142, 0.058); go(1.09, 1.64); go(0.65, 1.86); go(0, 2.5); press("arch");
}
const kept = apply(host, { type: "settle", owner: true, receipt: first.settle() });
assert.equal(kept.coins, 0);
assert.equal(ledger.available(kept, "brass_key"), 1);
const sold = apply(kept, { type: "sell", from: "lining", itemId: "brass_key", quantity: 1,
  at: kept.stock.lining.findIndex((s) => s?.itemId === "brass_key") });
assert.deepEqual(sold.soldIds, ["brass_key"]);
assert.ok(sold.coins > 0);
for (const [customer, seen] of [[kept, false], [sold, true]]) {
  const publicRoom = publicHome(customer);
  const a = play(publicRoom, customer, "cross", "host"), b = play(publicRoom, guest, "cross", "guest");
  b.t.go(0, -1.51); b.t.press("tide_ring");
  assert.equal(b.run.state.clues.length, 0);
  assert.equal(b.run.game.progression.soldIds.includes("brass_key"), seen);
  const reconnect = play(publicRoom, customer, "cross", "host", b.run.snapshot());
  assert.equal(reconnect.run.game.progression.soldIds.includes("brass_key"), seen);
  assert.equal(reconnect.run.game.changed, true);
  assert.equal(reconnect.run.game.progression.storyRevision, publicRoom.storyRevision);
  b.t.go(0.24, -1.55); b.t.press("sluice"); b.t.go(0, -1.5);
  b.t.go(0, 2.505, { run: true }); b.t.press("arch");
  const parcel = b.settle();
  assert.deepEqual(parcel.clues, ["tide_ring"]);
  const guestAfter = apply(guest, { type: "settle", owner: false, receipt: parcel });
  assert.deepEqual(guestAfter.home, guest.home);
  assert.equal(guestAfter.coins, 0);
  assert.deepEqual(guestAfter.soldIds, []);
  const home = structuredClone(customer.home);
  recover(home, parcel.clues);
  recover(home, parcel.clues);
  assert.equal(home.storyRevision, 1);
  assert.deepEqual(home.clues, ["tide_ring"]);
  a.t.go(0, 1.18); a.t.wait(13);
  assert.equal(a.settle().result, "caught");
  recover(home, a.settle().clues);
  const returned = apply(customer, { type: "home", home });
  const again = play(publicHome(returned), guestAfter, "another", "guest");
  assert.deepEqual(again.run.game.progression.clues, ["tide_ring"]);
  assert.ok(!again.run.game.items.some((it) => it.memory));
  assert.equal(again.run.game.progression.soldIds.includes("brass_key"), seen);
}
assert.deepEqual(guest, originalGuest);
console.log("Hearth ledger received the real key and memory outcomes. Sold and kept controls passed.");
