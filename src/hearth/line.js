// One room on the same origin as the game. Opened only by taking the line,
// accepting an invitation or resuming that same tab's interrupted session.
import { INVITE, MAX_BACKLOG, VERSION, key } from "./wire.js";
import { wish } from "./input.js";

const LEASE = "thief-line";
const DELAYS = [250, 800, 1600, 3000, 6000, 12000, 18000];
const held = ["x", "z", "run", "low", "hold", "look", "over"];

export function invite(url) {
  const code = key(new URLSearchParams(url.hash.slice(1)).get("join"));
  return INVITE.test(code) ? code : "";
}

export function createLine({ profile, hear, location = globalThis.location,
  storage = () => globalThis.sessionStorage, Socket = globalThis.WebSocket }) {
  let channel, lease, id = "", status = "apart", room = null, ticket = null;
  let retries = 0, timer, deadline, latest, seq = 0, lastAt = 0, lastAck = 0;
  const latency = [], sent = new Map();
  const available = Socket && (location.protocol === "https:" || location.protocol === "http:");
  const base = available && (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/hearth";
  const reset = () => { latest = null; seq = lastAt = lastAck = 0; sent.clear(); };
  function remember(value) {
    lease = value;
    try {
      if (lease) storage().setItem(LEASE, JSON.stringify(lease));
      else storage().removeItem(LEASE);
    } catch { /* The in-memory key can still reconnect this tab. */ }
  }
  function send(msg) {
    if (channel?.readyState !== 1) return false;
    channel.send(JSON.stringify(msg));
    return true;
  }
  function announce(next, text) {
    status = next;
    hear({ type: "line", status, text });
  }
  function refresh() {
    if (id && status === "online") send({ type: "profile", ...profile(id === "a") });
  }
  function stop(text) {
    clearTimeout(timer);
    clearTimeout(deadline);
    const old = channel;
    channel = null;
    room = ticket = null;
    id = "";
    remember(null);
    old?.close();
    reset();
    announce("apart", text);
  }
  function lost() {
    clearTimeout(deadline);
    const old = channel;
    channel = null;
    old?.close();
    if (!lease) return stop("No answer. Use the local relay to share a burrow.");
    if (retries >= DELAYS.length) return announce("stalled", "The line is quiet. Try once more or play alone.");
    announce("retry", "Speaking line slipped. Picking it back up…");
    timer = setTimeout(() => connect("resume", lease.code), DELAYS[retries++]);
  }

  function message(m) {
    if (m?.type === "closed") return stop(m.text);
    if (m?.type === "welcome") {
      if (m.v !== VERSION || !INVITE.test(m.code) || !["a", "b"].includes(m.id)) return stop("Different copies of the map.");
      clearTimeout(deadline);
      const resuming = !!lease;
      remember({ code: m.code, secret: m.secret });
      id = m.id;
      retries = 0;
      reset();
      room = ticket = null;
      announce("online", "");
      // A private fitting or sale can complete while the line reconnects.
      // Only the authenticated owner sends the updated hatch. A frozen
      // departure remains frozen because the relay ignores updates away.
      if (resuming) refresh();
      return;
    }
    if (status !== "online") return;
    switch (m?.type) {
      case "room":
        if (room?.revision >= m.revision) return;
        room = m;
        break;
      case "start":
        if (!m.ticket || m.ticket.actorId !== id) return;
        ticket = m.ticket;
        reset();
        break;
      case "slip":
        if (!m.receipt || ticket && m.receipt.token !== ticket.token) return;
        ticket = null;
        reset();
        break;
      case "frame": {
        if (m.token !== (ticket?.token ?? "")) return;
        if (m.ack > lastAck && sent.has(m.ack)) {
          latency.push(performance.now() - sent.get(m.ack));
          if (latency.length > 120) latency.shift();
          lastAck = m.ack;
          for (const n of sent.keys()) if (n <= lastAck) sent.delete(n);
        }
        break;
      }
      case "note": break;
      default: return;
    }
    hear(m);
  }

  function connect(op, code = "") {
    if (!available) return stop("The line needs the local relay. You can still play solo.");
    if (op !== "resume") announce("connecting", "Following the thread…");
    let socket;
    try { socket = channel = new Socket(base); }
    catch { lost(); return; }
    const active = (fn) => (e) => { if (channel === socket) fn(e); };
    socket.onopen = active(() => {
      send({ type: "hello", v: VERSION, op, code, secret: lease?.secret, ...profile(op === "host") });
    });
    socket.onmessage = active((e) => {
      let data;
      try { data = JSON.parse(e.data); } catch { return stop("The signal broke up."); }
      message(data);
    });
    socket.onerror = active(lost);
    socket.onclose = active(lost);
    deadline = setTimeout(active(lost), 8000);
  }

  function start(op, label) {
    if (status !== "apart") return false;
    const code = key(label);
    if (op === "join" && !INVITE.test(code)) return false;
    connect(op, code);
    return true;
  }
  function resume() {
    if (!available || status !== "apart") return false;
    try { lease = JSON.parse(storage().getItem(LEASE)); } catch { lease = null; }
    if (!lease || !INVITE.test(lease.code) || typeof lease.secret !== "string") { lease = null; return false; }
    announce("retry", "Picking up the thread…");
    connect("resume", lease.code);
    return true;
  }

  // Transitions and presses go out on the very next input frame. A held
  // direction refreshes more slowly. Look stays local at the render rate.
  function input(raw) {
    if (status !== "online" || channel.bufferedAmount > MAX_BACKLOG) return false;
    const now = performance.now(), next = wish(raw);
    const changed = !latest || next.take || next.drop || next.toss || next.use || held.some((k) => next[k] !== latest[k]);
    if (!changed) {
      const turned = next.yaw !== latest.yaw || next.pitch !== latest.pitch;
      if (now - lastAt < (turned ? 1000 / 30 : 160)) return true;
    }
    if (!send({ type: "input", seq: ++seq, wish: next, token: ticket?.token ?? "" })) return false;
    lastAt = now;
    latest = next;
    sent.set(seq, now);
    if (sent.size > 120) sent.delete(sent.keys().next().value);
    return true;
  }

  return {
    get available() { return !!available; },
    get code() { return lease?.code ?? ""; },
    get id() { return id; },
    get status() { return status; },
    get sequence() { return seq; },
    get room() { return room; },
    get ticket() { return ticket; },
    get latency() { return [...latency]; },
    get self() { return room?.members.find((m) => m.id === id); },
    get other() { return room?.members.find((m) => m.id !== id); },
    get link() { return lease ? location.origin + location.pathname + "#join=" + lease.code : ""; },
    host: () => start("host"), join: (code) => start("join", code), resume, input,
    retry() {
      if (status !== "stalled" || !lease) return;
      retries = 0;
      announce("retry", "Following the thread…");
      connect("resume", lease.code);
    },
    leave() { send({ type: "leave" }); stop("Line put away."); },
    refresh,
    acknowledge(token) { send({ type: "ack", token }); },
    tap() { if (status === "online") send({ type: "tap", token: ticket?.token ?? "" }); },
    answer(step, { yaw, pitch }) {
      if (status === "online" && !ticket) send({ type: "answer", step, aim: { yaw, pitch } });
    },
    touch(object, { yaw, pitch }, notes) { send({ type: "touch", object, aim: { yaw, pitch }, notes }); },
    lining({ op, id, version, wax }) {
      return status === "online" && ticket?.id === "house" &&
        send({ type: "lining", token: ticket.token, op, id, version, wax });
    },
    cancel() { send({ type: "cancel" }); },
    chalk(mark) { return status === "online" && !ticket && send({ type: "chalk", mark }); },
    retreat() { if (ticket) send({ type: "retreat", token: ticket.token }); },
  };
}
