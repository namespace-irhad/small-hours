import assert from "node:assert/strict";
import test from "node:test";
import { FINDS, GEAR, ROUTES } from "../../src/hearth/catalog.js";
import { currentStock, page, pick, selection, bar } from "../../src/hearth/table/cloth.js";
import { mark } from "../../src/hearth/table/marks.js";
import { newProfile, publicHome, transact } from "../../src/hearth/ledger.js";
import { occupied, stackOf } from "../../src/hearth/grid.js";
import { stitch } from "../../src/hearth/home/pocket.js";

function room() {
  const profile = newProfile();
  return { profile, home: publicHome(profile), equipped: [], mode: "home", cargo: [] };
}
const content = (m, view) => bar(m, view) + page(m, view, currentStock(m));

test("the raised flap selects every stitch by hand, after food and across turns", () => {
  const grid = Array(15).fill(null);
  grid[0] = { ...stackOf("silver_spoon"), turned: true };
  grid[3] = stackOf("mirror_shard");
  const cover = occupied("lining", grid);
  assert.ok(cover);
  for (let i = 0; i < 15; ++i) {
    const x = (i % 5 - 2) * .0147, y = .065 - .01 * Math.floor(i / 5);
    assert.deepEqual(stitch(x, y, -1, cover), { slot: i, at: cover[i] });
    assert.equal(stitch(x, y, 0, cover), undefined);
  }
  assert.equal(stitch(-.031, .046, -1, cover).at, 0);
  assert.equal(stitch(.031, .055, -1, cover).at, 3);
  assert.equal(stitch(.066, .068, -1, cover), undefined);
  assert.equal(stitch(0, .04, -1, cover), undefined);
});

test("every find has artwork, an inspectable unrotated size, unit mass, price and purpose", () => {
  const m = room(), stock = currentStock(m);
  for (const [itemId, item] of Object.entries(FINDS)) {
    stock.lining[0] = stackOf(itemId, item.stack);
    const sel = pick(stock, "lining", 0);
    assert.ok(selection(stock, sel));
    const view = { station: "drawer", sel, panel: "piles" };
    const markup = content(m, view);
    for (const word of [item.title, item.detail, item.use, item.grams + " g", item.price + " coin", item.size.join(" × ")]) {
      assert.ok(markup.includes(word), word);
    }
    assert.ok(!markup.includes("data-action=\"sell\""));
    assert.ok(!markup.includes("data-action=\"buy\""));
    assert.ok(mark(itemId).length > 240);
    view.station = "hatch";
    assert.ok(content(m, view).includes("Sell " + item.stack + " · " + item.price * item.stack));
    assert.equal(selection(stock, { ...sel, quantity: item.stack + 1 }), undefined);
  }
});

test("only the hatch sells permanent fittings. No gear, sale or drawer actions while out", () => {
  const m = room();
  for (const fitting of Object.keys(GEAR)) {
    const view = { fitting, panel: "gear", station: "bed" };
    assert.doesNotMatch(content(m, view), /data-action="(buy|make)"/);
    view.station = "hatch";
    const html = content(m, view);
    assert.match(html, /data-action="buy" disabled/);
    assert.match(html, /data-action="make" disabled/);
    for (const part of GEAR[fitting].parts) assert.ok(html.includes(FINDS[part].title));
    assert.ok(mark(fitting).length > 240);
  }
  const spool = { fitting: "cord", panel: "gear", station: "winder" };
  assert.doesNotMatch(content(m, spool), /data-action="wind" data-id="coins"/);
  assert.match(content(m, spool), /data-action="wind" data-id="parts"/);
  assert.match(content(m, { ...spool, station: "hatch" }), /data-action="wind" data-id="coins"/);
  m.profile.stock.drawer[0] = stackOf("silver_spoon");
  m.equipped = ["false_bottom"];
  m.cargo = [{ itemId: "wax" }];
  for (const mode of Object.keys(ROUTES)) {
    m.mode = mode;
    const panel = content(m, { panel: "piles", station: "lining", sel: pick(currentStock(m), "lining", 0) });
    assert.ok(panel.includes(ROUTES[mode].title));
    assert.ok(panel.includes("false bottom saves the beeswax"));
    assert.doesNotMatch(panel, /data-action="(buy|make|sell|pin|transfer|stow)"|Silver spoon/);
  }
});

test("the ledger shows personal sales and voyages with display titles only", () => {
  const m = room();
  for (const id of Object.keys(ROUTES)) {
    m.profile = transact(m.profile, { revision: m.profile.revision, type: "settle",
      receipt: { token: id, id, result: "home", goods: ["wax"], food: 2, clues: [] } }).profile;
  }
  m.profile = transact(m.profile, { revision: m.profile.revision, type: "sell", from: "lining", at: 0, itemId: "wax", quantity: 2 }).profile;
  const page = content(m, { panel: "book", station: "chart" });
  for (const entry of Object.values(ROUTES)) assert.ok(page.includes(entry.title));
  assert.doesNotMatch(page, /cellar|attic/i);
  assert.match(content(m, { panel: "book", station: "hatch" }), /Beeswax ×2/);
  const reread = content(m, { panel: "book", station: "hatch", readNumber: 1 });
  assert.match(reread, /data-action="receipt" data-id="1" aria-pressed="true"/);
  assert.match(reread, /\+2 coins/);
  assert.doesNotMatch(reread, /data-action="sell"/);
  const slip = content(m, { panel: "piles", station: "hatch", sel: false, receipt: m.profile.receipts.at(-1) });
  assert.match(slip, /No. 001/);
  assert.match(slip, /Beeswax ×2/);
  assert.match(slip, /\+2 coins/);
  assert.doesNotMatch(slip, /data-action="sell"/);
});
