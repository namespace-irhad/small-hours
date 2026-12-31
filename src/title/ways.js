// How loud, how fast the mouse turns him, and which keys he knows. A page without storage only forgets.
const KEY = "thief-ways";
export function ways() {
  let old = {};
  try { old = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch {}
  const number = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5), it = { sound: number(old.sound), mouse: number(old.mouse), known: { ...old.known } };
  it.save = () => { try { localStorage.setItem(KEY, JSON.stringify({ sound: it.sound, mouse: it.mouse, known: it.known })); } catch {} };
  return it;
}
