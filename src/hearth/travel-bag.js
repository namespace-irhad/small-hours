// An optional bridge between the weathered fittings on the two landings
// and a bag which is part of the figure. Borrow the active world's finishes.
// Their owner disposes them with the scene, including the visitor's set.
const benches = new WeakMap();
export const benchFor = scene => benches.get(scene);

// The landing draws the contents after the hands. The earlier cloth solver
// measured the pile in arrange(), before the hand pass relaxed released
// objects back to full size. Keep that one measurement. Running arrange a
// second time would advance the hands and let each packed item settle twice.
export function finishPacking(pack, game, props) {
  if (typeof pack.contents === "function") return pack;
  const arrange = pack.arrange, pile = [];
  let count = 0;
  pack.arrange = dt => {
    arrange.call(pack, dt);
    count = 0;
    if (!pack.nest.visible || !pack.near?.length) return;
    const act = game.player.act;
    const lifted = act?.kind === "out" && props.get(act.item.name);
    for (const o of pack.near) {
      if (!o.visible || o === lifted) continue;
      const at = pile[count++] ??= { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() };
      at.o = o;
      at.p.copy(o.position);
      at.q.copy(o.quaternion);
      at.s.copy(o.scale);
    }
  };
  pack.contents = () => {
    for (let i = 0; i < count; ++i) {
      const { o, p, q, s } = pile[i];
      o.visible = true;
      o.position.copy(p);
      o.quaternion.copy(q);
      o.scale.copy(s);
    }
  };
  return pack;
}

export function openTravelBag(kit, root, state, game, props, fittings, site) {
  if (kit && root.isScene) benches.set(root, kit);
  if (!state.stash.travelling) return null;
  const adapters = site ? { site, kit, fittings } : undefined;
  const pack = state.stash.travelling(root, state.input, game, props, adapters);
  finishPacking(pack, game, props);
  // Newer sleeves carry the hardware on a mount driven by the real hem.
  if (adapters) return pack;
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
