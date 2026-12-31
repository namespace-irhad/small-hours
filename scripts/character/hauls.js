// Reproducible fitting-room loads. These use the game's test-only bag
// setter, never a player's profile. The rules perform their own recount.
export const loads = {
  empty: [],
  light: ["egg"],
  full: ["loaf", "cheese", "crust", "coin"],
  market: ["crust", "crust2", "cheese", "apple", "egg", "ring", "coin", "key", "cork"],
  long: ["fish", "wheel", "thimble"],
  fine: ["thread", "needle", "coin", "ring", "thimble", "button", "marble", "watch", "key"],
};
export function dress(game, name = "empty") {
  if (!Object.hasOwn(loads, name)) throw Error("No such fitting-room load " + name);
  for (const item of game.player.bag) item.bagged = false;
  game.player.bag = loads[name].map(key => game.items.find(o => o.name === key));
  // The real rules unload the sack as soon as he sets foot on the rug.
  if (game.player.bag.length && game.player.z > 2.4) game.player.z = 2.22;
}
