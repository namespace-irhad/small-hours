import { CHANGES } from "../rules.js";
import { departure, publicHome } from "./ledger.js";
import { openJournal } from "./journal.js";
import { focus, renderBody, spawn, walkDen } from "./den.js";
import { houseFinds, houseReceipt, stepThief, traveller } from "./house-run.js";
import { displays } from "./home/display.js";
import { hints } from "./hints.js";
import { table } from "./table/menu.js";
import { passage } from "./passage.js";
import { IDLE } from "./input.js";
import { MEMORY_SECONDS } from "./wire.js";

const unique = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("_");
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function createHearth(state, ask, clear) {
  const { game, input, night, picture, figure, body } = state;
  const book = openJournal(night.record), display = displays(state), updateHints = hints(state), away = passage(state);
  let first = true, pose = spawn(), active, message = "", left = 0, parcel;
  let room = publicHome(book.profile);

  const model = {
    mode: "title", menu: false, projection: 0, focus: null, routes: ["house"],
    online: false, votes: {}, finds: [], cargo: [],
    get profile() { return book.profile; },
    get equipped() { return book.profile.equippedIds; },
    get note() { return left > 0 ? message : ""; },
    get home() { return room; },
  };
  const desk = table({ state, model, clear, apply, withdraw });

  function note(text, time = 2.8) { message = text; left = time; }
  function apply(action) {
    const result = book.apply(action);
    if (!result.ok) note(result.why);
    else room = publicHome(book.profile);
    return result;
  }
  function orient(yaw = 0, pitch = -0.02) {
    clear();
    Object.assign(input, IDLE, { yaw, pitch, handX: 0, handY: 0 });
    game.fresh = false;
    body.forget();
    figure.forget();
    picture.forget();
  }

  function home() {
    desk.close(false);
    const starting = model.mode === "title";
    if (!starting) game.begin(game.seed, game.change);
    pose = spawn();
    active = null;
    Object.assign(model, { mode: "home", focus: "house", finds: [], cargo: [], projection: 0, routes: away.routes() });
    game.events.length = 0;
    game.body.hasSack = true;
    renderBody(game, pose);
    orient(pose.yaw, pose.pitch);
    if (book.note) note(book.note, 6);
  }

  // The original pause menu can start a new night. Let its rise finish in the
  // sleeping nook, leaving no pending heist, goods or held key in the new one.
  function reset() {
    desk.close(false);
    away.leave(true);
    clear();
    first = true;
    left = 0;
    active = null;
    Object.assign(model, { mode: "title", focus: null, finds: [], cargo: [], projection: 0 });
  }

  function settle(receipt) {
    parcel = receipt;
    const result = apply({ type: "settle", owner: true, receipt });
    if (!result.ok) return;
    parcel = null;
    const n = receipt.goods.length;
    note(receipt.result === "home" ? (n ? "Home · " + n + (n === 1 ? " find" : " finds") + " in the lining" : "Home again") :
      receipt.result === "caught" ? (n ? "Caught · one small find saved" : "Caught · the lining is empty") :
      receipt.result === "dawn" ? "Daylight · the sack is lost" : "Back empty-handed", 4);
  }

  function withdraw() {
    if (!active) return;
    if (model.mode !== "house") return away.leave();
    const receipt = houseReceipt(active, "retreat");
    home();
    settle(receipt);
  }

  function start(ticket) {
    first = false;
    if (ticket.id !== "house") {
      left = 0;
      const trip = away.enter(ticket, (receipt) => {
        home();
        if (receipt) settle(receipt);
        else note("No return slip. The drawer is unchanged.");
      });
      if (!trip) return note("That passage is tied shut.");
      active = trip;
      Object.assign(model, { mode: ticket.id, focus: null, finds: [], cargo: active.picks });
      updateHints(model);
      return;
    }
    game.begin(ticket.seed, ticket.change);
    orient();
    model.mode = ticket.id;
    model.focus = null;
    active = traveller(ticket, game);
    model.finds = houseFinds(ticket.seed);
    model.cargo = active.picks;
    note("Bring food through the wall. Hold E at your wick to come home.", 4);
  }

  function choose(at) {
    if (parcel) { settle(parcel); if (parcel) return; }
    if (!model.routes.includes(at)) { note("That passage is tied shut."); return; }
    if (book.profile.stock.lining.some(Boolean) && !apply({ type: "stow" }).ok) return;
    start({
      token: unique(), actorId: "a", id: at,
      seed: first || ask.has("seed") ? game.seed >>> 0 : seed(),
      change: first || ask.has("change") ? game.change : Math.floor(Math.random() * CHANGES),
      progression: departure(room, book.profile.equippedIds),
    });
  }

  function use(at) {
    if (["house", "cellar", "attic"].includes(at)) return choose(at);
    if (["drawer", "hatch", "line", "chart", "bed"].includes(at)) return desk.open(at);
    if (at === "lens") {
      if (model.projection > 0) return;
      if (room.seated.length < room.clues.length) apply({ type: "seat" });
      if (room.seated.length === 2) model.projection = MEMORY_SECONDS;
    }
  }

  function tick(dt, w) {
    if (state.title.mode !== "play") return;
    if (model.mode === "title") home();
    left -= dt;
    if (model.menu) Object.assign(w, IDLE, { yaw: input.yaw, pitch: input.pitch });
    if (model.mode === "home") {
      game.events.length = 0;
      walkDen(pose, dt, w);
      renderBody(game, pose);
      model.focus = focus(pose);
      model.projection = Math.max(0, model.projection - dt);
      if (w.take) use(model.focus);
      return false;
    }
    if (model.mode === "house") {
      const pending = stepThief(active, model.finds, dt, w);
      if (active.message) { note(active.message); active.message = ""; }
      if (game.mode === "over" && game.since > 1.45) {
        const receipt = houseReceipt(active, game.night.how === "slept" ? "home" : game.night.how === "caught" ? "caught" : "dawn");
        home();
        settle(receipt);
      }
      return pending;
    }
  }

  return {
    model, book, tick, reset,
    get record() { return model.mode === "house" && !model.online; },
    before(clock) { display.before(clock, model); updateHints(model); },
    after() { display.after(); },
    get object() { return display.object; },
  };
}
