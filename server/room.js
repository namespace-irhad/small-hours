import { randomBytes, randomInt } from "node:crypto";
import { CHANGES } from "../src/rules.js";
import { controls, wish } from "../src/hearth/input.js";
import { focus, spawn, walkDen } from "../src/hearth/den.js";
import { advance, wind } from "../src/hearth/ferry.js";
import { departure, recover, seat as place } from "../src/hearth/ledger.js";
import { handleFind } from "../src/hearth/house-run.js";
import { CUT, MEMORY_SECONDS, STEP, VERSION, kit, readDecor, readStory, routes } from "../src/hearth/wire.js";
import { houseNight } from "./house.js";

const secret = () => randomBytes(24).toString("base64url");
const IDLE_BODY = 60; // Keep a spot while a partner's page reloads.
const RESUME = 180;   // Keep the key, sealed receipt and home for this long.
const READY = 1.25;
const RING = 1.3; // A thimble must stop vibrating before it can sound again.

function newMember(id, hello) {
  return {
    id, secret: secret(), channel: null, gone: 0, quit: false,
    routes: routes(hello.routes), kit: kit(hello.equippedIds),
    pose: spawn(id), vote: "", actor: null, ticket: null, pending: null, tap: false, nextTap: 0,
    keys: controls(spawn(id)), baselines: new Map(), events: [],
    send(message) { this.channel?.send(message); },
    note(text) { this.send({ type: "note", text }); },
  };
}

export class Room {
  constructor(code, hello, adventures) {
    this.code = code;
    this.home = { ...readStory(hello.home), ...readDecor(hello.home) };
    this.members = new Map();
    this.adventures = adventures;
    this.revision = this.step = this.count = this.projection = 0;
    this.closed = this.departed = false;
    this.run = this.night = null;
    this.ferry = null;
  }
  get time() { return this.step * STEP; }
  get guests() { return [...this.members.values()]; }
  get present() { return this.guests.filter((s) => s.channel); }
  get destinations() {
    const all = this.adventures ? ["house", "cellar", "attic"] : ["house"];
    return all.filter((id) => this.present.every((s) => s.routes.includes(id)));
  }

  connect(channel, hello) {
    let s;
    if (this.closed) return "That line is quiet.";
    if (hello.op === "resume") {
      s = this.guests.find((member) => member.secret === hello.secret && !member.quit);
      if (!s) return "The return thread has come loose.";
      // A reload can open the new socket before the old close frame arrives.
      const old = s.channel;
      s.channel = null;
      old?.close("The line was picked up in another window.");
    } else {
      const id = hello.op === "host" ? "a" : "b";
      if (this.departed || this.members.has(id) || this.run?.joined.has(id)) return "Both hooks are in use.";
      if (this.night && !routes(hello.routes).includes(this.run.id)) return "That passage is missing in this copy.";
      s = newMember(id, hello);
      this.members.set(id, s);
      this.count = 0;
      if (this.night) this.enter(s);
    }

    s.channel = channel;
    s.tap = false;
    s.gone = 0;
    s.keys = controls(s.actor?.game.player ?? s.pose);
    s.baselines.clear();
    s.events.length = 0;
    channel.receive = (data) => {
      if (s.channel === channel && !this.closed) this.receive(s, data);
    };
    channel.detach = () => {
      if (s.channel === channel && !this.closed) this.detach(s, false);
    };
    s.send({ type: "welcome", v: VERSION, code: this.code, id: s.id, secret: s.secret });
    if (s.ticket) s.send({ type: "start", ticket: s.ticket, ...this.night.joinData?.(s) });
    if (s.pending) s.send({ type: "slip", receipt: s.pending });
    this.changed();
    this.frame(s);
    return null;
  }

  changed() {
    this.revision++;
    const message = {
      type: "room", revision: this.revision, home: this.home, routes: this.destinations,
      route: this.run?.id ?? "", members: this.guests.map((s) => ({
        id: s.id, online: !!s.channel, vote: s.vote, away: !!s.actor, pending: !!s.pending,
      })),
    };
    for (const s of this.present) s.send(message);
  }

  detach(s, quit) {
    this.count = 0;
    s.tap = false;
    s.vote = "";
    s.quit = quit;
    s.keys = controls(s.actor?.game.player ?? s.pose);
    s.channel = null;
    s.gone = this.time;
    if (quit) this.retire(s);
    if (!this.closed) this.changed();
  }

  retire(s) {
    if (s.actor) this.finish(s.id, "retreat");
    this.members.delete(s.id);
    if (s.id === "a") this.departed = true;
    this.changed();
    this.closeIfDone();
  }

  closeIfDone() {
    // Even if the host leaves, a visitor gets to finish the trip and bank it.
    if (this.departed && !this.night && this.guests.every((s) => !s.pending)) this.close();
  }

  close(text = "The keeper put the line away.") {
    if (this.closed) return;
    this.closed = true;
    this.night?.dispose();
    for (const s of this.present) {
      const channel = s.channel;
      s.channel = null;
      channel.close(text);
    }
    this.members.clear();
  }

  receive(s, m) {
    if (!m || typeof m !== "object") return;
    if (m.type === "input") {
      if (m.token === (s.ticket?.token ?? "")) s.keys.receive(m.seq, m.wish, this.time);
      return;
    }
    if (m.type === "tap") {
      if (m.token === (s.ticket?.token ?? "") && this.time >= s.nextTap) s.tap = true;
      return;
    }
    if (m.type === "leave") {
      const channel = s.channel;
      this.detach(s, true);
      channel.close("Line put away.");
      return;
    }
    if (m.type === "retreat" && s.ticket && s.ticket.token === m.token) {
      this.finish(s.id, "retreat");
      return;
    }
    if (m.type === "lining" && s.ticket?.id === "house" && s.ticket.token === m.token) {
      const problem = handleFind(s.actor, m);
      if (problem) s.note(problem);
      return;
    }
    if (s.actor) return;
    if (m.type === "ack" && s.pending && m.token === s.pending.token) {
      s.pending = null;
      this.changed();
      this.closeIfDone();
      return;
    }
    if (m.type === "profile") {
      if (s.vote) return;
      s.kit = kit(m.equippedIds);
      // A guest's personal sale must never change the wrong side of the hatch.
      // Replaying a profile cannot undo a clue or unseat one from the lens.
      if (s.id === "a") {
        const { soldIds } = readDecor(m.home);
        const union = [...new Set([...this.home.soldIds, ...soldIds])];
        if (union.length !== this.home.soldIds.length) {
          this.home.soldIds = union;
          this.changed();
        }
      }
      return;
    }
    if (m.type === "cancel" && s.vote) {
      s.vote = "";
      this.count = 0;
      this.changed();
      return;
    }
    if (m.type !== "touch" || !m.aim) return;
    const { yaw, pitch } = wish(m.aim);
    if (focus(s.pose, yaw, pitch) !== m.object) return s.note("Move closer and look at it.");
    if (m.object === "ferry") {
      if (!this.projection && !this.count) this.ferry = wind(this.ferry, s.id, m.notes, this.home.seated.length === 2);
      return;
    }
    if (m.object === "lens") {
      if (place(this.home)) this.changed();
      else if (this.home.seated.length < 2) return s.note("Two empty curves in the brass.");
      if (this.home.seated.length === 2 && !this.projection) {
        this.ferry = null;
        this.projection = MEMORY_SECONDS;
      }
      return;
    }
    if (!this.destinations.includes(m.object)) return s.note("That passage is sealed.");
    if (this.run) return s.note("A companion is still out.");
    if (this.present.some((member) => member.pending)) return s.note("Unpack the return parcel first.");
    s.vote = m.object;
    const all = this.present.every((member) => member.vote === s.vote);
    this.count = all ? READY : 0;
    this.changed();
  }

  launch() {
    const team = this.present, id = team[0]?.vote;
    if (!id || !this.destinations.includes(id) || !team.every((s) => s.vote === id && !s.pending)) return;
    this.run = {
      token: secret(), id, seed: randomInt(0x100000000), change: randomInt(CHANGES),
      home: departure(this.home, []), joined: new Set(), marked: false,
    };
    this.night = id === "house" ? houseNight(this.run) : this.adventures(this.run);
    this.projection = 0;
    this.ferry = null;
    for (const s of team) this.enter(s);
    for (const s of team) s.send({ type: "start", ticket: s.ticket, ...this.night.joinData?.(s) });
    this.changed();
  }

  enter(s) {
    const { token, id, seed, change, home } = this.run;
    this.run.joined.add(s.id);
    s.ticket = { token, id, seed, change, actorId: s.id, progression: departure(home, s.kit) };
    s.actor = this.night.enter(s.ticket);
    s.tap = false;
    s.keys = controls(s.actor.game.player);
    s.vote = "";
    s.baselines.clear();
    s.events.length = 0;
  }

  finish(id, result) {
    const s = this.members.get(id);
    if (!s?.actor) return;
    s.pending = this.night.leave(id, result, (other, e) => this.tell(other, e));
    recover(this.home, s.pending.clues);
    if (s.pending.result === "home") {
      // One stroke for a successful party, even if only the visitor escaped.
      // Supper is a public memory of the food. Only the carrier can spend it.
      if (!this.run.marked) this.home.wins[this.run.id] = Math.min(1e9, this.home.wins[this.run.id] + 1);
      this.run.marked = true;
      this.home.meals = Math.min(1e9, this.home.meals + s.pending.food);
    }
    s.actor = s.ticket = null;
    s.tap = false;
    s.pose = spawn(id);
    s.keys = controls(s.pose);
    s.baselines.clear();
    s.events.length = 0;
    s.send({ type: "slip", receipt: s.pending });
    if (!this.night.actors.size) {
      this.night.dispose();
      this.night = this.run = null;
    }
    this.changed();
  }

  tell(id, event) {
    const s = this.members.get(id);
    if (typeof event === "string") return s.note(event);
    if (s.events.length < 48 && s.channel) s.events.push(event);
  }

  // Sound comes from the body at the end of this tick. A client can't
  // choose its origin, intensity or recipient, or send arbitrary text.
  ring(s) {
    s.tap = false;
    const peer = this.members.get(s.id === "a" ? "b" : "a");
    if (!s.channel || !peer?.channel || !!s.actor !== !!peer.actor || this.count || this.projection) return;
    const g = s.actor?.game, p = g?.player ?? s.pose;
    if (g && (g.mode !== "play" || !p.grounded || p.act || p.climbing || p.purse.looking || g.pinned > 0)) return;
    s.nextTap = this.time + RING;
    const at = { x: p.x, y: p.y, z: p.z };
    if (g) this.night.hear(s.actor, at, .24);
    for (const t of [s, peer]) this.tell(t.id, { type: "thimble", from: s.id, ...at });
  }

  tick() {
    if (this.closed) return;
    this.step++;
    const inputs = {};
    for (const s of this.members.values()) {
      if (!s.channel) {
        const elapsed = this.time - s.gone;
        if (elapsed >= RESUME) { this.retire(s); continue; }
        if (s.actor && elapsed >= IDLE_BODY && this.present.length) this.finish(s.id, "retreat");
      }
      inputs[s.id] = s.keys.read(this.time);
      if (!s.actor) walkDen(s.pose, STEP, inputs[s.id]);
    }
    if (this.closed || !this.present.length) return;
    if (this.night) this.night.update(inputs, (id, result) => this.finish(id, result), (id, e) => this.tell(id, e));
    for (const s of this.members.values()) if (s.tap) this.ring(s);
    if (this.projection > 0) this.projection = Math.max(0, this.projection - STEP);
    if (this.ferry) this.ferry = advance(this.ferry, STEP);
    if (this.count > 0) {
      this.count = Math.max(0, this.count - STEP);
      if (!this.count) this.launch();
    }
    if (this.step % CUT === 0) for (const s of this.present) this.frame(s);
  }

  frame(s) {
    if (!s.channel?.writable()) return;
    const body = s.actor ? this.night.frame(s) : {
      bodies: this.present.filter((t) => !t.actor).map((t) => ({ id: t.id, pose: t.pose })),
      count: this.count, projection: this.projection, ferry: this.ferry ?? undefined,
    };
    s.send({
      type: "frame", step: this.step, ack: s.keys.sequence, token: s.ticket?.token ?? "",
      events: s.events.splice(0), ...body,
    });
  }
}
