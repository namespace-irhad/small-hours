// What stays from night to night, in this browser. A page without storage plays on, it only forgets.
const KEY = "thief", KEEP = 5;
const empty = () => ({ v: 1, nights: 0, safe: 0, last: null, most: 0, unseen: 0, whole: 0, routes: [], precious: [], belt: [] });
function read() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r?.v === 1 && Array.isArray(r.routes)) return { ...empty(), ...r };
  } catch {}
  return empty();
}
export const record = read();
export function save() {
  record.routes = record.routes.slice(-KEEP);
  try { localStorage.setItem(KEY, JSON.stringify(record)); } catch {}
}
