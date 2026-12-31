# Leaving the house

Use Node 24 and the repository lockfile. Run `npm ci`, then `npm run build`. Open the resulting `Small-Hours.html` on a desktop browser with WebGL 2. The game still fits in that one file. If a managed browser disallows local files, serve the built file on loopback HTTP.

## Find the way out

1. Choose **New Night** or press Enter. Let him get to his feet and pick up the sack.
2. Walk straight toward the small opening below the title. Two enamel seals hang below the old key marks, linked with a red thread. Stop just short of the opening. Face the blue window on the left or the spoon on the right. The title of the place appears at your feet. Press E.
3. Walk straight through the gap to play the original house. You can leave for the other places only with the empty sack. In the combined game, Hearth can take over these departures.

WASD or arrows move. The mouse turns the view. Hold Shift to run or Space to crouch. Press against a low lip to climb. E takes a reachable item, operates a mechanism or returns through a lit arch. Wait for the hand to finish stowing a find. Tab opens the actual sack. Reach with the mouse and press E to put an item down. A click throws a crumb. Hold E away from a pickup to shed weight. Escape pauses using the familiar slats.

## The Standing Sea

The far wedding band frames the smaller ring. The white dry bank holds a light load. Wet salt records where you stand. Look back for your prints and listen for glass. Crystals rise before the split arrives. A little over six seconds in the same patch is too long. Step onto solid iron, take the high timber walk or use the sluice to wash away the tracks.

Follow the gap between the broken rails to the two lips of salt. Climb to the altar and take the ring. Even the dry crust cracks under its weight. Turn the wheel on the right, then make for the light where you came in. Another arch lies where the western rail ends. If the first touch tears away the sack, an immediate E can recover it. Keep moving.

## The Noon Foundry

The bright lip around a shadow means a path back to the Hollow. The red handle on the left opens a shutter at the start. Cross the middle to the three black steps. On the anvil, turn right and climb toward the pouring lip. Lean over the spoon to take the still-warm crumb.

The casting goes out. Look back at the extra length of dark under the hoist. Set the lamp on the left side of the anvil to sever it. A friend can also hold a control. A second way back leads down the outer treads to the east arch. If a dent pins you, hold E to slip out of the sack. Get into the light before the next blow.

## What comes back

The ten-minute night runs on simulation time. Only a successful return banks food or a memory. In standalone play, a small enamel ring marks the corresponding seal on later nights. Its memory, nights and food count live separately under `thief-away-v1`, leaving the house's `thief` record alone. Browsers without local storage still play. The buyer, coins, store, gear, drawing and projector belong to Hearth. This branch emits receipts for those systems and adds no second economy.

## Repeatable checks

- `node --test tests/adventures/*.test.js` drives movement, threats, equipment, recovery, outcomes, repeat visits and peer events through the rules.
- `node tests/adventures/built.cjs live` opens the built page with no query. It checks the normal title, pointer lock, both trips from the burrow and the return arches on the game's ordinary frame loop. It prints input event delay and time to the first observed simulation movement. Neither includes scanout time.
- `node tests/adventures/built.cjs doors` drives real keyboard and mouse events from the original title in a fresh Chromium context. It checks both trips, the house record and the return to a changed location.
- `node tests/adventures/built.cjs mistakes` tests the torn sack, recovery and a failed escape, followed by an external clock handoff.
- `node tests/adventures/built.cjs cellar` and `node tests/adventures/built.cjs attic` exercise the two direct starts. Append `?adventure=cellar&seed=137` or `?adventure=attic&seed=137` to the built page URL for the same starting layout.

Browser checks need Playwright for Node and Chromium. Neither is a game dependency. Expose an existing Playwright via `NODE_PATH`, if necessary. Set `CHROMIUM` to an executable path to use an installed browser, `WIDTH` and `HEIGHT` for viewport size and `SWIFTSHADER=1` for a software WebGL check on a trusted local build. The test opens only a loopback server. Outside the plain `live` launch the checks use the game's existing `?test&manual` clock, advancing `live` between selected `step` pictures. They sample gameplay without teleporting or granting items. `CAPTURE_DIR` writes optional JPEG samples outside the source tree. Software render times do not predict GPU frame rate.

See [the interface](CONTRACT.md) for the optional isolated Hearth integration test and the difference between a tentative pickup and a receipt.
