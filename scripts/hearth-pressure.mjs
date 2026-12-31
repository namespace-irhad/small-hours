// Measure CPU cost, a new socket's baseline and wire size through a real run.
// This is a model benchmark, not a measure of GPU frame rate or network RTT.
import { Room } from "../server/room.js";
import { CUT, STEP } from "../src/hearth/wire.js";

const room = new Room("CANDLE", {}), observations = [];
const connect = (op) => {
  let sent = 0, seq = 0, max = 0, frames = 0, first = 0;
  const channel = {
    send(msg) {
      if (msg.type !== "frame" || !msg.token) return;
      const size = Buffer.byteLength(JSON.stringify(msg));
      if (!frames) first = size;
      frames++;
      sent += size;
      max = Math.max(max, size);
    },
    writable: () => true,
    move(input) { channel.receive({ type: "input", seq: ++seq, wish: input, token: room.run?.token }); },
    stats() { return { frames, first, max, sent, bytesPerSecond: Math.round(sent / frames / (CUT * STEP)) }; },
  };
  room.connect(channel, { op });
  return channel;
};
const a = connect("host"), b = connect("join");
a.receive({ type: "touch", object: "house", aim: { yaw: 0 } });
b.receive({ type: "touch", object: "house", aim: { yaw: 0.357 } });
for (let i = 0; i < 160; i++) room.tick();
function walk(d, x, z, extras, guest = false) {
  for (let i = 0; i < d * 2; i++) {
    if (i % 4 === 0) {
      const input = { x, z, ...extras };
      a.move(guest ? {} : input);
      b.move(input);
    }
    const now = performance.now();
    room.tick();
    observations.push(performance.now() - now);
  }
}
walk(40, -1, 0, {}, true);
walk(40, 0, 0);
walk(125, 0, -1); walk(228, 1, 0); walk(208, 0, -1); walk(20, 0, 0);
walk(1, 0, 0, { take: true });
walk(203, 0, 1); walk(230, -1, 0); walk(104, 0, 1); walk(27, 0, 0);
walk(64, 0, 0, { yaw: 0.55, hold: true });
if (room.run || room.guests[0].pending.goods[0] !== "wax") throw Error("The pair didn't get back");
observations.sort((a, b) => a - b);
const ms = observations.reduce((a, b) => a + b, 0), n = observations.length;
console.log({
  node: process.version, modelSeconds: n * STEP, tickMs: +(ms / n).toFixed(3),
  p95: +observations[Math.floor(0.95 * n)].toFixed(3), p99: +observations[Math.floor(0.99 * n)].toFixed(3),
  host: a.stats(), guest: b.stats(),
});
