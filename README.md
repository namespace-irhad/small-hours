# Small Hours

![The title screen: a candle in a burrow under the house](docs/pictures/title.jpg)

A first-person stealth game that runs in the browser. You are a thief 20 cm tall, living in the walls of a house that belongs to monsters. Night lasts ten minutes. Climb out, steal food, and get it home before morning.

One of them sleeps in the kitchen. The other walks the house with a lantern and listens.

| | |
|---|---|
| ![Bread, cheese and ham on the kitchen table](docs/pictures/kitchen.jpg) | ![The one who walks](docs/pictures/walker.jpg) |

## Play

**[Play in the browser](https://namespace-irhad.github.io/small-hours/)**, in Chrome on a computer. The page is about 80 MB, so give it a moment to load. Headphones help.

Start at the workbench. Face a model and press **E** to leave for the House, the Standing Sea or the Noon Foundry. Return through the arch, or in the House hold **E** by the little bedroom candle. Keep, use or sell extracted goods at home. The [play guide](docs/hearth/PLAY.md) covers the drawer, fittings, memories and the original `?classic` start.

For offline solo play, open the built `Small-Hours.html`. [Releases](https://github.com/namespace-irhad/small-hours/releases) may contain earlier versions.

| Key | |
|---|---|
| WASD | walk |
| Mouse | look |
| Shift | run (louder) |
| Space | stay low |
| E | take; hold it to let go of the sack |
| Tab | open the sack, then click to take something out |
| Click | throw something from the sack |
| I | inspect the lining and home drawer |
| H | host or join a night through a local relay |
| Q | tap your thimble in company, which makes noise |
| Esc | pause solo or open the menu in co-op, where the clock continues |

## Build

Use Node.js 24. All four tracks are already included on main.

```
npm ci
npm run build
```

This writes `Small-Hours.html`. For two players run `npm run hearth` and open http://127.0.0.1:4343/ in two browser profiles. Press **H** to host, join with the six-character code and put both pins on the same model. See [local network setup and save limits](docs/hearth/RELAY.md). The static Pages site does not run a relay.

The rules of the game (the thief, the monsters, the night) are written in Blood 0.0.28 and live in `rules/`. The compiled version is already in `src/rules.wasm.js`, so you only need Blood to change them. To test them, run `blood test --release` in `rules/`.

## State

Early build for desktop browsers with WebGL 2. See the [editable motion study](docs/motion/README.md) and [character inspection notes](docs/character/REPORT.md).

## Credits

See [CREDITS.md](CREDITS.md).
