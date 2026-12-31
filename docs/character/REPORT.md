# The thief at the candle

Working review. The [movement study](STUDY.md) precedes the first animation change. Follow the [log](LOG.md) for integration and remaining work.

| Original house on main, `d12b0b2` | First continuous opening |
| --- | --- |
| ![Large separate nest between the sleeves](frames/tab-before.jpg) | ![Repaired sleeves and a weight-bearing rim over the rug](frames/tab-first-fit.jpg) |

Both pictures come directly from the WebGL canvas of the offline game. The only export step is JPEG compression. Use the title at seed 137, press Enter and let him pick up the sack. Stay on the rug and press Tab. At 1024 × 576 the two frames are 0.8 s after Tab. No character posing commands, extra lights or camera outside the game were used.

## First fit

The original and current inspector share the same input yaw and pitch on the rug. The new inspector opens the actual held mesh. Its upper edge rolls through the crook of the fingers. The thumb lands on the hanging panel below. Motion's existing world-space hem sample stays available. Packed items use the logical grid in a separate stable transform. The original mouth and linen images are still in the source tree for provenance but no longer packed into the game.

The offline file went from 79,748,755 to 77,538,327 bytes. A single settled frame recorded 170 → 196 draw calls, 2,181,978 → 2,041,763 submitted triangles and 121 → 121 textures at the same resolution. Camera framing changes the visible set. These counts describe the complete render graph. They are not isolated actor costs or a timing benchmark. Chromium uses ANGLE SwiftShader here.

## The other player

| Original character | First fitting on the same rug |
| --- | --- |
| ![The companion in the home before the changes](frames/peer-before.jpg) | ![The visitor with an asymmetric face, cropped hair, blue shirt, cross-body sling and turnshoes](frames/peer-first-fit.jpg) |

Two separate browsers connected to a loopback relay. The host and visitor each used Enter at the title, then hosted and joined with the normal controls. They turned to face one another from spawn. The host's actual game canvas at 1152 × 648 is shown after the same 36 simulation steps and three warm frames. No inventory edits or developer placement. The base for **both** is Hearth `c22a83d`, Adventures `f5d3e56` and Motion `2daa65f` in a disposable checkout. Only the second build includes this track.

The visitor keeps the original bones, face topology, lower-body skin weights on the garments and contact pads. Eyelids, gaze and the free hair tips use the actor clock. Both shoulder openings now have a gusset sewn to their original edge loops. Each soft shoe follows the shin, ankle and toes. Finer hairs are omitted beyond 0.6 m. In these frames there are 117 → 117 draws and 1,001,790 → 985,918 submitted triangles. The joined HTML went from 80,062,666 to 77,624,974 bytes. The first-person and co-op rows use different base builds.

The empty sack still stands away from the leg. The resting hands in the peer image hang in front of the torso without gripping the sling. The right arm trails during the first part of Tab at coarse intervals. Loaded inspection, motion sweeps, bounded lighting tests and a frame-time comparison are pending.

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


In the disposable four-track checkout, build with its own lockfile. Use Hearth's test driver and Playwright available to Node. The default output goes nowhere until you choose a capture folder. To take the original comparison, copy just `scripts/character/company.cjs` to the three-track checkout first.

```sh
CHROMIUM="$(command -v chromium)" WIDTH=1152 HEIGHT=648 \
  CAPTURE_DIR=/tmp/character-peer node scripts/character/company.cjs
```

The face and leather bakes use the same Python dependencies as the sleeves. See `art/character/portrait.py` and `art/character/hide.py`. The hair paths in `src/character/locks.js`, shoe pattern in `src/character/turnshoes.js` and tape in `src/character/sling.js` are editable at source. Original [credits](../../CREDITS.md) still apply to the underlying figure, cloth and hands.
