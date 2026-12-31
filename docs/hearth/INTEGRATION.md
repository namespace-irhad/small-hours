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
