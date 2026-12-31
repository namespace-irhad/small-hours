# Two hooks, one wick

The optional relay and the single-page game run on the same computer. There is no hosted component. The page makes no connection to play a solo night.

## Run locally

Use Node 24 with npm. From the repository root run these commands.

```sh
npm ci
npm run build
npm run hearth
```

Open `http://127.0.0.1:4343/` in a current WebGL 2 browser. For two machines on one trusted network, run the server with `HOST=0.0.0.0 PORT=4343 npm run hearth`. Both players open the host computer's LAN address in place of 127.0.0.1. Anyone with access to that network and a room code can occupy the guest hook. The default listener is loopback. This is a small self-hosted game for friends. The relay uses plain HTTP, no account system or public directory. Stop it with Ctrl+C. The running process holds room state in memory.

Saves belong to the current browser origin. A local file, localhost, 127.0.0.1 and a LAN address can each have their own drawer. Test with two separate browser contexts to give both players independent saves.

## Who decides

- The first thief owns the burrow. The server issues a six-character invitation and a different private return key for each seat. A replacement socket needs the key for the same room and takes that seat. The public code cannot resume somebody else's run.
- Each client submits bounded input, a monotonically increasing sequence and the current run token. Unknown runs, stale controls and out-of-reach interactions do nothing. If input stops, held controls release after half a second. A short press survives exactly one simulation tick.
- A House lining request gives the run token, find ID, last seen version and either `lay` or `tuck`. The relay checks the piece is still in that thief's lining. Its own Blood body supplies the spot, stance and reach. A set-down moves the existing object, frees its claim and makes sound. Changed locations survive a reconnect. The first small piece in the ordered lining is the one under a fitted false bottom.
- When a thief opens the sack, the other player receives `otherPocket` in the House frame. It contains the order of that trip's visible finds, using indices into the same set of claims. Closing the sack omits this field. The drawer, private receipts, coins and local mouse position stay on the owner's machine.
- One successful party adds one chalk stroke. The keeper retains this count, recovered clues and a record of how many mouthfuls came home. Each thief has their own voyage log and spendable meals. A visitor's sale, money, stock and drawer never enter the keeper's save.
- The selection needs matching pins from all connected thieves. Either can unpin during the short departure interval. The owner supplies the home story and the visible sale history. The relay freezes both and each thief's own loadout for that run. The page alone handles its inventory, cash and recipes. The relay never copies these values between devices. Each browser is trusted for its own equipment and home save.
- The relay simulates 120 fixed steps per second. A house frame contains the changed words of both Blood records from the last frame **sent to that observer**, including the clock, pursuit, sacks, ground marks and the state of the food. The rate is 20 pictures per second. A new connection starts from zero. The page can display the latest local look direction immediately.
- Both bodies start a tick with the same world. The server locks food at reach and resolves simultaneous hands in seat order. Deposits are serialized against the same cloth orders. Each giant retains the more urgent perception and commits one next state. Grabs and sacks remain personal. While the fist closes, its single target goes through the native sequence. A second grab ends that thief's night. One survivor can still return.
- The kitchen has one candle and one jar. A grab puts out the candle for both. Blood keys that light to a personal grab count, so the untouched companion borrows the dim light only while walking. If contact occurs, the relay replays that step with the true counter before accepting a grab. The other thief still gets a first chance. A second captive shares the same swing and break. An outside helper can contribute a return push from the table. All pushes go through the original physics.
- A tap is one request carrying a run token. The relay checks both thieves are in the same place, checks the caller's hands and footing and takes the source position from its simulation. It limits taps to one every 1.3 seconds per thief. Only the short-lived bearing and the sound travel. The House listener and both Adventure worlds use their own hearing rules.
- The toy by the oats takes six on/off notes, one for each kind of pin, only when you choose to play. It shares the score and time for one turn of its key. A visitor can add a harmony once during that turn. The relay accepts no strings, prices, quantities or awards for the tune. Nothing enters the ledger.
- The paper by the chalk takes one place per seat. The relay accepts a pair of centimetre coordinates on a five-centimetre grid within a room or passage, or null to erase. It selects the seat by socket, rejects editing while away, prevents changes during a countdown and includes the marks in the next room revision. The back of the paper, where you trace your own steps, never goes to another player. A mark has no effect on navigation, contact checks or the vote. Marks last for that seat in this room and stay out of inventory and saves.
- The wick works when both active thieves are sheltered. It brings home their own finds. If a sack is left in the house its lining stays behind. A delivered mouthful belongs to the thief who carried it. Both see the shared supper and Blood order bonuses. A co-op night does not replace a personal house record.
- A safe arrival has a short-lived `dust` record on the hook. It gives the room, the tick of return and one pressure bit. Each display reads the planted soles of its existing figures. The impressions fade in under a minute. They are cosmetic and do not enter a save or alter a collision query.
- A thimble tap from the last active traveller sets `pull` on the other player's home frames for up to fourteen seconds. The person at the desk can send `answer` with that step and their look direction. The relay checks the room, both hooks, expiry and the sightline to the correct model. Only one answer can leave the desk. It points at the wick or the nearest exit supplied by the current level. The traveller's own knock makes noise. The distant reply has no threat effect. No one at home can send a knock on someone else's behalf.
- A completed trip produces one sealed receipt, only for its owner. The browser acknowledges the token after a successful ledger write. Unacknowledged slips are delivered again on reconnect. No new departure while a connected thief has an unacknowledged slip. Acknowledging the same slip twice never produces a second reward.
- A stale page retries an immutable return against the latest drawer once. A sale or a move must be chosen again. If storage fills up, the page keeps the slip in the current tab's session storage where available. When both storage types are denied, play is in memory only. This does not provide a lock across simultaneous writes from different browser processes. Use separate browser profiles for separate thieves.
- A dropped connection leaves an idle thief in the world for up to 60 seconds with a partner. A lone disconnected party pauses. Return keys, undelivered slips and the home last for up to three minutes after disconnect. A voluntary departure gives up the unfinished trip. When the keeper leaves, a visitor can still finish and acknowledge a return. No permanent online save or cross-device recovery is promised.
- Only the page at `/` or `/Small-Hours.html` and the same-origin WebSocket at `/hearth` are served. The relay accepts up to 12 rooms. Incoming JSON is limited to 4 KiB per message. It never needs access to the parent directory's HTTP contents, other browser storage, the repository's Git credentials or outside services.

## Reproduce the rule checks

```sh
npm run test:hearth
node scripts/hearth-pressure.mjs
```

The first command includes a real socket pair against an ephemeral loopback port, room isolation, wrong origins, a clock-controlled complete out-and-back, contested wax and food, re-entry, late join and private redelivery. The second runs a fixed input trip and measures CPU time per server tick plus the on-wire JSON payload per observer. This excludes HTTP, TCP and WebSocket framing and says nothing about graphics performance.

## Two complete browsers

Build first. The optional browser test needs Node Playwright and Chromium. It starts an isolated loopback relay on a free port, drives two Chromium processes and closes both and the relay when finished.

```sh
CHROMIUM=/usr/bin/chromium node test/hearth/together.cjs
```

Omit `CHROMIUM` for a Playwright-managed browser. The test uses the public HTML entry point with the game's manual clock, real keyboard events and pointer lock. Both clients pass the original title and take the sack before the first socket opens. It checks the six-character code and invitation, hidden seat keys, a partner visible on the rug, placing and lifting pins, shared House clock and giants, and two hands on one find. It severs a real TCP connection, checks the resumed lining, hands the find to a companion and opens a physical sack. It compares two independent browser saves and starts another night. Set `CAPTURE_DIR` outside the repository for optional JPEGs. Restrict them with `HEARTH_FRAMES=company,sack` or `HEARTH_FRAMES=key` for the combined journey.

The test clock advances both browsers between graphics samples and asks the relay to execute its normal 120 Hz steps. This makes a simultaneous input tick reproducible. Do not use this test's virtual client times for latency.

The second browser journey starts with a real invitation. It takes the long climb to the kitchen table, opens the physical sack with a crust inside, breaks and reconnects the carrier's socket, brings supper through the wall and buys felt wraps for three coins and one meal. The receipt, worn kit and spent meal belong to the carrier. The other player sees the shared tally.

```sh
CHROMIUM=/usr/bin/chromium node test/hearth/supper.cjs
```

### Wax and a torn lining

A third lining request, `pad`, names the metal and the exact curl of wax that was offered, each with its latest revision. The authority checks both again on firm ground. It consumes the wax, lightens the lining and sets the waxed flag on the existing key or spoon. Its claim can move to a partner as usual. The protection ends with this night. Each metal piece can be treated only once.

On a loss, the other player can retrieve loose finds where the sack was last on firm ground. The relay searches the same House collision boxes, rejects blocked or crowded spots and keeps the old position of a piece if there is no place to put it. The loudest loose piece gives away the spill. A saved false-bottom item stays with the original carrier.

The following optional trip passes a waxed key to the visitor. The visitor takes it up to the table after a socket change. The keeper walks to the giant's feet and taps the thimble until the giant grabs them. Both use the normal keyboard controls against Blood to tip the glass. The test ends after the escape, with the keeper's lost sack still to recover.

```sh
CHROMIUM=/usr/bin/chromium node test/hearth/glass.cjs
```

![The visitor braces the glass over the other player](preview/under-glass.jpg)

### How the first step feels

The relay marks each frame with `ack` (last accepted control sequence) and `walked` (number of 120 Hz ticks it has run since receiving that input). The burrow can replay just the remaining walk with its own floor and solids. The House uses the original Blood `walk` export on a separate copy of the most recent confirmed state. Only the local horizontal position on level ground comes back from it. Contact, climbing, posture, reach, hands, noise, equipment, the night and both monsters stay on the relay. On the far voyages the camera uses the latest look and movement uses ordinary interpolation. A return thread records confirmed knots.

The preview can lead the last packet by up to 240 ms. That is less than 15 cm of full-speed running. It stops extending if frames stop arriving. A reconnect starts from a new baseline. The list is bounded at 40 unsatisfied control changes and an older relay without `walked` can still use interpolation. An interrupted connection at the hatch resends one's fittings and, for the keeper only, the latest sold IDs. Replacing a socket lifts its old vote. A departure already in progress keeps its original kit and story.

For a repeatable check run `node scripts/hearth-steps.mjs`. The script feeds the actual room and both display paths the same inputs at 60 display steps per second through two queues with ordered delays. It also walks the same keys on an immediate local floor. These are simulated transport delays, not measured Internet times or GPU frame rates. The 95th percentile below is the horizontal distance between each display and that immediate walk, including starts, stops and corners. The first movement threshold is 0.2 mm.

| Floor and simulated round trip | First motion, interpolated | First motion, previewed | Distance, interpolated | Distance, previewed |
|---|---:|---:|---:|---:|
| Burrow, 100 ms steady | 167 ms | 17 ms | 89.8 mm | < 0.01 mm |
| Burrow, 100 ms with ±17 ms each way | 150 ms | 17 ms | 93.8 mm | 15.6 mm |
| House, 100 ms with ±17 ms each way | 150 ms | 17 ms | 32.3 mm | 7.3 mm |
| House, 200 ms with ±25 ms each way | 217 ms | 17 ms | 54.7 mm | 17.0 mm |

The test also checks settling against the final relay position. A variable delay can make the server walk a little farther or shorter than the same local keys. At the end of each of the measured routes, both display paths agreed with the relay to within 0.01 mm.

### The occupied hand

Only the thief in the grip goes through the close view. The other can move and collect food or finds. A competing reach must miss or withdraw until the hand has finished. The other giant still listens. A second capture sends only its victim to morning. The server preserves the survivor's clock, supper and reservations. A Q knock is accepted from a settled jar only with the other thief out in play. It obeys the usual cooldown and noise rules. The key highlight is a local reading of the authoritative pendulum. It neither applies a push nor changes the force.
