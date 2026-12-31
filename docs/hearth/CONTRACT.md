# Hearth and Adventures · v1

Hearth is standalone. The original house runs when the adventures bridge is absent. When available, `thief.adventures` owns browser entry, the level scene, its simulation and exit. The source of truth for its API is `docs/adventures/CONTRACT.md` on the Adventures branch. Keep the direct QA query path available for that branch.

| Wire id | Player-facing title | Shared recovery |
| --- | --- | --- |
| house | The House | |
| cellar | The Standing Sea | tide_ring |
| attic | The Noon Foundry | sun_crumb |

Use the browser bridge's `enter({ id, seed, progression, actorId, world })`, `onEvent`, `receive`, `game`, `root` and `current.snapshot()` APIs. The same source should expose its DOM-free factory for local co-op tests. All characters use the existing hands and figure APIs. Hearth owns transport and the remote thief. No second network connection is needed from a level.

Each departure has a fresh token, even on a replay with the same seed. The room freezes `storyRevision`, `clues` and `soldIds` from the owner of the burrow. Every thief receives the same frozen fields plus their own `equippedIds` under `progression`. Never copy one player's sale history, gear, money or stocks onto the other. The bent key behind the brass hatch belongs to the room owner's story.

Goods are `brass_key`, `red_thread`, `mirror_shard`, `copper_wire`, `wax`, `silver_spoon`. Equipment is `felt_wraps`, `false_bottom`, `spool`. The lining records pickup claims by their full per-run pickup id. A claim has one carrier. A release reopens it. Only `outcome.extracted` can settle an adventure's trade goods. On capture only the single eligible `protectedId` may survive. Retreat or dawn banks nothing. Do not auto-sell. Food remains a separate count.

Only accept a route's memory from a successful carrier's `outcome.clues`. A tentative `clue`, item, protected find, failed carrier, incoming duplicate or stale room token never grants one. Union new memories once, advancing the home revision when a new memory is seated. The owner keeps the home after visitors leave. The other thief's capture does not undo a recovery. In the burrow, both players can see the same accumulation and operate the projector. Missing pieces are available on future runs. Solo follows the same rules.

For reconnection, retain the actor, the run token, frozen progression and authoritative world. Resume changes after that baseline. Only world deltas for a matching run may be forwarded to `receive` (`noise`, `shortcut`, `loot`, `release`, `seam`). A returned outcome is never a world input. The house retains its Blood night, sleeper, walker, sack and food rules.

## Shared danger on the relay

The optional brass call uses the existing metal bounce at the caller's feet with loudness 0.24. This publishes one v1 `noise` event. Do not forward the partner's received sound back to the Hollow. The bearing in the HUD is a brief impression of that fixed source.

The relay runs one instance of the pure factory per active body with a common seed, frozen owner progression, 120 Hz timebase and live exchange. It feeds the world events directly to the partner's instance. It has no incoming outcome, position or buy message. Trade claims are exclusive. Bread has one physical owner. A memory leaves an imprint per carrier, with the recovery committed once at home. A protected piece stays gone, a lost one can be recovered by a surviving partner.

Each actor in the salt has a separate timed Trace. Both frames include both sets of marks and the state of the same sluice. For the foundry the relay uses the sibling's exported `makeHollow` on a shared view of the connected graph. It advances once per tick with the nearest reachable actor and keeps that target during a strike. Both bodies can draw attention, move a shutter, or distract it. A disconnect retains this exact simulation, including pressure history, controls, reach, carried objects and breath. A new socket uses the matching baseline for the scenery and a read-only frame to restore the personal, transient state.

## Looking in the sack

Each thief has a separate existing hand and figure instance. The receiver calls the game's own `createStash` with a fresh linen mouth, a new pile and independent object transforms. At the House, `lean` precedes `update`, followed by hands and figure. For a combined build the optional `hearth:travel` module resolves to Adventures’ `travellingBag`. The standalone build resolves it to an empty adapter. The crossing uses its own proxy shapes and the same floor and gangway as the first-person view.

The selected item index travels with the opening amount. The remote hand uses the pile in that thief's own space. The viewer keeps their own camera, pointer and selection. On a reconnect the receiver starts afresh with the server's current bag. No pose clips or new character animations belong to Hearth.

Adventures v1 integration on the server additionally reads `src/adventures/hollow.js`, the visible fields of `game` and `game.threat` and the `game.open` and `game.until` accessors. Run `node --test test/hearth/crossing.mjs` in the disposable combined tree after any interface change. See [integration notes](INTEGRATION.md) for tested pins.

When the fourth branch supplies `stash.inspection`, both the local and remote travellers must put that same packing transform into their own hands and release it on leave. The landing search uses the active destination's solid props, the current shortcut state and nearby loose objects. An empty nest is valid. See [the compatibility step](INTEGRATION.md#first-physical-sack-on-the-shore) for the first physical sack pairing.
