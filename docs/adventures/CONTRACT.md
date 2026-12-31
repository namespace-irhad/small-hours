# Adventures and Hearth · v1

This is the integration target on `feat/small-hours-adventures` (base `d12b0b2`). The first commit publishes the agreement so Hearth can stay independent while the implementation lands. Keep Hearth's fallback local. No import of a missing adventure module is needed.

## Browser handoff

When `globalThis.thief.ready` is true, feature-detect `thief.adventures`. The page owns stepping, drawing and cleanup. Launch once per agreed run while the title is in play. The original title, giant patrol, records and night remain the house's.

```js
const bridge = thief.adventures;
const off = bridge?.onEvent(event => {
  if (event.type === "outcome") remember(event.outcome);
  if (event.type === "return") showHome();
});
const progression = { soldIds: ["brass_key"], equippedIds: ["felt_wraps"] };
const run = bridge?.enter({ id: "cellar", seed: 137, progression, actorId: "mouse-3" });
const game = bridge?.game ?? thief.game; // sample afresh each frame
// On leaving the integration
off?.();
```

- `bridge.destinations` is the array below. `bridge.id` is the active ASCII ID, initially `"house"`. `bridge.current` is a run or null. `bridge.game` is the active simulation. `thief.game` remains the original house game.
- `enter({id, seed, state?, progression?, actorId?, onEvent?})` is synchronous. It returns a run for `"cellar"` or `"attic"`, null for an unknown/busy request. For `"house"`, keep the original start path. Do not start another adventure over a live one. `bridge.leave()` forfeits an unfinished trip, returns to the house and is safe to repeat.
- `bridge.root` is a Three.js group in the level for extra world objects (null at home). All positions use metres, +Y up, facing -Z at yaw 0. Read `bridge.game.player.{x,y,z,yaw,pitch,speed}` and `bridge.game.body.low`. The player origin is at the feet.
- `bridge.state` gives a copy of the local story memory. Omit `state` to use local memory. Always let each browser keep its own food and previous nights. Do not put network/session data into adventure memory.
- `bridge.onEvent(fn)` returns an unsubscribe function. `bridge.receive(event)` accepts matching peer world events described below and returns a boolean. Hearth owns transport, validation of sender/session, de-duplication and remote avatars. Adventures never opens a socket. Without a bridge, keep the standalone house available.

## Extraction and progression

Hearth is the sole owner of the catalog, prices, inventory, equipment and sale history. Pass an optional JSON-safe `progression: {soldIds: string[], equippedIds: string[]}` at departure. The host can share sold IDs to agree on the physical replica. Gear belongs to each thief. A missing snapshot means an empty list of each. No purchase or sale occurs in an adventure. Standalone QA can supply the same snapshot without a store.

| itemId | in the world |
| --- | --- |
| brass_key | the bent tooth below, then the matching hook upstairs if sold |
| red_thread | wound on bobbins, leads to the seam |
| mirror_shard | a splinter from the cracked glass |
| copper_wire | stripped out of bell pulls |
| wax | stubs of the house candles |
| silver_spoon | too shiny to carry quietly |

Equipment IDs are `felt_wraps` (lower footfall noise), `false_bottom` (protect one small item on capture), `spool` (open a traversal shortcut). Food remains separate, measured in mouthfuls. `loot` events are tentative. **Credit only `outcome.extracted`**, once per local run. This array holds `{ id, itemId, quantity: 1 }` entries. A capture with a false bottom can recover a single eligible item, explicitly marked in `outcome.protectedId`. Dawn or abandoning a trip banks nothing. No local stash, gear, sold IDs or money are written to the original house save.

## Simulation

`src/adventures/index.js` exports `destinations` (an array of `{ id, title, description }`) and `createAdventure({ id, seed, state, progression, actorId, onEvent })`. IDs are exactly `"house"`, `"cellar"`, `"attic"`. The pure factory requires no DOM or storage. With `"house"` it is an inert handoff, never a second copy of the Blood rules. Unknown IDs are rejected. For QA use the built page with `?adventure=cellar&seed=137` or `?adventure=attic&seed=137`. Preserve `?test&manual` for scripted checks.

Each factory call owns one run. Pass the same unsigned 32-bit seed, story memory and timed inputs to replay. A seed synchronizes the initial world, **not** divergent player actions. State is copied on entry. No external object or previous run is mutated.

- `run.id`, `run.seed`, `run.game`, `run.level`, `run.outcome` (initially null), `run.state` (a copy).
- `run.update(dt, input?)` takes elapsed seconds, with no input meaning idle. As in play.js, x/z are local strafe/forward axes in [-1,1], W is z = -1, yaw/pitch are radians. `run`, `low`, `hold`, `look` are held. `take`, `drop`, `toss` are press edges. Physics uses fixed steps. `run.dispose()` stops further updates and events.
- `run.receive(event)` accepts a matching peer's `noise`, `shortcut`, `loot`, `release` or `seam` event for the same id and seed. Received events are never echoed. Distractions, shortcuts, pickup claims and sewn passages are shared. Sacks, captures and banked food are personal. No one can grant loot with an incoming outcome.

## Events

Each notification is a small plain object `{ type, destination, seed, tick, actorId, ... }`. `destination` is always the ASCII room ID. `id` also contains it except on pickup events, where it is the unique pickup ID. `tick` is an integer simulation tick (120/s). Ignore unknown fields and types for forward compatibility.

| type | extra data | use |
| --- | --- | --- |
| start | | departure |
| noise | x, y, z, loud, surface | audible distraction in metres, loud in [0,1] |
| shortcut | name | the named passage opened |
| loot | id, itemId, quantity = 1 | tentative claim, still at risk |
| release | id, itemId, quantity = 1 | local pickup back in the level |
| food | name | original food stowed locally |
| clue | name | a local discovery |
| seam | name, closed | the Tailor starts sewing or a stitch comes loose |
| outcome | outcome | once per completed run |
| return | outcome | browser handoff complete, original scene restored |

`outcome` has `{ id, seed, result, food, loot, clues, state, extracted, protectedId }`. Results are `"home"` (successful return), `"retreat"` (empty or abandoned), `"caught"` and `"dawn"`. `food` is the number of mouthfuls actually carried home. `loot` and `clues` are arrays of ASCII names. The browser bridge saves the adventure memory itself, separately from `thief` and `thief-ways`. Treat `state` as opaque versioned JSON and forward only if needed. Do not add the same food to the house record a second time.


## Shared danger

Use a distinct stable ASCII `actorId` per peer within a run. Each pickup has a reproducible `id` built from destination, seed and its authored slot, for example `cellar:137:lock`. Send item events unchanged, scoped to the room and run. An earlier tie in simultaneous local claims resolves by actor ID. Treat the final outcome as local. Do not broadcast it as a grant.

The cellar Echo follows that thief's own path. It can never touch another thief across the network. The attic Tailor acts on physical tripwires and shared doorways. Forward `seam` (name and closed), `shortcut` (name) and `noise` (position and strength) events to `receive`. A peer can pull a seam open, make a distraction or drop a line for someone else. Keep remote movement independent of the bridge. A fresh run discards earlier danger and claims. The host must filter old run tokens even for a repeat seed.
