import { newProfile, transact, validProfile, validSlip } from "./ledger.js";

export const KEY = "thief-hearth", BACKUP = KEY + "-previous";
const RETURN = KEY + "-return";
const decode = (raw) => { try { return JSON.parse(raw); } catch { return null; } };

// localStorage writes one complete record atomically. Keep the last readable
// record separately so a torn or hand-edited primary can be recovered.
export function openJournal(record, getStorage = () => globalThis.localStorage) {
  let store, raw = null, previous = null, note = "";
  try {
    store = getStorage();
    raw = store.getItem(KEY);
    previous = store.getItem(BACKUP);
  } catch { store = null; }
  const current = decode(raw), backup = decode(previous);
  let profile = validProfile(current) ? current : validProfile(backup) ? backup : newProfile(record);
  if (!store) note = "Storage unavailable. This drawer lasts until you close the page.";
  else if (current?.v > 2 || backup?.v > 2) {
    store = null;
    note = "Newer save found. Playing in memory to protect it.";
  } else if (raw && !validProfile(current)) {
    if (validProfile(backup)) note = "Recovered the previous drawer.";
    else {
      store = null;
      note = "Save unreadable. Playing in memory to protect it.";
    }
  }

  return {
    get profile() { return profile; },
    get durable() { return !!store; },
    get note() { return note; },
    apply(action) {
      const result = transact(profile, { revision: profile.revision, ...action });
      if (!result.ok) return result;
      if (store) {
        const data = JSON.stringify(result.profile);
        try {
          const found = store.getItem(KEY);
          if (found !== raw) {
            const latest = decode(found);
            if (validProfile(latest)) { profile = latest; raw = found; }
            return { ok: false, why: "The drawer changed in another window. Check it again." };
          }
          if (validProfile(decode(raw))) store.setItem(BACKUP, raw);
          store.setItem(KEY, data);
          raw = data;
        } catch {
          if (raw !== null || previous !== null) return { ok: false, why: "Could not save. Nothing changed. Free some browser storage." };
          store = null;
          note = "Saving is blocked. This drawer lasts until you close the page.";
        }
      }
      profile = result.profile;
      return result;
    },
  };
}

// If an existing save cannot be updated (quota, a simultaneous write), keep
// the original slip for this tab. A normal settlement leaves nothing in
// sessionStorage. The durable ledger's stamp always wins over a stale retry.
export function returnSlips(book, session = () => globalThis.sessionStorage) {
  let waiting;
  try {
    const saved = decode(session().getItem(RETURN));
    if (typeof saved?.shared === "boolean" && validSlip(saved.receipt)) waiting = saved;
  } catch { /* Keep a failed write in memory when the session is blocked. */ }
  function remember(value) {
    waiting = value;
    try {
      if (value) session().setItem(RETURN, JSON.stringify(value));
      else session().removeItem(RETURN);
    } catch { /* The live tab can still retry. */ }
  }
  return {
    get waiting() { return waiting; },
    accept(receipt, shared = false) {
      if (!validSlip(receipt)) return { ok: false, why: "This slip is damaged." };
      if (waiting && waiting.receipt.token !== receipt.token) return { ok: false, why: "Save the previous return first." };
      let result;
      if (!book.profile.settled.includes(receipt.token)) {
        const before = book.profile;
        result = book.apply({ type: "settle", owner: !shared, receipt });
        // A new stock revision can safely accept an immutable return. Never
        // replay a position-based transaction such as a sale on a newer grid.
        if (!result.ok && before !== book.profile) {
          result = book.profile.settled.includes(receipt.token) ? null :
            book.apply({ type: "settle", owner: !shared, receipt });
        }
      }
      if (result && !result.ok) remember({ receipt, shared });
      else if (waiting) remember(null);
      return result ?? { ok: true, repeated: true, profile: book.profile };
    },
  };
}
