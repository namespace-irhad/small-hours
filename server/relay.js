// npm run build && npm run hearth
// Same-origin, two-person rooms. No service account, save file or database.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { randomInt } from "node:crypto";
import { pathToFileURL } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { INVITE, MAX_BACKLOG, STEP, VERSION, key } from "../src/hearth/wire.js";
import { loadAdventures } from "./crossing.js";
import { Room } from "./room.js";

const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const MAX_ROOMS = 12;
const PAGE = new URL("../Small-Hours.html", import.meta.url);
const code = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

function serve(req, res) {
  const path = req.url.split("?")[0];
  if (path === "/favicon.ico") return res.writeHead(204).end();
  if ((req.method !== "GET" && req.method !== "HEAD") || !["/", "/Small-Hours.html"].includes(path)) {
    res.writeHead(404).end();
    return;
  }
  stat(PAGE).then((info) => {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8", "Content-Length": info.size,
      "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    const file = createReadStream(PAGE);
    file.on("error", () => res.destroy());
    res.on("close", () => file.destroy());
    file.pipe(res);
  }, () => res.writeHead(503, { "Content-Type": "text/plain" }).end("Build the game first with npm run build."));
}

function local(req) {
  if (!req.headers.origin) return true; // terminal clients
  try {
    const origin = new URL(req.headers.origin);
    return ["https:", "http:"].includes(origin.protocol) && origin.host === req.headers.host;
  } catch { return false; }
}

export function createRelay({ adventures, manual = false } = {}) {
  const http = createServer(serve), rooms = new Map();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
  function admit(channel, hello) {
    if (hello?.type !== "hello" || hello.v !== VERSION) return "Make sure both players use the same build.";
    let room;
    if (hello.op === "host") {
      if (rooms.size >= MAX_ROOMS) return "No free lines.";
      const label = code();
      if (rooms.has(label)) return "Try that line again.";
      room = new Room(label, hello, adventures);
      rooms.set(label, room);
    } else if ((hello.op === "join" || hello.op === "resume") && INVITE.test(key(hello.code))) {
      room = rooms.get(key(hello.code));
    }
    return room ? room.connect(channel, hello) : "No answer on that line.";
  }

  http.on("upgrade", (req, socket, head) => {
    socket.on("error", () => socket.destroy());
    if (req.url !== "/hearth" || !local(req) || sockets.clients.size >= MAX_ROOMS * 4) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit("connection", ws));
  });
  sockets.on("connection", (ws) => {
    const deadline = setTimeout(() => ws.terminate(), 8000);
    let available = 100, last = performance.now(), closing = false;
    const channel = {
      writable: () => !closing && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < MAX_BACKLOG,
      send(data) {
        if (closing || ws.readyState !== WebSocket.OPEN) return;
        if (ws.bufferedAmount >= 2 * MAX_BACKLOG) return ws.terminate();
        ws.send(JSON.stringify(data));
      },
      close(reason) {
        if (closing) return;
        channel.send({ type: "closed", text: reason });
        closing = true;
        ws.close(1000);
      },
    };
    ws.alive = true;
    ws.on("pong", () => { ws.alive = true; });
    ws.on("close", () => {
      clearTimeout(deadline);
      channel.detach?.();
    });
    ws.on("error", () => ws.terminate());
    ws.on("message", (raw, binary) => {
      if (closing) return;
      const now = performance.now();
      available = Math.min(100, available + 0.09 * (now - last)) - 1;
      last = now;
      if (binary || available < 0) return channel.close("Check your signal.");
      let message;
      try { message = JSON.parse(raw.toString("utf8")); }
      catch { return channel.close("The signal broke up."); }
      if (channel.receive) channel.receive(message);
      else {
        clearTimeout(deadline);
        const error = admit(channel, message);
        if (error) channel.close(error);
      }
    });
  });

  function tick() {
    for (const [name, room] of rooms) {
      try { room.tick(); }
      catch (error) {
        console.error("Paused a broken room", error);
        room.close("Something slipped. Return to your own burrow.");
      }
      if (room.closed) rooms.delete(name);
    }
  }
  let last = performance.now(), rest = 0;
  const timer = manual ? null : setInterval(() => {
    const now = performance.now();
    rest = Math.min(0.1, rest + (now - last) * 0.001);
    last = now;
    for (; rest >= STEP; rest -= STEP) tick();
  }, 1000 / 60);
  const heartbeat = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 15000);
  function close() {
    clearInterval(timer);
    clearInterval(heartbeat);
    for (const ws of sockets.clients) ws.terminate();
    for (const room of rooms.values()) room.close();
    rooms.clear();
    sockets.close();
    return new Promise((resolve) => http.close(resolve));
  }
  return { http, rooms, tick, close };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4343), host = process.env.HOST || "127.0.0.1";
  const relay = createRelay({ adventures: await loadAdventures() });
  relay.http.listen(port, host, () => {
    console.log("Small Hours at http://" + host + ":" + relay.http.address().port + "/");
  });
  process.once("SIGINT", () => relay.close());
  process.once("SIGTERM", () => relay.close());
}
