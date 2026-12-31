// An optional bridge between the weathered fittings on the two landings
// and a bag which is part of the figure. Borrow the active world's finishes.
// Their owner disposes them with the scene, including the visitor's set.
const benches = new WeakMap();
export const benchFor = scene => benches.get(scene);

export function openTravelBag(kit, root, state, game, props, fittings) {
  if (kit && root.isScene) benches.set(root, kit);
  if (!state.stash.travelling) return null;
  const pack = state.stash.travelling(root, state.input, game, props);
  const mouth = pack.nest.getObjectByName("mouth-centre");
  if (!kit || !mouth || !game.gear?.size || !fittings) return pack;
  // Character moves the reference frame under its wrist targets. Attach
  // the fastenings to that frame, preserving the cut and all hand contacts.
  const hem = kit.group(mouth, 0, -.062, 0);
  const inspect = fittings(kit, hem, game);
  const arrange = pack.arrange;
  pack.arrange = dt => {
    arrange(dt);
    hem.visible = pack.open > .7;
    if (hem.visible) inspect(game.items[pack.pick]);
  };
  return pack;
}
