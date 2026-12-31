// Find recurring packing poses without having to maintain the game's hash,
// rotation rules or its sampled contact grid a second time. These are
// authoring examples. They never determine what the player can carry.
import { FORM, roomOf } from "../../stash/list.js";

const names = Object.keys(FORM);

// Sample packs with every item by itself and in the company of one other.
// Also include selected real hauls. A turn seen in several of these can
// use a saved fit for much larger loads. Keep a stable order in the bake.
export function stock(pile) {
  const library = new Map(names.map(n => [n, []]));
  function remember(list) {
    for (const i of pile(list).list) {
      const book = library.get(i.name);
      const found = book.find(s => Math.abs(s.q.dot(i.q)) > .99999);
      if (found) found.count++;
      else book.push({ q: i.q.clone(), first: list, count: 1 });
    }
  }
  for (const n of names) remember([n]);
  for (const [i, n] of names.entries()) {
    for (const b of names.slice(i + 1)) {
      // The grid is 5 by 5, with its corners cut away. Two big pieces
      // cannot both be first. The rules also reject some smaller packs.
      if (roomOf(n) + roomOf(b) > 21 || (roomOf(n) > 7 && roomOf(b) > 7)) continue;
      remember([n, b]);
    }
  }
  for (const route of [
    ["crust", "loaf", "crust2"], ["loaf", "egg", "ring", "coin"],
    ["crust", "cheese", "crust2", "spoon"], ["egg", "apple", "pear", "cheese"],
    ["wheel", "button", "marble", "egg"], ["key", "watch", "thread", "thimble", "needle"],
    ["egg", "apple", "crust", "cork", "match"], ["fish", "spoon", "coin", "ring"],
  ]) remember(route);
  return library;
}
