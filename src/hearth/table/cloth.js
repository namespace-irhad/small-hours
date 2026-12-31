import { CORD, GEAR, FINDS, KIT_LIMIT, POCKETS, ROUTES, small } from "../catalog.js";
import { dimensions, empty, occupied, weight } from "../grid.js";
import { available, canWind, quote } from "../ledger.js";
import { clatter, contact, lastWax, packFinds } from "../house-run.js";
import { mark } from "./marks.js";
import { sheet } from "./unfold.js";

const coins = (n) => n + (n === 1 ? " coin" : " coins");
const pieces = (n) => n + (n === 1 ? " find" : " finds");
const outcome = { home: "Home", caught: "Caught", dawn: "Daylight", retreat: "Withdrew" };
const tally = (grid) => grid.reduce((n, s) => n + (s?.quantity ?? 0), 0);
const data = (id) => FINDS[id] ?? GEAR[id];
const number = (n) => String(n).padStart(3, "0");
const icon = (itemId) => '<span class="mark">' + mark(itemId) + "</span>";
const btn = (action, label, disabled = false, style = "") =>
  `<button type="button" data-action="${action}" ${disabled ? "disabled" : ""} class="${style}">${label}</button>`;

export function currentStock(model) {
  if (model.mode === "home") return model.profile.stock;
  return { lining: packFinds(model.cargo) || empty("lining") };
}

export function selection(stock, sel) {
  if (!sel) return;
  const part = stock[sel.from]?.[sel.at];
  if (part?.itemId === sel.itemId && sel.quantity > 0 && sel.quantity <= part.quantity) return part;
}

export function pick(stock, from, at) {
  const part = stock[from]?.[at];
  if (part) return { from, at, quantity: part.quantity, itemId: part.itemId, turn: false };
}

function cloth(from, grid, sel) {
  const { title, width, height, grams } = POCKETS[from];
  const mass = weight(grid), focus = sel?.from === from ? sel.at : 0;
  const cover = occupied(from, grid);
  const stacks = grid.map((s, at) => {
    if (!s && cover[at] >= 0) return "";
    const selected = at === sel?.at && sel.from === from, [w, h] = s ? dimensions(s) : [1, 1];
    const x = at % width + 1, y = Math.floor(at / width) + 1;
    const long = w !== h;
    const label = s ? FINDS[s.itemId].title + " ×" + s.quantity + (s.kept ? ", pinned" : "") + (s.padded ? ", waxed" : "") : "Empty stitch";
    return `<button type="button" data-slot="${at}" data-from="${from}" tabindex="${at === focus ? 0 : -1}"
      aria-label="${label}, ${title}, column ${x}, row ${y}" aria-pressed="${selected}"
      class="cell${s ? " stack" : ""}${s?.kept ? " kept" : ""}${s?.padded ? " padded" : ""}"
      style="grid-area:${y}/${x}/span ${h}/span ${w};--length:${Math.max(w, h)}">
      ${s ? `<span class="item${h > w && long ? " tall" : ""}">${mark(s.itemId)}</span>` : ""}
      ${s?.quantity > 1 ? '<b>×' + s.quantity + "</b>" : ""}</button>`;
  });
  return `<section class="pocket"><h3>${title}<small class="scale${mass > .8 * grams ? " heavy" : ""}"
      style="--mass:${100 * mass / grams}%">${mass} / ${grams} g</small></h3>
    <div class="seam"><div class="grid ${from}" data-grid="${from}" style="--cols:${width};--rows:${height}" role="group"
    aria-label="${title}">${stacks.join("")}</div></div></section>`;
}

const patternFor = (id) => Object.keys(GEAR).find((key) => GEAR[key].parts.includes(id));

function slip(receipt, profile) {
  const { itemId, quantity, paid } = receipt, id = patternFor(itemId);
  return `<aside class="paper slip"><i class="topseal"></i><small>Brass hatch &nbsp; · &nbsp; No. ${number(receipt.number)}</small>
    <hr>${icon(itemId)}<h2>${FINDS[itemId].title} ×${quantity}</h2>
    <p>+${coins(paid)}</p><strong>Paid</strong>
    <p>In hand &nbsp; · &nbsp; ${coins(profile.coins)}</p><hr>
    <button data-action="inspect-gear" data-id="${id}">${GEAR[id].title} &nbsp; ›</button>
    </aside>`;
}

function loose(model, stack) {
  if (model.mode !== "house") {
    return "<p>Tap Tab to open the sack. Point at a piece and click to lift it out.</p>";
  }
  const { itemId } = stack;
  const piece = model.cargo.find((f) => stack.claim ? f.id === stack.claim : f.itemId === itemId) ?? stack;
  const tuck = small(itemId) && model.equipped.includes("false_bottom");
  const safe = tuck && model.cargo.find((f) => small(f.itemId))?.itemId === itemId;
  const wax = lastWax(model.cargo);
  const saved = wax && model.equipped.includes("false_bottom") && model.cargo.find(f => small(f.itemId)) === wax;
  const warning = piece.padded ? "Waxed tonight. No rattle when running." :
    clatter(piece) ? "It rattles when you run. Spend one beeswax to quiet it." :
    contact(piece) > .05 ? "It will ring against the floor." : "It will land softly.";
  const pad = clatter(piece) ? btn("pad", saved ? "Use tucked wax" : "Spend 1 wax", !wax || model.haveSack === false) : "";
  return `<p>${warning}${pad ? "" : " Anyone can pick it up with E."}</p>
    <div class="operations">${btn("lay", "Lay one down", model.haveSack === false)}
    ${tuck ? btn("tuck", safe ? "Tucked" : "Tuck one in", safe || model.haveSack === false) : pad}</div>`;
}

function details(model, view, stock) {
  const { sel, station } = view, stack = selection(stock, sel);
  const out = model.mode !== "home", sale = station === "hatch";
  if (!stack) {
    if (sale && sel === false && view.receipt) return slip(view.receipt, model.profile);
    const empty = !Object.values(stock).some((grid) => grid.some(Boolean));
    const help = out ? "Carry marked finds back with the sack. Throwing food will leave the lining intact." :
      empty ? "Look for a piece of red thread on the kitchen floor. Take the find and come home through the wall." :
      "Pick a find to inspect it. Choose a free stitch to move it. Select part of a stack to split it.";
    return `<aside class="paper empty"><i class="topseal"></i>
      ${icon(sale ? "coins" : "red_thread")}<h2>${empty ? "Empty lining" : "Select a find"}</h2>
      <p>${help}</p><hr><p>${out ? "Unprotected finds are lost if caught." : sale ?
        "The brass hatch pays for unpinned goods. Keep parts for cheaper fittings." :
        "Pin a keepsake to save it from a sale or fitting and add a note to the paper ferry."}</p></aside>`;
  }
  const item = FINDS[stack.itemId], qty = sel.quantity, worth = qty * item.price;
  const [w, h] = dimensions({ ...stack, turned: stack.turned !== sel.turn });
  const multiple = stack.quantity > 1;
  const buttons = out ? loose(model, stack) :
    `<div class="operations">${btn("transfer", sel.from === "lining" ? "To drawer" : "To lining")}
      ${btn("pin", stack.kept ? "Unpin" : "Pin")}
      ${w !== h ? btn("turn", sel.turn ? "Straighten" : "Turn") : ""}</div>`;
  const bill = sale ? btn("sell", stack.kept ? "Pinned for keeping" : "Sell " + qty + " · " + coins(worth), stack.kept, "trade") : "";
  const pattern = patternFor(stack.itemId);
  const use = out ? `<p class="ink">${model.mode === "house" && stack.itemId === "wax" ?
    "Choose a key or spoon to spend this wax on its edges." : item.use}</p>` :
    `<button class="ink pattern-link" data-action="inspect-gear" data-id="${pattern}"
      title="See ${GEAR[pattern].title}">${item.use} &nbsp;›</button>`;
  return `<aside class="paper"><i class="topseal"></i>
    <h2>${item.title}</h2>
    <div class="spec">${w} × ${h} &nbsp;·&nbsp; ${item.grams} g &nbsp;·&nbsp; ${coins(item.price)}${item.stack > 1 ? " each" : ""}</div>
    <p>${item.detail}</p>${use}
    <div class="quantity">${multiple && !out ? btn("less", "−", qty <= 1) : ""}
      <span>${multiple && !out ? qty + " of " + stack.quantity : "Stack " + stack.quantity + " / " + item.stack}</span>
      ${multiple && !out ? btn("more", "+", qty >= stack.quantity) : ""}</div>${buttons}${bill}</aside>`;
}

function atRisk(model, stock) {
  const protectedOne = model.equipped.includes("false_bottom") && model.cargo.find((f) => small(f.itemId));
  const returnWay = model.haveSack === false ? "Go back for your sack." :
    model.mode === "house" ? "Hold E by the wick to come home." : "Carry the sack back to the way in.";
  const value = model.cargo.reduce((n, it) => n + FINDS[it.itemId].price, 0);
  return `<div class="risk">
    <h3>${ROUTES[model.mode].title}</h3>
    <p>${pieces(tally(stock.lining))} · ${coins(value)}<br>${returnWay}</p>
    <p>${protectedOne ? "If caught, the false bottom saves the " + FINDS[protectedOne.itemId].title.toLowerCase() + "." :
      "Being caught costs tonight’s loose finds."}</p>
    <p>The clock keeps running. Stored goods and fittings are safe.</p>
    ${btn("retreat", "Leave empty-handed…")}</div>`;
}

function loops(p) {
  return `<div class="loops"><h3>Fittings<small>${p.equippedIds.length} / ${KIT_LIMIT} worn</small></h3>
    ${Array.from({ length: KIT_LIMIT }, (_, i) => {
      const id = p.equippedIds[i];
      return `<button data-action="inspect-gear" data-id="${id ?? ""}">${id ? icon(id) + GEAR[id].title :
        '<i class="empty-loop"></i>Free loop'}</button>`;
    }).join("")}</div>`;
}

function piles(model, view, stock) {
  const out = model.mode !== "home";
  const waiting = model.profile.parcel?.length;
  const tidy = out ? "" : model.waiting ? btn("retry", "Retry return") :
    waiting ? btn("unpack", "Open parcel · " + waiting) : btn("fold", "Pack tight", !stock.drawer.some(Boolean));
  return `<div class="tray">
    <div>${cloth("lining", stock.lining, view.sel)}${out ? "" : loops(model.profile)}</div>
    ${out ? atRisk(model, stock) : `<div>${cloth("drawer", stock.drawer, view.sel)}
      <div class="quick">${btn("stow", "Stow all", !stock.lining.some(Boolean))}
      ${tidy}
      <small>${pieces(tally(stock.drawer))}</small></div></div>`}
    ${details(model, view, stock)}</div>`;
}

function returnCord(p, station, rack, parts) {
  const ready = p.cord === true;
  const shop = station === "hatch";
  function choice(key, label) {
    return `<button class="trade" data-action="wind" data-id="${key}" ${canWind(p, key) ? "" : "disabled"}>${label}</button>`;
  }
  const price = ready ? "<h3>Wound</h3><p>The first time you use it, the thread lasts until that trip ends.</p>" :
    !shop && station !== "winder" ? "<p>Find the red spool on the route table or ask at the hatch.</p>" :
      `<h3>Wind one</h3>${choice("meal", "1 meal")}${shop ? choice("coins", coins(CORD.price)) : ""}
       ${choice("parts", "Thread + wax")}<small>${shop ? "Choose one payment" : "Or pay " + coins(CORD.price) + " at the hatch."}</small>`;
  return `<div class="tray">${rack}
    <div class="pattern"><h3>${CORD.title}</h3>
      <p>F lights the path you walked. Follow the glints back to the entrance.</p>
      <h4>For one heist</h4>${parts}
      <small>Uses no loop. Unused thread stays safe. Pinned parts stay yours.</small>
    </div>
    <aside class="paper offer"><i class="topseal"></i>${icon("cord")}${price}</aside></div>`;
}

function gear(model, view) {
  const p = model.profile, { fitting: id, meal, station } = view, item = id === "cord" ? CORD : GEAR[id];
  const owned = p.gear.includes(id), worn = p.equippedIds.includes(id), shop = station === "hatch";
  const kit = Object.entries(GEAR).map(([name, entry]) =>
    `<button data-action="inspect-gear" data-id="${name}" aria-pressed="${name === id}">${icon(name)}
      <span>${entry.title}<small>${p.equippedIds.includes(name) ? "Worn" : p.gear.includes(name) ?
      "In the drawer" : coins(entry.price)}</small></span></button>`).join("");
  const rack = `<div class="rack"><h3>Fittings<small>${p.equippedIds.length} / ${KIT_LIMIT} worn</small></h3>${kit}
    <button data-action="inspect-gear" data-id="cord" aria-pressed="${id === "cord"}">${icon("cord")}
      <span>${CORD.title}<small>${p.cord === true ? "Wound" : "One heist"}</small></span></button></div>`;
  const parts = item.parts.map((part) => `<div class="part ${available(p, part) ? "ready" : ""}">${icon(part)}
    <span>${FINDS[part].title}</span><b>${available(p, part)} / 1</b></div>`).join("");
  if (id === "cord") return returnCord(p, station, rack, parts);
  const paid = quote(p, id, false, meal), made = quote(p, id, true, meal);
  let offer;
  if (owned) {
    offer = `<small>Paid in full · yours to keep</small>${btn("equip", worn ? "Put away" : "Wear tonight", false, "trade")}`;
  } else if (!shop) {
    offer = "<p>Take your coins or loose parts to the brass hatch, beside the drawer.</p>";
  } else {
    offer = `<label><input type="checkbox" data-action="meal" ${meal ? "checked" : ""} ${!p.meals ? "disabled" : ""}>
        Offer a meal · save up to 2</label>
      ${btn("buy", "Buy · " + coins(paid.due), !!paid.why, "trade")}<small>${paid.why}</small>
      ${btn("make", "Parts + " + coins(made.due), !!made.why, "trade")}<small>${made.why}</small>`;
  }
  return `<div class="tray">
    ${rack}
    <div class="pattern"><h3>${item.title}</h3><p>${item.use}</p>
      <h4>For a fitting</h4>${parts}<small>Plus ${coins(item.fitting)}. Pinned pieces stay in the drawer.</small></div>
    <aside class="paper offer"><i class="topseal"></i>${icon(id)}${offer}</aside></div>`;
}

function book(model, { station, readNumber }) {
  const profile = model.profile, home = model.home, atHatch = station === "hatch";
  const nights = profile.voyages.slice().reverse().map((entry, i) =>
    `<li><span>${ROUTES[entry.id].title}<small>${outcome[entry.result]} · ${pieces(entry.goods.length)} · ${entry.food} food</small></span>
      ${entry.trace ? `<button data-action="trace" data-id="${profile.voyages.length - i - 1}">Thread</button>` : ""}
      <span class="cargo">${entry.goods.slice(0, 4).map(icon).join("")}</span></li>`).join("");
  const opened = atHatch && profile.receipts.find(r => r.number === readNumber);
  const slips = profile.receipts.slice().reverse().map((r) =>
    `<li>${icon(r.itemId)}<span>${data(r.itemId).title} ×${r.quantity}</span>
      <button data-action="receipt" data-id="${r.number}" aria-pressed="${r === opened}">No. ${number(r.number)}</button>
      <b>+${r.paid}</b></li>`).join("");
  const tally = Object.keys(ROUTES).map((id) =>
    `<p>${ROUTES[id].title} <b>${home.wins[id] + (id === "house" ? home.earlier.nights : 0)}</b></p>`).join("");
  return `<div class="ledgers">
    <section><h3>${atHatch ? "Your receipts" : "Your crossings"}</h3>
      <ol>${(atHatch ? slips : nights) || "<li>No entries yet.</li>"}</ol></section>
    ${opened ? slip(opened, profile) : `<aside class="paper"><i class="topseal"></i><h2>${atHatch ? "The brass hatch" : "Notches at home"}</h2>
      ${atHatch ? "<p>" + profile.sales + (profile.sales === 1 ? " sale" : " sales") +
      "</p><p>Coins in hand <b>" + profile.coins + "</b></p>" : tally}<hr>
      <p>${atHatch ? "A slip for each sale. Pinned finds stay with you." :
        "Marks belong to the burrow. Your thread is yours."}</p>
        ${atHatch ? "" : btn("trace", "Unfold the House plan")}</aside>`}</div>`;
}

export function page(model, view, stock) {
  if (view.panel === "plan") {
    const entry = model.profile.voyages[view.trace];
    return sheet(entry, outcome[entry?.result]);
  }
  if (view.panel === "gear") return gear(model, view);
  if (view.panel === "book") return book(model, view);
  return piles(model, view, stock);
}

export function bar(model, view) {
  const out = model.mode !== "home", sale = view.station === "hatch";
  const title = out ? "At risk" : sale ? "The brass hatch" : view.panel === "plan" ? "The House" :
    view.station === "winder" ? "The red spool" : "By the bed";
  const pages = [["piles", sale ? "Trade" : "Drawer"], ["gear", "Fittings"], ["book", sale ? "Receipts" : "History"]];
  const current = view.panel === "plan" ? "book" : view.panel;
  const nav = out ? "" : pages.map(([id, label]) =>
    `<button data-action="panel" data-id="${id}" aria-pressed="${id === current}">${label}</button>`).join("");
  return `<h1 id="hearth-title">${title}</h1><nav>${nav}</nav><div class="balance">
    <span aria-label="${model.profile.meals} meals">${icon("meals")}${model.profile.meals}</span>
    <span aria-label="${coins(model.profile.coins)}">${icon("coins")}${model.profile.coins}</span>
    ${btn("close", "Esc")}</div>`;
}
