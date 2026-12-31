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
