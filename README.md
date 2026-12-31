# Small Hours

![The title screen: a candle in a burrow under the house](docs/pictures/title.jpg)

A first-person stealth game that runs in the browser. You are a thief 20 cm tall, living in the walls of a house that belongs to monsters. Night lasts ten minutes. Climb out, steal food, and get it home before morning.

One of them sleeps in the kitchen. The other walks the house with a lantern and listens.

| | |
|---|---|
| ![Bread, cheese and ham on the kitchen table](docs/pictures/kitchen.jpg) | ![The one who walks](docs/pictures/walker.jpg) |

## Play

**[Play in the browser](https://namespace-irhad.github.io/small-hours/)**, in Chrome on a computer. The page is about 80 MB, so give it a moment to load. Headphones help.

To play offline, download `Small-Hours.html` from [Releases](https://github.com/namespace-irhad/small-hours/releases) and open it.

| Key | |
|---|---|
| WASD | walk |
| Mouse | look |
| Shift | run (louder) |
| Space | stay low |
| E | take; hold it to let go of the sack |
| Tab | open the sack, then click to take something out |
| Click | throw something from the sack |
| Esc | pause |

## Build

Needs Node.js.

```
npm install
npm run build
```

This writes `Small-Hours.html`.

The rules of the game (the thief, the monsters, the night) are written in Blood 0.0.28 and live in `rules/`. The compiled version is already in `src/rules.wasm.js`, so you only need Blood to change them. To test them, run `blood test --release` in `rules/`.

## State

An early version. It has five rooms, two monsters and one kind of goal. It has only been tried on one Mac.

## Credits

See [CREDITS.md](CREDITS.md).
