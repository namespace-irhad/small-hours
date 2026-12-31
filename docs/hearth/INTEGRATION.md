# Combined game on main

Run `npm ci`, `npm run build` and `npm run hearth` directly from main with Node 24. See [the play guide](PLAY.md). The snapshots below document pre-merge testing. Use the checkout helper only from a historical Hearth branch revision.

# Run three snapshots locally

Use a checked-out Hearth commit, Node 24, Git and an empty temporary directory. The script creates a new detached worktree and applies the two siblings' changes there. It leaves all three branches in place. It neither commits the resulting tree nor publishes anything. Do not publish the temporary tree.

```sh
git fetch origin feat/small-hours-adventures:refs/remotes/origin/feat/small-hours-adventures feat/small-hours-motion:refs/remotes/origin/feat/small-hours-motion
node scripts/hearth-checkout.mjs
```

The script prints a directory. Run these commands there.

```sh
npm ci
node --test test/hearth/*.test.js test/hearth/crossing.mjs tests/adventures/*.test.js scripts/motion/*.test.js
node tests/adventures/hearth.mjs .
npm run build
npm run hearth
```

See [the relay guide](RELAY.md) for two-device setup. Without the other tracks the same page keeps its ordinary House heist. No hard import of missing levels is bundled. The relay checks for the pure factory at startup.

## First rules-level integration

A disposable worktree used these exact snapshots, plus the local Hearth changes introducing the crossing adapter and its tests.

| Track | Commit |
| --- | --- |
| Hearth, before the adapter | `4b5206a504131d5567d84062871abdedd13e13ee` |
| Adventures | `627e379169876bee78379ce2232c8459d1e109e8` |
| Motion | `dd326498d4adc9225c91ee762b1fb3f7f4b18b28` |

Pass an Adventures SHA and a Motion SHA in that order as the two arguments to `scripts/hearth-checkout.mjs` to pin sibling snapshots.

This pass covered pure rules. At these revisions Adventures has no browser scene bridge and Motion contains baseline measurements. The combined build, both sibling rule suites and an optional two-way ledger check run locally. The Hearth crossing tests walk the physical maps, collect a key, compare sale and keep, let a visitor carry the tide ring through a keeper's loss, extract the sunlight, try both settings, then repeat after reconnect. They also test a party wipe, the false bottom, a shared shutter, a single serving of food, contested wax and a single Hollow. A view codec restores the active body's exact item identities, world state and timed threat cues. The visual outcome needs the later browser bridge.

## Browser handoff

The next disposable worktree used Adventures `3fb1d49d20f156bf75d9b87ef7c2dae3029e3537` and Motion `e977b11489a3354b4063cd63730579daf822ff69`. Both applied cleanly to the Hearth source. The first 97 combined checks and ledger handoff passed. The browser trial added the Hearth workbench and passage adapter in that tree. The original page initializes the bridge near the end of loading. Hearth finds it on entering the den, disables the extra handbills and hands the active run a frozen progression. Only matching local pickups still carried at the end pay out.

Build and start the local relay, then run this command in another terminal in the same disposable checkout. It needs Playwright for Node, either installed separately on `NODE_PATH` or available from the parent environment. Set `CHROMIUM` to a separate browser executable if needed.

```sh
node test/hearth/memory.cjs
```

This trial uses the real title, keyboard, pointer lock, the physical route models and both maps. It carries wax and the ring through the arch, fits one setting, steals the light and uses the watch case to replay the shore. It checks that there is no additional house night or separate Adventures save. The browser is offline after initial loading. Set `CAPTURE_DIR` to an external path for three small pictures.

## Pinned browser pairing build

Run the script from this branch. An optional third argument selects an exact Hearth commit. For example, these three published revisions applied together and passed 117 combined tests, the sold and kept ledger handoff and the HTML build.

```sh
node scripts/hearth-checkout.mjs fae66b78108c8cdf0c7d82b7b3a08b9af617b6a6 e977b11489a3354b4063cd63730579daf822ff69 e5d9c6fb60286c7052143bf2c6dd6fb9e02aa0e5
```

Use the detached directory it prints. At these snapshots the speaking line uses the normal Adventures bridge with an external clock and two observers. House movement, hearing, claims and returns run on the relay with the checked-in Blood code. Motion includes the walker's supporting-foot work.

## Walk the pair through both new destinations

For this test use the current Hearth branch with Adventures and Motion applied in the disposable tree. Build it, then run the following command in that directory. It uses Node Playwright and its own loopback relay, just like [the House pair](RELAY.md#two-complete-browsers).

```sh
CHROMIUM=/usr/bin/chromium node test/hearth/shore.cjs
```

A second browser joins a keeper who already crossed into the salt bed. Both walk out. The keeper carries and sells the bent key. The visitor reconnects and sees the changed hatch but has neither extra coins nor a receipt. On the next trip the keeper is caught. The visitor returns the ring and fits it. On the third trip both observe the same iris and Hollow. The keeper steals the sunlight and returns. The drawing lights for both players. They reconnect, wait for the projection to fade on the simulation clock and use it again. The test checks revision 4 in the keeper's actual browser save and revision 0 in the visitor's own home.

The first two-browser pass used the three pinned revisions above, the two-process test driver and the separate arch starts in this branch. In the early trial I expected a safe empty exit to count as an extraction. Both Adventures rules correctly record it as a retreat. The test now checks that result independently from the carrier's success.

## Optional character branch

The three-track commands still work without the appearance branch. For the additional character and physical sack pass, fetch its ref and specify a fourth argument. The script prints all four full commits. Each sibling diff is applied from the common base in the detached checkout only.

```sh
git fetch origin feat/small-hours-character:refs/remotes/origin/feat/small-hours-character
node scripts/hearth-checkout.mjs origin/feat/small-hours-adventures origin/feat/small-hours-motion HEAD origin/feat/small-hours-character
```

Keep Hearth's I key for the lining. The original Tab gesture still inspects food on a trip. The traveller uses a second instance of the game's own figure and hand modules.

The pairing published at Hearth `614fe467dda722f4fb8c2ab079a6ec6dcf9b5450` used Adventures `f5d3e562bb57e100b23d066b958bf9f694db5ed0`, Motion `2daa65f486ee47e9bd671bb14eb9f630316f370f` and Character `8a0e155f6461fad1da7e7dfadc81271433190c1d`. The last ref had only guidance. The receiver split its shader materials before adding local room light. The two-browser House and two-destination runs passed, including the remote Tab bag, a contested find, handing a find to the visitor, the sale control, survival, fitting both settings and replay.

### First physical sack on the shore

The next four-way run started at Hearth `f41dcf69a556095b14b31e52b58762e59ca4c153` with this commit's relay and worn bag changes, plus Adventures `36baaf7853983f7733ba57b52c0a04500f30e6c9`, Motion `ceca2e73b61acb4e6b74b1560062e6c73d2ebf96` and Character `901153f382839d672b3773a01d2c3a4e2dfec397`. The older travelling view addresses two children of the original inspection model directly. The new worn bag uses the figure's own cloth and an empty packing transform. Combining those two as-is would leave the traveller with no mouth to animate.

With these refs, `scripts/hearth-worn.mjs` prints **Linked the worn bag to the active floor**. It injects an optional landing argument in the copy of `createStash` and selects the same worn cloth for the old travelling view. These edits exist only inside the temporary directory. Keep the four refs together when reproducing. If a newer traveller already uses that cloth directly, inspect its own landing and hand ownership, then retire this compatibility step. The build omits the redundant legacy mouth asset on the worn path. The base House, the normal three-ref build and the optional fourth path each keep their own source files intact.

The House trip passed with a companion observing the physical sack next to the giant, reconnect, a meal and the purchase of felt wraps. The salt and foundry trip passed with a late visitor, a reconnecting key carrier, private sale, a captured keeper, both recovered pieces and two shared projections. The two in-game frames are the [keeper looking into the sack](preview/key-in-the-sack.jpg) and the [visitor watching](preview/from-the-visitor.jpg). These are consecutive views from two different browser processes, recorded before removing the redundant asset from the package. No staged character poses.

### A handover on the raised boards

The next pairing used the following independent public snapshots and the adapter in this section. The Hearth base was `5ca7cc0ec72ede0d34b299c92d1f9f904af87ac7`. The adapter was tested locally before publication. Use the Hearth revision containing this section or a tested successor.

```sh
node scripts/hearth-checkout.mjs d59058ea896ef5d796435cd56e933fc7eee9f247 e020ec097bb09d0e30a15298743f7e4c372ca8bd HEAD d94c4bfc92d414b25f1b536b2c69da20a54f604a
```

The changed Adventurer passes its workshop to the sack view. The appearance branch now offers `stash.travelling(root, input, game, food)` and `stash.forGame(game)`. The detached copy of `travellingBag` can use those hooks. The visitor's independent pile uses the same scene's finishes. Both visitors and locals know their own landing and the fittings worn on the trip. A three-track build still uses Adventures' cloth, including the visitor's second hands. Earlier documented snapshots retain the old bridge.

The two raised sills are 16 mm above the room floor. In the first paired view, both of the visitor's shoes disappeared through the boards. The game already exports `game.footing` with the same ground and face queries used by the normal gait. The checkout script now connects the figure to those queries during a crossing and to its original House floor otherwise. It skips that change when the figure already uses this API. This supplies geometry only. No character pose or rig changes here.

After building inside the detached directory, run the complete trip or just the handover.

```sh
CHROMIUM=/usr/bin/chromium node test/hearth/shore.cjs
CHROMIUM=/usr/bin/chromium node test/hearth/shore.cjs --landing
```

The four crossings passed first. After the optical replay, the keeper took the wax, pressed Tab, selected the centre piece with E and set it down. The visitor watched the hand, picked up the wax from its actual position and kept it on return. The keeper came home empty. After linking the floor we repeated just that handover and measured the lowest skinned shoe vertex in both browsers. Both were 0.09 mm above the boards on this sample.

![A visitor watches the keeper putting down the beeswax on the raised landing](preview/raised-landing.jpg)

### The live floor and the opening cloth

The newer Motion and Character snapshots both touch the body update in `src/figure/figure.js`. Applying the Character patch directly on top of Motion fails around the original line 79. The setup script handles this case in the **disposable checkout only**. It saves Motion's expanded call, shows Character its original one-line context for that patch and puts the exact expanded call back between Character's inspection and shirt updates. It leaves Motion's live `game.footing`, both authors' rest anchors and Character's independent grips intact. No branch checkout or rig patch is needed by hand.

```sh
node scripts/hearth-checkout.mjs 543eff06db9e71ac619d36d02c5a2f79ef2d6334 96d3d8827a0027fd4dd699afa4f1e7af8b75bd55 2073dd73eec19ffcae1460f4fd3a6e1676bbb0c5 921b707aeec2e7833d7fec885cb8de181b365ebe
```

In the printed directory the four-track command is now

```sh
npm ci
node --test test/hearth/*.test.js test/hearth/crossing.mjs tests/adventures/*.test.js scripts/motion/*.test.js scripts/character/*.test.js
node tests/adventures/hearth.mjs .
npm run build
CHROMIUM=/usr/bin/chromium node test/hearth/together.cjs
```

Omit the final Character SHA to keep the original three-track path and drop `scripts/character/*.test.js` from the test command. Keep the package install and build **inside the new directory**. The HTML made there includes the combined sources.

At these pins 189 combined checks and the separate ledger handoff passed. The real pair walked from the title, took the same piece of wax, recovered a connection, passed the wax, opened the worn mouth, returned and left again. After correcting the immediate baseline on withdrawal and the close compass, the shorter argument `--call` passed the remaining split party controls with two Chromium processes.

![The second thief answers a knock on the mat. Both places have tea](preview/company.jpg)

### A shared seam at the resting hand

Motion `8fd8054f8dadc8b2d8c16b8220a6ad0007a1a67e` and Character `f3f9f8bdf71bb8ded3f96a0c29c39b156d429f2c` edit adjacent lines in `src/figure/figure.js` and `src/hands/hands.js`. The normal patch fails at lines 1 and 10 respectively. In the disposable tree only, the setup script reconstructs both revisions from their original line ranges, checks that they match their respective commits exactly and applies their disjoint spans to the base. A real overlap or a third change stops setup.

Motion already positions the left hand at the physical hem. It takes precedence over Character's optional idle tape support. The original combined hip order produced a measured left forearm to thigh clearance of −3.77 mm at 1.67 seconds in Motion's far coin pickup. The three-track version passed. In the four-track version Character's `fit` had overwritten the same sack rest position just after Motion set it. The adapter passes the fitting a scratch vector to keep wall planes and cloth pressure active, while Motion supplies the resting position. This leaves Character's extra sling recentering disabled in that combination. Its separate inspection grip still works. The original arm checks passed with no threshold edits. No new pose, rig or animation is authored here.

Use these exact sibling revisions with the current Hearth checkout.

```sh
node scripts/hearth-checkout.mjs 0e3b22ec807f760f7856a9f4fbd7a005e275904e 8fd8054f8dadc8b2d8c16b8220a6ad0007a1a67e HEAD f3f9f8bdf71bb8ded3f96a0c29c39b156d429f2c
```

For three tracks omit the final argument. At Hearth gameplay revision `5a424c489dfa8ae0138bbcefdf09f77707402c86` with these siblings and the setup changes above, the three-track build produced an 80.3 MB page, the four-track build a 79.0 MB page. Both passed the separate real-key and memory ledger handoff. The new batch of sack panels includes the lining in the draw range instead of exposing a child named `lining`. The browser check now reads both versions and checks that each visitor and wearer sees the full range open and none when folded.

With those same three sibling pins, the new counter and the corrected draw-range check, `test/hearth/supper.cjs` passed the built 79.0 MB page with two separate players. In the House each saw the mouth spread to 81.12 mm and the full lining batch of 10,080 indices. Both saw the bag fold. Rejoining, bringing a crust across, earning a personal meal, two sales, two stamped slips, reading the physical ticket and using supper toward a fitting passed through the actual controls. The visitor's view during inspection drew 286 calls and 3,423,928 triangles at 716 × 402 on software WebGL. This count includes the original room and the sibling work. It is not an estimate of hardware frame rate.

### Marks on the shared plan

The newer Character snapshot detects Motion's attach hook at the source. It leaves the resting grip and hip intact and computes the cloth planes with no new arm target. The earlier adapters in `hearth-context.mjs` stay dormant for this pair. The two files still have overlapping patch context, so use the disposable checkout command.

```sh
node scripts/hearth-checkout.mjs 86489a1a356588c091837fe849d0966b57991288 8fd8054f8dadc8b2d8c16b8220a6ad0007a1a67e HEAD 4a3fafc20c98aff47c158fed4229169276e21571
```

With the map changes, the built four-way page measured 79.1 MB. At 768 × 432 the two-client `test/hearth/together.cjs` route checked two players [drawing on the same paper](preview/marks.jpg), a plan in the field, a contested pickup, a real socket loss and replacement, a handover including the physical inspection, separate home stock, a fresh night, a tug and a survivor. The room, crossing and Motion thief arm checks passed together (27). In the combined root `node tests/adventures/rescue.mjs .` also freed a carrier with the other thief's lamp and brought home the wax. Minor adjustments to the paper placement and connection copy followed this run.

### Setting the watch

The previous plan run used the gameplay in Hearth `e226c1fc4dcd6b73ba2be510e808cfbe2e77080c`. Keep those same three sibling pins for the first test of the working watch. This time the Standing Sea draw failed on its first frame. Adventures had moved the last placement of packed objects to `contents()`, after Character's hand solver had relaxed the item scale. The new bridge passes the native mount, kit and fittings through to Character. For a pack with only `arrange`, it keeps the positions, orientations and scales of the visible, packed pieces and returns them after the hands. It never advances the simulation twice or takes an active piece out of someone's fingers. A pack with its own `contents` keeps its implementation.

With the bridge and watch changes, the same four-way build passed `test/hearth/shore.cjs` through both worlds at 778 × 438. A late arrival saw the keeper inspect a real key with the worn sack open (81.12 mm, 10,080 lining indices). After rejoining, the visitor saw the key on the other side of the grille without a receipt or coins. Only the buyer of the return thread saw its brass line. The visitor escaped with the ring after losing the keeper. Both returned from the Foundry. Both saw the settings fill and the [recovered shore](preview/shore.jpg), then tried the shutter again. The last crossing checked the exchange of wax on the raised boards. Each lower shoe rested within 0.03 mm of the boards in that sample.

### Private combined handoff · 31 December

The last four-way play build used the relay and game sources at this Hearth revision. Start on the handoff commit in draft PR #1, from the common base `d12b0b2203dc235f712e1566465571b2ba6959e8`. These pins are intentional. Use the script from this checkout.

```sh
git fetch origin feat/small-hours-adventures feat/small-hours-motion feat/small-hours-character
node scripts/hearth-checkout.mjs e872aabc6b630e24af5c9ff5e3d9323a164f7c66 447912ca61e0d41ec25e3187104b5d3131e6aeb7 HEAD 437dab8cc3589fab1aa553d9309a6def237370dc
```

In the **printed disposable path**, run `npm ci`, `npm run build`, then `npm run hearth` with Node 24. The optional fourth argument is Character. Leave it off for three tracks. Do not commit the combined checkout. The adapter applies the sibling changes there only. Motion supplies grip and hip control, Character supplies the cloth and its contacts. The worn inspector gets the active landing and fittings. The 79,152,601 byte private HTML built here has SHA-256 `3b43b42027c82832b31dd106918b74082439d3f03bfc0fa350dbadc4daea48ff`.

House and room checks passed (32). Both Adventures rescue examples passed. Two Chromium processes used the public invitation, the physical routes and the listening giants. The visitor picked up the keeper's waxed key, rejoined, climbed the table and stepped 37 mm to the rim while the keeper was being lifted. The new knock reached the visitor. The last automation read the cue from a stale HUD while advancing only physics, then failed its push count. Updated the harness to refresh the real prompt between renders. The delayed key checks in Blood passed with either player outside or both under glass. The very last browser escape with this HUD check remains unconfirmed. The earlier complete two-world return is documented above. This is a build for local play and review. No public relay, hosted build or merged branch.
