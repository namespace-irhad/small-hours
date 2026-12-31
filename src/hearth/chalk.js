// The only part of the paper that can cross the line. Each player may
// offer one intentional mark in five-centimetre squares. No pointer stream,
// night record, itinerary, label or current position is part of it.
import { AREAS } from "../layout.js";

const names = {
  bedroom: "Bedchamber", hall: "Hall", kitchen: "Kitchen", pantry: "Pantry",
  home: "Wick", fireplace: "Hearth", "pantry-door": "Pantry door",
  "kitchen-door": "Kitchen door", "bedroom-door": "Bedchamber door",
};

export function where(mark) {
  if (!Array.isArray(mark) || mark.length !== 2 ||
      !mark.every(v => Number.isSafeInteger(v) && v % 5 === 0)) return;
  const [x, z] = mark;
  const room = AREAS.find(a => x / 100 >= a.x[0] && x / 100 <= a.x[1] &&
    z / 100 >= a.z[0] && z / 100 <= a.z[1]);
  if (room) return names[room.name] ?? "Wall way";
}

export const sameMark = (a, b) => a === b || a?.[0] === b?.[0] && a?.[1] === b?.[1];

export function sharedChalk(members) {
  const sheet = {};
  for (const { id, mark } of members)
    if ((id === "a" || id === "b") && where(mark)) sheet[id] = mark.slice();
  return sheet;
}
