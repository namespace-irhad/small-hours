import { FINDS, GEAR, POCKETS } from "../catalog.js";
import { dimensions, move, occupied } from "../grid.js";
import { bar, currentStock, page, pick, selection } from "./cloth.js";
import { mark } from "./marks.js";
import { style, weave } from "./fabric.js";

const other = (from) => from === "drawer" ? "lining" : "drawer";
const one = (stock) => {
  for (const name of ["lining", "drawer"]) {
    const grid = stock[name];
    if (!grid) continue;
    const first = grid.findIndex(Boolean);
    if (first >= 0) return pick(stock, name, first);
  }
};

// One modal work surface. Escape goes back to the room, not to the title.
// The sealed drawer remains inaccessible from an expedition.
export function table({ state, model, clear, apply, withdraw, lining, speak, cue = () => {} }) {
  const host = document.createElement("div");
  host.id = "hearth-table";
  host.hidden = true;
  document.body.append(host);
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${style}${speak?.style ?? ""}</style>
    <div class="cover"><section class="bench" role="dialog" aria-modal="true" aria-labelledby="hearth-title" tabindex="-1">
      <header></header><main></main><footer aria-live="polite"></footer>
    </section><div class="ghost" hidden></div></div>`;
  const $ = (s) => root.querySelector(s);
  const header = $("header"), main = $("main"), footer = $("footer"), ghost = $(".ghost");
  const view = { panel: "piles", station: "", fitting: "felt_wraps", meal: false, sel: null };
  let ready = false, releasing = false, revision = 0, drag, over, preview = [], stock;
  const out = () => model.mode !== "home";
  const atLine = () => view.station === "line";
  const atHatch = () => view.station === "hatch";
  const canvas = state.renderer.domElement;

  function cancelDrag() {
    for (const cell of preview) cell.classList.remove("hit", "refused");
    preview = [];
    drag = over = null;
    ghost.hidden = true;
  }

  function hint(message) {
    if (message) {
      const num = document.createElement("strong");
      num.textContent = message;
      footer.replaceChildren(num);
    } else if (atLine()) footer.textContent = speak.hint();
    else if (view.panel === "book") footer.textContent = "The last twelve entries";
    else if (view.panel === "gear") footer.textContent = "Two fittings can go with you each night.";
    else if (out()) footer.textContent = "I · Close the lining";
    else if (view.sel?.turn) footer.textContent = "Choose a stitch for the turned piece. R to straighten.";
    else if (view.sel && view.sel.quantity !== selection(stock, view.sel)?.quantity) footer.textContent = "Choose a free stitch for the split stack.";
    else footer.textContent = "Drag or pick a stitch · Shift-click to transfer · R to turn · + / − to split";
  }

  function draw(message = "", target) {
    if (host.hidden) return;
    cancelDrag();
    revision = model.profile.revision;
    stock = currentStock(model);
    // Leave the stamped slip in place until the next deliberate selection.
    if (!selection(stock, view.sel)) view.sel = view.sel === false ? false : one(stock);
    if (model.mode === "house") view.held = model.cargo.map(({ id, itemId, version }) => ({ id, itemId, version }));
    if (!model.profile.meals) view.meal = false;
    if (atLine()) {
      speak.draw(header, main);
    } else {
      header.innerHTML = bar(model, view);
      main.innerHTML = page(model, view, stock);
    }
    hint(message);
    ($(target ?? ".bench") || $(".bench")).focus({ preventScroll: true });
  }

  function close(grab = true) {
    if (host.hidden) return;
    cancelDrag();
    clear();
    host.hidden = true;
    model.menu = false;
    if (grab) cue(atHatch() || atLine() ? "shut" : "fold");
    if (grab && state.title.mode === "play") canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  function open(station = "drawer") {
    if (station === "line" && !speak) return;
    if (state.title.mode !== "play" || model.mode === "title" ||
      (out() && !["lining", "line"].includes(station))) return;
    if (!ready) host.style.setProperty("--grain", weave()), ready = true;
    cue(station);
    clear();
    if (!out()) model.line?.cancel();
    model.menu = true;
    host.hidden = false;
    if (document.pointerLockElement === canvas) {
      releasing = true;
      document.exitPointerLock();
    }
    Object.assign(view, { station, sel: null, meal: false, receipt: null,
      panel: station === "chart" ? "book" : station === "bed" ? "gear" : "piles" });
    draw();
  }

  function change(details, message, follow) {
    if (out()) return;
    const result = apply({ ...details, revision });
    cue(result.ok ? details.type : "refused");
    if (result.ok) follow?.(result.profile.stock);
    draw(result.ok ? message : result.why);
  }

  function transfer(to, target) {
    if (out() || !selection(stock, view.sel)) return;
    const { from, at, itemId, quantity, turn } = view.sel;
    change({ type: "move", from, at, quantity, to, target, turn }, "", (next) => {
      const i = target === undefined ? next[to].findIndex((s, index) =>
        s?.itemId === itemId && s.quantity > (stock[to][index]?.quantity ?? 0)) : occupied(to, next[to])[target];
      view.sel = pick(next, to, i);
    });
  }

  function act(action, id, element) {
    if (action === "close") return close();
    if (atLine()) return speak.act(action, element, { close, draw, hint, root });
    if (out()) {
      if (action === "retreat") {
        footer.innerHTML = 'Leave all finds behind? <button data-action="confirm">Withdraw</button><button data-action="stay">Stay</button>';
      } else if (action === "confirm") {
        close();
        withdraw();
      } else if (model.mode === "house" && (action === "lay" || action === "tuck")) {
        const item = view.held.findLast((f) => f.itemId === view.sel?.itemId);
        if (!item) return draw("Check the lining again.");
        const problem = lining({ op: action, id: item.id, version: item.version });
        if (problem) return draw(problem);
        close();
      } else hint();
      return;
    }
    const part = selection(stock, view.sel);
    if (action === "panel") {
      cue("page");
      view.panel = id;
      return draw("", '[data-action="panel"][aria-pressed=true]');
    }
    if (action === "inspect-gear") {
      cue("inspect");
      if (id) view.fitting = id;
      view.panel = "gear";
      return draw("", '[data-action="inspect-gear"][aria-pressed=true]');
    }
    if (view.panel === "gear") {
      const itemId = view.fitting;
      if (action === "equip") return change({ type: "equip", itemId }, "Fittings changed.");
      if (!atHatch()) return;
      if (action === "meal") { view.meal = element.checked; return draw("", "[data-action=meal]"); }
      if (action === "buy" || action === "make") {
        return change({ type: "buy", itemId, parts: action === "make", meal: view.meal },
          GEAR[itemId].title + " · paid in full", () => { view.meal = false; });
      }
      return;
    }
    if (view.panel !== "piles") return;
    if (action === "stow") return change({ type: "stow" }, "Lining emptied into the drawer.", () => { view.sel = null; });
    if (!part) return;
    const { from, at, quantity, itemId } = view.sel;
    if (action === "turn") {
      if (dimensions(part)[0] === dimensions(part)[1]) return hint("This piece is square.");
      cue("turn");
      view.sel.turn = !view.sel.turn;
      return draw("", "[data-action=turn]");
    }
    if (action === "more" || action === "less") {
      view.sel.quantity = Math.max(1, Math.min(part.quantity, quantity + (action === "more" ? 1 : -1)));
      return draw("", "[data-action=" + action + "]:enabled");
    }
    if (action === "transfer") return transfer(other(from));
    if (action === "pin") return change({ type: "pin", from, at }, part.kept ? "Unpinned." : "Pinned. Wind the paper ferry over the cracked cup.");
    if (action === "sell" && atHatch()) {
      const n = model.profile.sales + 1;
      return change({ type: "sell", from, at, itemId, quantity },
        "Receipt " + String(n).padStart(3, "0") + " · " + FINDS[itemId].title + " ×" + quantity +
        " · +" + FINDS[itemId].price * quantity, () => {
          view.sel = false;
          view.receipt = model.profile.receipts.at(-1);
        });
    }
  }

  function inspect(from, at, shift) {
    const stack = stock[from][at];
    if (!stack || (view.sel?.from === from && view.sel.at === at && view.sel.turn)) return transfer(from, at);
    view.sel = pick(stock, from, at);
    if (shift && !out()) return transfer(other(from));
    cue("inspect");
    draw("", '[data-from="' + from + '"][data-slot="' + at + '"]');
  }

  root.addEventListener("mousedown", (event) => event.stopPropagation());
  root.addEventListener("click", (event) => {
    const cell = event.target.closest("[data-slot]"), action = event.target.closest("[data-action]");
    if (cell) inspect(cell.dataset.from, +cell.dataset.slot, event.shiftKey);
    if (action && !action.disabled) act(action.dataset.action, action.dataset.id, action);
  });
  root.addEventListener("submit", (event) => {
    event.preventDefault();
    if (atLine()) act("join", undefined, event.target);
  });

  function destination(x, y) {
    const grid = root.elementFromPoint(x, y)?.closest("[data-grid]");
    if (!grid) return;
    const to = grid.dataset.grid, { width, height } = POCKETS[to], rect = grid.getBoundingClientRect();
    const col = Math.floor((x - rect.left) * width / rect.width);
    const row = Math.floor((y - rect.top) * height / rect.height);
    if (col >= 0 && col < width && row >= 0 && row < height) return { to, target: col + row * width };
  }

  function showPlace(dest) {
    const { to, target } = dest ?? {};
    if (over?.to === to && over?.target === target) return;
    over = dest;
    for (const cell of preview) cell.classList.remove("hit", "refused");
    preview = [];
    if (!dest) return;
    const problem = move(structuredClone(stock), { ...view.sel, ...dest });
    const item = selection(stock, view.sel);
    const [w, h] = dimensions({ ...item, turned: item.turned !== view.sel.turn });
    const width = POCKETS[to].width, cover = occupied(to, stock[to]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w && target % width + x < width; x++) {
      const at = target + y * width + x;
      const origin = cover[at];
      const c = $('[data-from="' + to + '"][data-slot="' + (origin >= 0 ? origin : at) + '"]');
      if (c) c.classList.add(problem ? "refused" : "hit"), preview.push(c);
    }
    hint(problem || "Release here");
  }

  root.addEventListener("pointerdown", (e) => {
    const cell = e.target.closest(".stack");
    if (!cell || out() || e.button || !e.isPrimary || e.shiftKey) return;
    const { from, slot } = cell.dataset;
    drag = { cell, from, at: +slot, x: e.clientX, y: e.clientY };
    cell.setPointerCapture(e.pointerId);
  });
  root.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (ghost.hidden) {
      if (Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 5) return;
      if (view.sel?.from !== drag.from || view.sel.at !== drag.at) view.sel = pick(stock, drag.from, drag.at);
      ghost.innerHTML = mark(view.sel.itemId);
      ghost.hidden = false;
    }
    ghost.style.left = e.clientX + "px";
    ghost.style.top = e.clientY + "px";
    showPlace(destination(e.clientX, e.clientY));
  });
  root.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const dest = ghost.hidden ? null : destination(e.clientX, e.clientY);
    const dropped = !ghost.hidden;
    cancelDrag();
    if (dest) transfer(dest.to, dest.target);
    else if (dropped) draw();
  });
  root.addEventListener("pointercancel", cancelDrag);

  function arrow(cell, code) {
    const { from, slot } = cell.dataset, width = POCKETS[from].width;
    const dx = (code === "ArrowRight") - (code === "ArrowLeft");
    const dy = (code === "ArrowDown") - (code === "ArrowUp");
    const cover = occupied(from, stock[from]);
    let at = +slot;
    do {
      if (at % width + dx < 0 || at % width + dx >= width) return;
      at += dx + dy * width;
    } while (cover[at] === +slot);
    if (cover[at] === undefined) return;
    const target = cover[at] >= 0 ? cover[at] : at;
    const next = $('[data-from="' + from + '"][data-slot="' + target + '"]');
    cell.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  }

  function keys(e) {
    if (state.title.mode !== "play" || model.mode === "title") return;
    const line = e.code === "KeyH" && speak, bag = e.code === "KeyI";
    if (host.hidden) {
      if (e.ctrlKey || e.metaKey || e.altKey || !(line || bag || (!out() && e.code === "Tab"))) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) open(line ? "line" : out() ? "lining" : "drawer");
      return;
    }
    e.stopImmediatePropagation();
    const text = root.activeElement?.matches("input[type=text]");
    if (e.code === "Escape" || !text && (line || bag)) {
      e.preventDefault();
      if (!e.repeat) close();
    } else if (text && e.code === "Enter" && atLine()) {
      e.preventDefault();
      if (!e.repeat) act("join");
    } else if (e.code === "Tab") {
      const list = [...root.querySelectorAll("button:enabled,input:enabled,a")].filter((x) => x.tabIndex >= 0);
      const index = list.indexOf(root.activeElement);
      e.preventDefault();
      list[(index + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus();
    } else if (!text && !atLine() && view.panel === "piles") {
      if (e.code.startsWith("Arrow") && root.activeElement?.matches(".cell")) {
        e.preventDefault();
        arrow(root.activeElement, e.code);
      } else if (!drag && !e.repeat && !e.ctrlKey && !e.metaKey) {
        const action = { KeyR: "turn", Equal: "more", NumpadAdd: "more", Minus: "less", NumpadSubtract: "less" }[e.code];
        if (action) e.preventDefault(), act(action);
      }
    }
  }

  // Releasing the mouse to handle an item isn't a pause. A real Escape from
  // the canvas still reaches the original title's pointerlockchange handler.
  document.addEventListener("pointerlockchange", (e) => {
    if (!document.pointerLockElement && (releasing || model.menu)) e.stopImmediatePropagation();
    releasing = false;
  }, true);
  addEventListener("keydown", keys, true);
  return { open, close, draw, hint, get station() { return host.hidden ? "" : view.station; } };
}
