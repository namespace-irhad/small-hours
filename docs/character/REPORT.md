# The thief at the candle

Working review. The [movement study](STUDY.md) precedes the first animation change. Follow the [log](LOG.md) for integration and remaining work.

| Original house on main, `d12b0b2` | First continuous opening |
| --- | --- |
| ![Large separate nest between the sleeves](frames/tab-before.jpg) | ![Repaired sleeves and a weight-bearing rim over the rug](frames/tab-first-fit.jpg) |

Both pictures come directly from the WebGL canvas of the offline game. The only export step is JPEG compression. Use the title at seed 137, press Enter and let him pick up the sack. Stay on the rug and press Tab. At 1024 × 576 the two frames are 0.8 s after Tab. No character posing commands, extra lights or camera outside the game were used.

## First fit

The original and current inspector share the same input yaw and pitch on the rug. The new inspector opens the actual held mesh. Its upper edge rolls through the crook of the fingers. The thumb lands on the hanging panel below. Motion's existing world-space hem sample stays available. Packed items use the logical grid in a separate stable transform. The original mouth and linen images are still in the source tree for provenance but no longer packed into the game.

The offline file went from 79,748,755 to 77,538,327 bytes. A single settled frame recorded 170 → 196 draw calls, 2,181,978 → 2,041,763 submitted triangles and 121 → 121 textures at the same resolution. Camera framing changes the visible set. These counts describe the complete render graph. They are not isolated actor costs or a timing benchmark. Chromium uses ANGLE SwiftShader here.

The right arm still trails the binding during opening at coarse time steps. Inspect the shoulder, face and feet from behind as well as in front. The peer view, filled cases, motion sweeps, bounded lighting tests and frame-time comparison are pending.

## Recreate

Use the lockfile. Node 24 is needed for the test-only module hook. Python utilities need Playwright and Chromium. Set `CHROMIUM` if the executable has a different name. Choose a scratch folder outside the tree. Build the game on each revision before running the house capture. The same capture utility accepts `--page` for an archived original build.

```sh
npm ci
npm run build
node --test scripts/character/pattern.test.js
python3 scripts/character/house.py ../house-pictures
node scripts/build.cjs scripts/character/stage.js scripts/character/stage.html ../fitting.html
python3 scripts/character/stage.py ../fitting.html ../fitting
```

The optional fitting room is a lighting and rig inspection tool. It does not substitute for game or co-op evidence. Drag to orbit, scroll to zoom and use the view buttons. The two sleeve maps can be rebaked with `python3 art/character/linen.py` using NumPy, SciPy and Pillow with WebP. This bake is independent of the runtime and needs no downloaded source assets.
