# Adventures and Hearth · v1

Use the original v1 wire IDs. Show only the titles to players. Hearth can keep its own fallback while the implementation lands on `feat/small-hours-adventures` (base `d12b0b2`).

| wire id | title | recovered memory | danger |
| --- | --- | --- | --- |
| house | The House | | The two giants |
| cellar | The Standing Sea | tide_ring | The Trace follows prints in damp salt |
| attic | The Noon Foundry | sun_crumb | The Hollow travels through connected shadows |

## Frozen departure and return

The host freezes `storyRevision`, `clues` and `soldIds` when the party leaves. Every peer gets those same three fields and its **own** equipped IDs. Pass them in `progression`. A missing revision is 0 and a missing array is empty. The frozen host sale history is a scenery input only. It never changes a guest's personal history, money, bag or gear. Hearth handles the wrong-side key at the hatch, the drawing and projecting the shore at home.

Only `outcome.result === "home"` can produce nonempty `outcome.clues`. These are stable ASCII IDs (`tide_ring`, `sun_crumb`), never shop goods. The host should union them into shared home memory once per ID, even if someone else was caught. Ignore a pickup-time `clue` event for banking. The false bottom never secures a memory. A missed memory remains obtainable on the next visit. Existing memories leave a physical trace in the level.

On the **next departure** with `tide_ring` in the frozen clues, both peers see an open drum and a new `mirror_shard` pickup at `cellar:<seed>:silvering`. With `sun_crumb`, both see the dropped shutter, egg and second shadow from the start. These are initial layout choices, even on a repeat of the same seed. They require no extra messages. Do not substitute the current home clues on reconnect partway through a trip.

With **both** clues in that departure, an old speaking tube has two reachable ends. At the Sea the west mast carries seven treads and a cheese wheel (`cellar:<seed>:provisions`). In the works there is a camera on the west side with a pear inside (`attic:<seed>:film`). Both are ordinary food. The reply in the glass depends on the listener holding their breath. The existing body fields `holding`, `low` and `held` suffice. No new control, event, receipt, persistent flag or transport step is required.

For a reconnect, reuse the frozen departure and run token, a stable actor ID, and the host's `bridge.current.snapshot()` as `world` in `enter`. Forward world events after that snapshot. The snapshot contains shared changes and pickup ownership. It cannot grant another player's carried loot. Never replay an outcome as an input.

## Browser handoff

When `globalThis.thief.ready` is true, feature-detect `thief.adventures`. The page owns stepping, drawing and cleanup. Launch once per agreed run while the title is in play. The original title, giant patrol, records and night remain the house's.

```js
const bridge = thief.adventures;
if (bridge) bridge.standalone = false; // Hearth supplies departure choices
const off = bridge?.onEvent(event => {
  if (event.type === "outcome") remember(event.outcome);
  if (event.type === "return") showHome();
});
const progression = { storyRevision: 2, clues: ["tide_ring"], soldIds: ["brass_key"], equippedIds: ["felt_wraps"] };
const run = bridge?.enter({ id: "cellar", seed: 137, progression, actorId: "mouse-3" });
const game = bridge?.game ?? thief.game; // sample afresh each frame
// On leaving the integration
off?.();
```

- `bridge.destinations` is the array below. `bridge.id` is the active ASCII ID, initially `"house"`. `bridge.current` is a run or null. `bridge.game` is the active simulation. `thief.game` remains the original house game.
- `enter({id, seed, state?, progression?, actorId?, world?, onEvent?})` is synchronous. It returns a run for `"cellar"` or `"attic"`, null for an unknown/busy request. For `"house"`, keep the original start path. Do not start another adventure over a live one. `bridge.leave()` forfeits an unfinished trip, returns to the house and is safe to repeat.
- `bridge.root` is a Three.js group in the level for extra world objects (null at home). All positions use metres, +Y up, facing -Z at yaw 0. Read `bridge.game.player.{x,y,z,yaw,pitch,speed}` and `bridge.game.body.low`. The player origin is at the feet.
- For Motion, each away `game.footing` implements `src/figure/ground.js`'s two public queries, `ground(x, z, y)` (top in metres or null for a blocked step) and `face(from, way, low, high)` (horizontal distance to the face). Use this when present and keep the original house ground as the fallback. These local functions see the physical level, the cables and active spindles. Never serialize them. The lower-level `game.space.ground` uses a different argument order.
- `bridge.state` gives a copy of the local story memory. Omit `state` to use local memory. Always let each browser keep its own food and previous nights. Do not put network/session data into adventure memory.
- `bridge.onEvent(fn)` returns an unsubscribe function. `bridge.receive(event)` accepts matching peer world events described below and returns a boolean. Hearth owns transport, validation of sender/session, de-duplication and remote avatars. Adventures never opens a socket. Without a bridge, keep the standalone house available.

### Integrated play

`bridge.standalone` defaults to true, with two enamel travel seals just inside the front way during play. Setting it to false disables their visibility, hints and E presses. Keep `bridge.launch()` on the page for explicit QA queries. Passing an explicit `state` or `progression` to `enter` disables the separate standalone save for that trip. The original house continues from where it was left.

Hearth can optionally pass `drive({ run, dt, input, paused })` in `enter`. If present, the browser sends one snapshot of the held controls and current press edges to this callback per update. The callback owns the clock. Apply a trusted server view to the existing `run.game` there and append any new sounds to `run.game.events`. During local pause, input is idle and the callback can still consume state. The world group and camera remain attached. Call `bridge.leave()` on the authoritative return. In this mode an unadvanced client simulation makes no `outcome`, saves nothing and the browser `return` event has a null outcome. Use the server receipt. Without `drive` the ordinary `run.update(dt, input)` clock and extraction events apply.

## Extraction and progression

Hearth is the sole owner of the catalog, prices, inventory, equipment and sale history. Pass the optional JSON-safe progression shown above. No purchase or sale occurs in an adventure. Standalone QA can supply the same snapshot without a store.

| itemId | in the world |
| --- | --- |
| brass_key | the bent tooth later seen at the hatch if the host sold it |
| red_thread | wound on bobbins |
| mirror_shard | a splinter from the cracked glass |
| copper_wire | wound around insulators |
| wax | stubs of the house candles |
| silver_spoon | too shiny to carry quietly |

Equipment IDs are `felt_wraps` (lower footfall noise), `false_bottom` (protect one small item on capture), `spool` (open a traversal shortcut). Food remains separate, measured in mouthfuls. `loot` events are tentative. **Credit only `outcome.extracted`**, once per local run. This array holds `{ id, itemId, quantity: 1 }` entries. A capture with a false bottom can recover a single eligible item, explicitly marked in `outcome.protectedId`. Dawn or abandoning a trip banks nothing. No local stash, gear, sold IDs or money are written to the original house save.

The first one-space valuable in sack order is fastened. Unpacking that one frees the spring for the next eligible find. A throw spends a crumb, then a meal or an unsecured trade item. A moving valuable keeps its claim until it lands. As with unpacking, listen for `release` with the same ID and `at` on the first still frame. The host can continue to own each flight. `bounce` and `roll` are sounds in `game.events`. Loud contacts use ordinary `noise` events. No new transport messages are necessary.

## Simulation

`src/adventures/index.js` exports `destinations` (an array of `{ id, title, description }`) and `createAdventure({ id, seed, state, progression, actorId, world, onEvent })`. IDs are exactly `"house"`, `"cellar"`, `"attic"`. The pure factory requires no DOM or storage. With `"house"` it is an inert handoff, never a second copy of the Blood rules. Unknown IDs are rejected. For QA use the built page with `?adventure=cellar&seed=137` or `?adventure=attic&seed=137`. Preserve `?test&manual` for scripted checks.

Each factory call owns one run. Pass the same unsigned 32-bit seed, story memory and timed inputs to replay. A seed synchronizes the initial world, **not** divergent player actions. State is copied on entry. No external object or previous run is mutated.

- `run.id`, `run.seed`, `run.actorId`, `run.game`, `run.level`, `run.outcome` (initially null), `run.state` (a copy).
- `run.update(dt, input?)` takes elapsed seconds, with no input meaning idle. As in play.js, x/z are local strafe/forward axes in [-1,1], W is z = -1, yaw/pitch are radians. `run`, `low`, `hold`, `look` are held. `take`, `drop`, `toss` are press edges. Physics uses fixed steps. `run.dispose()` stops further updates and events.
- `run.receive(event)` accepts a matching peer's `noise`, `shortcut`, `loot`, `release` or `seam` event for the same id and seed. Received events are never echoed. Distractions, shortcuts, pickup claims and changes to the world are shared. Sacks, captures and banked food are personal. No one can grant loot with an incoming outcome.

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
| seam | name, closed | state of a shared control, see below |
| outcome | outcome | once per completed run |
| return | outcome | browser handoff complete, original scene restored |

`outcome` has `{ id, seed, result, food, loot, clues, state, extracted, protectedId }`. Results are `"home"` (successful return), `"retreat"` (empty or abandoned), `"caught"` and `"dawn"`. `food` is the number of mouthfuls actually carried home. `loot` and `clues` are arrays of ASCII names. The browser bridge saves the adventure memory itself, separately from `thief` and `thief-ways`. Treat `state` as opaque versioned JSON and forward only if needed. Do not add the same food to the house record a second time.


## Shared danger

Use a distinct stable ASCII `actorId` per peer within a run. Each pickup has a reproducible `id` built from destination, seed and its authored slot, for example `cellar:137:lock`. Send item events unchanged, scoped to the room and run. Simultaneous local claims resolve by actor ID. Treat the final outcome as local. Do not broadcast it as a grant.

The Trace follows that thief’s own footprints. The Hollow senses connected shadows. Host and peers share the state of the floodgate and shutters. The v1 `seam` event still means a shared control changed. Forward `seam` (name and closed), `shortcut` (name), `noise` (position and strength), `loot` and `release` events to `receive`. A peer can wash prints away, hold a shutter or drop a line for someone else. Keep remote movement independent of the bridge. A fresh run discards earlier danger and claims. The host must filter old run tokens even for a repeat seed.


## Implemented simulation v1

`node --test tests/adventures/*.test.js` drives the rules without WebGL. For the optional ledger check, export the Hearth sources into an empty, disposable directory and pass its path to `node tests/adventures/hearth.mjs <directory>`. The check obtains a bent key by walking a real route. It compares keeping and selling it, then recovers a guest memory while the host is caught. It exercises the ledger only. The hatch and projection belong to the home renderer.

`seam` names are `sluice`, `iris`, `wick` (closed false opens the mechanism temporarily, a held control refreshes it), and `theft` (closed true once the ring or the sunlight has been disturbed). A shared theft changes the escape without giving another actor a memory. A party member may still carry the imprint home. `shortcut` uses `gangway`. `release` also includes an `at` object with x, y and z. Use a stable actor ID of 1–96 ASCII letters, digits, underscores, dots, hyphens or colons. The fixed-step tick is the ordering clock.

Keep the tick on `theft`. It starts the travelling waterline in the west channel and survives in the shared snapshot. A driven view already has this time in `game.changedAt`. Both the material felt by the feet and the water drawn over it use that same tick. The Foundry fork uses the original `changed` flag. No per-plate or per-frame control messages are needed.

`snapshot()` returns `{v:1,destination,seed,tick,storyRevision,events}`, a compact baseline of effective controls and trade claims. Restore with the original actor, seed and progression. The returning actor resumes at the departure arch with owned trade claims. Footprints, breath, loose food and tentative memory pickups are individual and transient. The departure seed, revisions and recorded mechanisms reproduce the world. Hearth should use the same room token for this reconnect and a new one for each later departure.

## One press for two players

Hearth's host adapter may build `makeHollow(view)` from `src/adventures/hollow.js` before selecting a target. During `update()` that read-through view supplies `player`, `space`, `tick`, `changed`, `open(name)`, `sound(...)` and `strike()`. The room is responsible for stepping one shared Hollow once and copying the chosen result to each player. Shutter sounds belong to the room on each client. A solo run still maintains its own pressure. The weights cannot begin a second blow while they hold the first thief.

An accepted `seam` can release a pinned carrier. Forward it promptly as usual. The actor checks the new path to the point of contact against the live shadow graph. If the cut reaches that mark within 258 ticks, the actor keeps the sack and the unused slip. The result is already in `pinned`, `slipped` and the normal frame. The brief `unpin` sound is local to the rescued actor. No rescue packet, inventory action, change to the shared Hollow adapter or new save field is needed.

Along with the ledger check, run `node --test test/hearth/crossing.mjs` in a disposable combined checkout that includes Hearth's room adapter. It checks the single pressure point, separate bags, delivery, recovery after a loss and resuming with a live claim.

For a two-seat rescue in the cooled works, pass an exported Hearth source tree to `node tests/adventures/rescue.mjs <directory>`. It uses the real shared pressure, serializes a frame at the pin, operates the lamp from the other seat, reads back another frame and checks the two receipts.

The round under the west press (`attic:<seed>:round`) is ordinary food. The tin uses the existing impact position and noise. One shared Hollow sounds `tin` for the two listeners in `game.events` after both bodies have stepped. No new event needs to be sent through `receive`. The second trip in `rescue.mjs` checks that a throw from one rim lets a friend on the other take the only round.
