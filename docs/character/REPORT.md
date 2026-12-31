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

## The table trip

| Main at `d12b0b2` | The same three items, new canvas |
| --- | --- |
| ![Original table inspection with one sleeve across the food](frames/bread-before.jpg) | ![The loaf and both crusts visible between two clamped hands](frames/bread-canvas.jpg) |

From the original title press Enter. Walk over the log, sack, bench and chest. Press E for the crust, then for the loaf and for the second crust. Turn to the end of the table and press Tab. The framing above is at 0.8 seconds, 1024 × 576, seed 137. Both builds report 80.95% full and select the loaf at the neutral pointer. Both hands stay on the binding in the second picture. Pressing the primary mouse button brings the piece out. Moving the mouse to a piece puts the right hand over that piece. No input direction changes on closure.

The whole render graph in these two frames submitted 181 → 204 draws and 2,318,061 → 2,093,736 triangles. The second HTML measured 77,326,986 bytes. Readback found zero non-finite lighting channels on the stow and fully open frames after repairing the normals on the two ends of the seam. The full interaction trip was run before this fix. It ended with two crusts, two crumbs and the sack recovered. The new picture precedes a 0.3 mm maximum pressure adjustment at the fingertips and separation of the face and hand shading functions.

The intermediate opening at 0.30 seconds still exposes part of a crust beside the incoming cloth. The forearm stretches towards the loaf during stow. Hand contact on the rim is tight at full aperture, and there is more work to do in transit. The earlier empty and co-op pictures above show the first fit, before this fabric and hand pass.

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

## Cloth and skin sources

Run these from the repository after the locked local install. Both Python tools take an optional `--out` directory for variations. Omitting the sculpt arguments bakes just the textures.

```sh
python3 art/character/canvas.py --sculpt /tmp/thief-canvas
python3 art/character/palms.py --sculpt /tmp/thief-hand.ply
node scripts/character/hold.mjs 60 empty
python3 scripts/character/route.py ../table-trip --hdr
```

The dense canvas panels and 1,892,025-vertex hand are generated outside the game. The paintings are procedural and work in bind millimetres. The diffuse maps use sRGB. The other maps are linear with tangent X and Y in RG, roughness in B and, on the hands, a thickness cue for transmitted light in A. Only the bakes and the deformed game meshes are submitted. A raw read of the scene and resolved half-float frames in `--hdr` mode checks for invalid values. Omit this flag for timings. The test-only rig can also be dressed with `light`, `full`, `market`, `long` or `fine` loads. These are stress cases over the real models. Some exceed the ordinary packing rules. The separate kitchen trip uses the normal controls.

Camera call order, cut winding, guest and traveller hooks are in [integration](INTEGRATION.md). Each guest has a separate mesh, material and pile. The original credited surfaces and compressed shapes are retained in the repository.
