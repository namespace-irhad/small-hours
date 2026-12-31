import { CHANGES } from "../rules.js";
import { addedMark, departure, publicHome } from "./ledger.js";
import { openJournal, returnSlips } from "./journal.js";
import { focus, renderBody, shoeDust, spawn, walkDen } from "./den.js";
import { handleFind, houseFinds, houseReceipt, stepThief, traveller } from "./house-run.js";
import { displays } from "./home/display.js";
import { underEye } from "./home/shelves.js";
import { winding } from "./home/dial.js";
import { denFloor } from "./home/surface.js";
import { clearGround } from "./scatter.js";
import { smallSounds } from "./home/small-sounds.js";
import { hints } from "./hints.js";
import { table } from "./table/menu.js";
import { speakingLine } from "./table/speaker.js";
import { folded } from "./table/folded.js";
import { passage } from "./passage.js";
import { createLine, invite } from "./line.js";
import { sharedChalk, sameMark } from "./chalk.js";
import { playback } from "./playback.js";
import { guest } from "./guest.js";
import { thimble } from "./thimble.js";
import { returnThread } from "./cord.js";
import { advance, notes, wind } from "./ferry.js";
import { IDLE } from "./input.js";
import { MEMORY_SECONDS, readDecor, readStory } from "./wire.js";

const unique = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("_");
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function createHearth(state, ask, clear) {
  const { game, input, night, picture, figure, body } = state;
  const book = openJournal(night.record), display = displays(state), updateHints = hints(state), away = passage(state);
  const slips = returnSlips(book);
  const partner = guest(state, note), invitation = invite(location);
  const accents = smallSounds(state.sound);
  let first = true, initial = true, pose = spawn(), active, message = "", left = 0;
  let room = publicHome(book.profile), pictures, pending, previousClock = 0;

  const line = createLine({
    hear,
    profile: (owner) => ({
      routes: away.routes(), home: owner ? publicHome(book.profile) : undefined, equippedIds: book.profile.equippedIds,
    }),
  });
  const model = {
    planMarks: {}, watch: winding(),
    mode: "title", menu: false, projection: 0, focus: null, routes: ["house"],
    line, online: false, votes: {}, countdown: 0, finds: [], cargo: [],
    get profile() { return book.profile; },
    get waiting() { return !!slips.waiting; },
    get eye() { return game.player; },
    get station() { return desk.station; },
    get equipped() { return active?.ticket.progression.equippedIds ?? book.profile.equippedIds; },
    get haveSack() { return (active?.run?.game ?? game).body.hasSack; },
    get other() { return pictures?.guest; },
    get note() { return left > 0 ? message : ""; },
    get home() { return room; },
  };
  const speak = speakingLine(model, prepare, invitation);
  const desk = table({ state, model, clear, apply, withdraw, lining, speak, retry, cue: accents.cue });
  const call = thimble(state, model, accents);
  const paper = folded(state, model);
  const cord = returnThread(state, model, apply, note, accents.cue);

  function note(text, time = 2.8) { message = text; left = time; }

  function apply(action) {
    const result = book.apply(action);
    if (!result.ok) note(result.why);
    if (!model.online) {
      room = publicHome(book.profile);
      if (result.ok && action.type === "seat") model.watch.press(room.seated.at(-1));
    } else if (result.ok && ["buy", "equip", "sell"].includes(action.type)) line.refresh();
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
    call.clear();
    model.watch.reset();
    paper.close();
    cord.clear();
    desk.close(false);
    away.leave(true);
    partner.hide();
    if (model.mode !== "title") game.begin(game.seed, game.change);
    pose = spawn(line.id || "a");
    pending = active = null;
    model.pull = null;
    Object.assign(model, { mode: "home", focus: "house", finds: [], cargo: [], projection: 0, countdown: 0, help: 0, ferry: null, dust: null, aim: null,
      routes: line.room?.routes ?? away.routes(), votes: {} });
    game.events.length = 0;
    game.body.hasSack = true;
    renderBody(game, pose);
    figure.useGround?.(denFloor);
    orient(pose.yaw, pose.pitch);
    pictures = model.online && line.id ? playback(model, input, game, line.id) : null;
    if (book.note) note(book.note, 6);
    if (initial) {
      initial = false;
      if (slips.waiting) retry();
      if (!line.resume() && invitation) desk.open("line");
    }
  }

  // NEW NIGHT on the original pause slats leaves an unfinished expedition.
  // Don't carry its active claims into the next click on the title.
  function reset() {
    figure.useGround?.();
    call.clear();
    paper.close();
    cord.clear();
    desk.close(false);
    away.leave(true);
    accents.quiet();
    partner.hide();
    clear();
    first = true;
    left = 0;
    active = pictures = pending = null;
    Object.assign(model, { mode: "title", focus: null, finds: [], cargo: [], projection: 0 });
    if (line.status !== "apart") line.leave();
  }

  function settle(receipt, shared = false) {
    const result = slips.accept(receipt, shared);
    if (!model.online) room = publicHome(book.profile);
    if (!result.ok) {
      note(result.why + (slips.waiting ? "   I · Retry return" : ""), 6);
      return result.why;
    }
    if (shared) line.acknowledge(receipt.token);
    if (result.repeated) return;
    if (!shared) model.dust = shoeDust(receipt, previousClock);
    accents.cue(receipt.result === "home" ? "safe" : "caught");
    const n = receipt.goods.length;
    if (book.profile.parcel?.length) return note("Some finds are still tied up.   I · Open parcel", 5);
    if (book.note && !book.durable) return note(book.note, 6);
    note(receipt.result === "home" ? (n ? "Home · " + n + (n === 1 ? " find" : " finds") + " in the lining" : "Home again") :
      receipt.result === "caught" ? (n ? "Caught · one small find saved" : "Caught · the lining is empty") :
      receipt.result === "dawn" ? "Daylight · the sack is lost" : "Back empty-handed", 4);
  }

  function retry() {
    const waiting = slips.waiting;
    if (waiting) return settle(waiting.receipt, waiting.shared);
  }

  // Only one parcel may be open. Never start with the last trip's goods
  // still in the lining, even when joining someone already outside.
  function prepare() {
    const problem = retry();
    if (problem) return problem;
    if (book.profile.parcel?.length) {
      const result = apply({ type: "unpack" });
      if (!result.ok) return result.why;
      if (book.profile.parcel?.length) {
        const text = "More finds in the parcel. Free a few stitches first.";
        note(text);
        return text;
      }
    }
    if (book.profile.stock.lining.some(Boolean)) return apply({ type: "stow" }).why;
  }

  function withdraw() {
    if (model.online) return line.retreat();
    if (!active) return;
    if (model.mode !== "house") return away.leave();
    const receipt = houseReceipt(active, "retreat");
    home();
    settle(receipt);
  }

  function lining(request) {
    if (model.mode !== "house" || !active) return "Check the lining again.";
    if (model.online) return line.lining(request) ? undefined : "Wait for the speaking line.";
    return handleFind(active, request);
  }

  function start(ticket, world) {
    figure.useGround?.();
    call.clear();
    first = false;
    desk.close(false);
    partner.hide();
    accents.quiet();
    accents.cue("depart");
    left = 0;
    model.countdown = model.projection = 0;
    if (ticket.id !== "house") {
      const trip = away.enter(ticket, (receipt) => {
        home();
        if (receipt) settle(receipt);
        else note("No return slip. The drawer is unchanged.");
      }, model.online ? drive : undefined, world, !model.online && cord.prepared(ticket) ? followLocal : undefined);
      if (!trip) {
        figure.useGround?.(denFloor);
        note("That passage is tied shut.");
        if (model.online) line.retreat();
        return;
      }
      active = trip;
      Object.assign(model, { mode: ticket.id, focus: null, finds: [], cargo: active.picks });
      updateHints(model);
    } else {
      game.begin(ticket.seed, ticket.change);
      orient();
      active = traveller(ticket, game);
      Object.assign(model, { mode: ticket.id, focus: null, finds: houseFinds(ticket.seed), cargo: active.picks });
      clearGround(game.player, model.finds);
      note("Bring food through the wall. Hold E at your wick to come home.", 4);
    }
    cord.begin(ticket);
    if (model.online) pictures = playback(model, input, active.game ?? active.run.game, line.id, ticket.id, ticket);
    else cord.step(active.game ?? active.run.game, 0);
  }

  function choose(at) {
    if (model.online && line.other?.away) {
      if (model.pull?.id === at) line.answer(model.pull.step, input);
      else note("A companion is still out.");
      return;
    }
    if (!model.routes.includes(at)) return note("That passage is tied shut.");
    if (model.online && line.self?.vote === at) return line.cancel();
    if (prepare()) return;
    if (model.online) return line.touch(at, input);
    start({
      token: unique(), actorId: "a", id: at,
      seed: first || ask.has("seed") ? game.seed >>> 0 : seed(),
      change: first || ask.has("change") ? game.change : Math.floor(Math.random() * CHANGES),
      progression: departure(room, book.profile.equippedIds),
    });
  }

  function use(at) {
    if (at === "ticket") return desk.open("hatch", model.aim);
    if (at === "drawer") return desk.open(at, model.aim);
    if (at === "winder") return desk.open(at, { fitting: "cord" });
    if (["hatch", "line", "chart", "bed", "plan"].includes(at)) return desk.open(at);
    if (line.status !== "apart" && line.status !== "online") return note("H · Check the speaking line.");
    if (["house", "cellar", "attic"].includes(at)) return choose(at);
    if (at === "ferry" && !model.projection && !model.countdown) {
      const mask = notes(book.profile);
      if (model.online) return line.touch(at, input, mask);
      model.ferry = wind(model.ferry, "a", mask, room.seated.length === 2);
    }
    if (at === "lens" && model.projection <= 0) {
      if (model.online) return line.touch("lens", input);
      if (room.seated.length < room.clues.length) apply({ type: "seat" });
      if (room.seated.length === 2) {
        model.ferry = null;
        model.projection = MEMORY_SECONDS;
      }
    }
  }

  function receiveRoom(snapshot) {
    const story = readStory(snapshot.home);
    if (pictures && model.mode === "home") {
      for (const id of story.seated) if (!room.seated.includes(id)) model.watch.press(id);
    } else model.watch.reset();
    room = { ...story, ...readDecor(snapshot.home) };
    // The keeper writes recovered pieces. A visitor sees exactly this room
    // until leaving, without ever importing it into their personal save.
    if (line.id === "a" && (story.storyRevision > book.profile.home.storyRevision || addedMark(book.profile, room))) {
      apply({ type: "home", home: story, chalk: { wins: room.wins, served: room.meals } });
    }
    model.routes = snapshot.routes;
    model.votes = Object.fromEntries(snapshot.members.map((s) => [s.id, s.vote]));
    const chalk = sharedChalk(snapshot.members);
    if (!sameMark(chalk.a, model.planMarks.a) || !sameMark(chalk.b, model.planMarks.b)) model.planMarks = chalk;
    desk.repin();
    if (line.other?.online) partner.prepare();
    if (!line.self?.away && !pictures) pictures = playback(model, input, game, line.id);
    if (desk.station === "line") desk.draw();
  }

  function hear(m) {
    switch (m.type) {
      case "line":
        if (m.status === "online") {
          // Joining is never consent to share a mark made while alone.
          if (!model.online) model.planMarks = {};
          model.online = true;
          pictures = null;
          left = 0;
        } else if (m.status === "apart") {
          const shared = model.online;
          if (shared) model.planMarks = {};
          model.online = false;
          room = publicHome(book.profile);
          if (shared && model.mode !== "title") home();
        }
        if (m.text) note(m.text, 4);
        if (desk.station === "line") desk.draw(m.text);
        else desk.repin();
        break;
      case "room": receiveRoom(m); break;
      case "start":
        if (active?.ticket.token === m.ticket.token) {
          // A replacement socket has a new delta baseline, not a new trip.
          pictures = playback(model, input, active.game ?? active.run.game, line.id, model.mode, m.ticket);
        } else if (m.ticket.id !== "house" && state.title.stopped) pending = m;
        else start(m.ticket, m.world);
        break;
      case "frame":
        // Crossings send complete views. A paused title can wait for the
        // latest one. Blood deltas must instead be consumed in order.
        if (pending) pending.frame = m;
        else {
          if (m.candleOut && model.mode === "house" && m.token === active?.ticket.token) night.candle = 0;
          pictures?.push(m);
          for (const e of m.events) if (e.type === "thimble") call.hear(e);
        }
        break;
      case "slip":
        if (active || pending) home();
        settle(m.receipt, true);
        break;
      case "note": note(m.text); break;
    }
  }

  function followLocal(g, dt) {
    left -= dt;
    cord.step(g, dt);
    updateHints(model);
  }

  // Adventures invokes this instead of its local clock. While the slats or
  // inventory are open, the active relay continues to run both thieves.
  function drive({ run, dt, input: controls, paused }) {
    left -= dt;
    call.update(dt);
    if (model.menu) Object.assign(controls, IDLE, { yaw: input.yaw, pitch: input.pitch });
    if (pictures?.position) line.input(controls);
    pictures?.paint(dt);
    if (pictures?.position) cord.step(run.game, dt, pictures.position);
    partner.draw(model.mode, pictures?.guest, dt, run.game.night.clock);
    updateHints(model);
  }

  function lookAt(p, w) {
    model.aim = underEye(model.profile, p, w.yaw, w.pitch);
    model.focus = model.aim?.receipt ? "ticket" : model.aim ? "drawer" : focus(p, w.yaw, w.pitch);
    if (w.take) use(model.focus);
  }

  function tick(dt, w) {
    if (state.title.mode !== "play") return;
    if (model.mode === "title") home();
    if (pending) {
      const { ticket, world, frame } = pending;
      pending = null;
      start(ticket, world);
      if (frame) pictures?.push(frame);
      return false;
    }
    left -= dt;
    if (model.mode === "home") model.watch.advance(dt);
    if (model.menu) Object.assign(w, IDLE, { yaw: input.yaw, pitch: input.pitch });
    if (model.online) {
      call.update(dt);
      const sent = pictures?.position && line.input(w);
      pictures?.paint(dt, sent && w, line.sequence);
      if (model.mode === "home") {
        const { x, z } = game.player;
        lookAt({ x, z, low: game.body.low }, w);
      } else if (model.mode === "house" && pictures?.position) cord.step(game, dt, pictures.position);
      return false;
    }
    if (model.mode === "home") {
      game.events.length = 0;
      walkDen(pose, dt, w);
      renderBody(game, pose);
      lookAt(pose, w);
      model.projection = Math.max(0, model.projection - dt);
      if (model.ferry) model.ferry = advance(model.ferry, dt);
      return false;
    }
    if (model.mode === "house") {
      const waiting = stepThief(active, model.finds, dt, w);
      cord.step(game, dt);
      if (active.message) { note(active.message); active.message = ""; }
      if (game.mode === "over" && game.since > 1.45) {
        const receipt = houseReceipt(active, game.night.how === "slept" ? "home" : game.night.how === "caught" ? "caught" : "dawn");
        home();
        settle(receipt);
      }
      return waiting;
    }
  }

  return {
    model, book, tick, reset,
    get record() { return model.mode === "house" && !model.online; },
    before(clock) {
      paper.update();
      if (model.online) partner.draw(model.mode, pictures?.guest, Math.min(.1, clock - previousClock), clock);
      previousClock = clock;
      display.before(clock, model, partner);
      accents.frame(model, game.player, pictures?.guest?.player);
      updateHints(model);
    },
    after() { partner.restore(); display.after(); },
    get object() { return display.object; },
    get visitor() { return partner.object; },
    get views() { return pictures; },
  };
}
