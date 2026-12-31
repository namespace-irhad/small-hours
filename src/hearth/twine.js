// A personal way back. Sample the actual path at roughly a hand's length,
// including height, and take up the slack whenever the thief doubles back.
// Only an open tab can remember it, never a save, room or other player.
const KEY = "thief-cord";
const LIMIT = 768;
const close = (a, b) => (a.x - b.x)**2 + (a.y - b.y)**2 + (a.z - b.z)**2;
const distance = (a, b) => Math.sqrt(close(a,b));
const mm = n => Math.round(n * 1000);

function put(path, p, cut) {
  const last = path.at(-1);
  path.push({ x: p.x, y: p.y, z: p.z, cut, along: !last ? 0 :
    last.along + (cut ? 0 : distance(last, p)) });
}

// Simplify only old, straight runs. A stair or turn needs the actual knot.
function gather(path) {
  const end = Math.floor(path.length * .75);
  let n = 1;
  for (let i = 1; i < end; i++) {
    const a = path[n-1], b = path[i], c = path[i+1];
    const length = distance(a, c);
    if (!b.cut && !c.cut && length < .12 && length + .001 > distance(a, b) + distance(b, c)) continue;
    path[n++] = b;
  }
  path.splice(n, end - n);
  if (path.length >= LIMIT) path.splice(0, LIMIT / 8);
}

function decode(raw, ticket, path) {
  if (!raw || raw.length > 32000) return;
  const { token, id, nodes } = JSON.parse(raw);
  if (token !== ticket.token || id !== ticket.id || !Array.isArray(nodes) || nodes.length > LIMIT) return;
  for (const knot of nodes) {
    if (!Array.isArray(knot) || knot.length !== 4 ||
      !knot.every(n => Number.isInteger(n) && Math.abs(n) < 100000)) return void (path.length = 0);
    const [a,b,c,cut] = knot;
    const p = { x: a*.001, y: b*.001, z: c*.001 };
    put(path, p, !!cut || !path.length || close(p, path.at(-1)) > .14);
  }
}

export function twine(ticket, online = false, storage = () => globalThis.sessionStorage) {
  const path = [];
  let loose = false, revision = 0, dirty = 0;
  if (online) {
    try { decode(storage().getItem(KEY), ticket, path); }
    catch { path.length = 0; }
  }
  function keep() {
    if (!dirty || !online) return;
    try {
      const nodes = path.map(p => [mm(p.x), mm(p.y), mm(p.z), Number(p.cut)]);
      storage().setItem(KEY, JSON.stringify({ token: ticket.token, id: ticket.id, nodes }));
      dirty = 0;
    } catch { dirty = 0; } // The path in this running page still works.
  }
  function follow(game) {
    const p = game.player;
    if (game.mode !== "play") { loose = true; return; }
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return;
    const last = path.at(-1), d = last ? close(p, last) : Infinity;
    if (d < .028**2) return;
    let hit = -1;
    for (let i = 0; i < path.length - 1; i++) {
      if (close(p, path[i]) < .026**2) { hit = i; break; }
    }
    if (hit >= 0) path.length = hit + 1;
    else {
      if (path.length >= LIMIT) gather(path);
      // A giant carrying someone away must never leave a shortcut
      // through a wall. The line can be picked up again at the old route.
      put(path, p, loose || d > .14);
    }
    loose = false;
    revision++;
    if (++dirty >= 12) keep();
  }
  return {
    path, follow, keep,
    get revision() { return revision; },
    get length() { return path.length ? path.at(-1).along - path[0].along : 0; },
    forget() {
      if (online) try { storage().removeItem(KEY); } catch { /* A different token ignores it. */ }
    },
  };
}
