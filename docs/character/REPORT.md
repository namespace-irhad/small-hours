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
python3 art/character/palms.py --sculpt /tmp/right-hand.ply --other /tmp/left-hand.ply
node scripts/character/hold.mjs 60 empty
python3 scripts/character/route.py ../table-trip --hdr
```

The dense canvas panels and two hands of 2,394,537 vertices each are generated outside the game. The two hand tiles are now 768 × 768 each. The game samples them using the bind side and retains the original square UV frame for the relief. The paintings are procedural and work in bind millimetres. The diffuse maps use sRGB. The other maps are linear with tangent X and Y in RG, roughness in B and, on the hands, a thickness cue for transmitted light in A. Only the bakes and the deformed game meshes are submitted. A raw read of the scene and resolved half-float frames in `--hdr` mode checks for invalid values. Omit this flag for timings. The test-only rig can also be dressed with `light`, `full`, `market`, `long` or `fine` loads. These are stress cases over the real models. Some exceed the ordinary packing rules. The separate kitchen trip uses the normal controls.

Camera call order, cut winding, guest and traveller hooks are in [integration](INTEGRATION.md). Each guest has a separate mesh, material and pile. The original credited surfaces and compressed shapes are retained in the repository.

## A carried grip and a moving inspection

The shoulder tape now has a padded bearing for four fingers. The rest of the loop still runs over the right shoulder. When a wall pushes the knot behind his elbow he lets go. During Tab both hands rotate with the knot instead of snapping to its final facing. A lowered side wall and eye preserve the crouch. A held movement key keeps the support with the actor. Moving the pointer, clicking and putting an object down still use the original packing grid and rule times.

The rig probes need Node 24. They use actual geometry, skinning and rules. They set a starting point and a purse directly. The table trip above is the ordinary control check. The second and third CLI arguments select cases and aspect ratios. Each run prints JSON lines for retention or comparison.

```sh
node scripts/character/inspection.mjs 60 rug,table,wall,reverse,crouch,walk
node scripts/character/inspection.mjs 30,60,120 low,stop,fish 4/3,16/9,21/9
```

Grip distances are in mm from the actual skinned fingers to the nearest roll segment. Positive means air. Negative means overlap. The thumb bears against the cloth below the roll. The separate panel check uses its nearest triangle in the pressure patch. The visibility and protrusion check uses 384 radial planes, 0.5 mm height samples and one vertex in nine on each model. Vertices above a free edge are counted separately in the section routine. This is a leak detector, not a proof of continuous collision. The shoulders are compared with the resting anchors, including the previous frame's tuck. The limits in the script are regression tolerances for this particular 20 cm skeleton.

At 60 Hz on the rug the new tape had no finger deeper than 0.10 mm into the roll and the largest gap amongst the four fingers was 0.16 mm. The wrist deviated 3.74° sideways. On the forward table pose the spread left and right wrists deviated 15.62° and 17.42° sideways. The thumbs touched the panel within 0.1 mm. An approach to the north wall from 45 mm off it in either direction had no sampled wall crossing. Bending underneath a full load is still a more difficult transfer than the final hold. The crouched shoulder peak was 16.72 mm from the rest anchor in this pass.


## How a piece comes out

The hand search and signed surface queries come from the original game. The search now runs at authoring time for common packed poses. Store the selected wrist, bearing direction, phalanx curl and thumb in the item's coordinates. If the mesh dimensions or placement differ, fall back to the ordinary bounded reach. The other owner of the same action, the world grasp planner, stays out of the way during a fitted inspection. The rules still take a piece at 30% and release it at 86%. These values can lead interpolated animation time by one 120 Hz tick.

Regenerate the fits on Node 24. Use a separate output path to experiment. The last argument of the probe is a skin vertex stride. Set it to 1 for a full vertex check. Add `--frames` to write per-frame distances to standard error. The fitting-room page also supports a real take at increasing phases.

```sh
node art/character/purchase.mjs assets/character/grips.json
node scripts/character/exchange.mjs 60 table,egg,cheese,crust,table:low,table:close,table:cancel 13
python3 scripts/character/stage.py ../fitting.html ../lift --load table --take .23 .4 .53 --views palms eye
```

The hand probe uses signed distance to the original food triangles, at the actual drawn scale. A soft pad can compress slightly. The scan counts vertices more than 0.5 mm inside and records the deepest vertex separately. The cuff probe uses the rolled edge as a chain of capsules. `thumbGap` and `indexGap` measure the closest point per digit, reported as an absolute distance over the loaded interval. `restMM` compares the final object origin to the rules. Pairs in the JSON give the peak and the action phase. The earliest inspection without the fitted release reached 18.6 mm inside the loaf. The new action has been checked in the fitting room from above and in the player's view at grip, lift and release.

At the first combined pass, 60 Hz and every ninth vertex, the standing table lift stayed within 0.21 mm on the left and 0.41 mm on the right. No sampled skin was more than 0.5 mm inside the loaf. The cuffs had at least 2.18 mm of separation from the binding and the item reached its game position. A deep crouch still reached 1.29 mm of overlap on the right. Closing at 18% of the take moved the right wrist to 40.11° of sideways bend. A single crust also had a 1.47 mm thumb gap. These are identified limitations of this pass.

## Working clothes and the drawcord

The shirt, waist facing, wool, neck cloth and cord use one original pattern on the existing weighted figure. The back yoke aligns to the shoulders. The cross-body tape polishes the right shoulder. The hem repeats the brick stripe on the rolled cuffs and the sack. The dyed patches and bar tacks around the knees remain separate parts of the same skinned draw. The belt sits behind the two old turns of rope and leaves both hook positions intact.

`art/character/coat.py` bakes 17,694,720 samples across the seven pieces of the 1536 × 1280 atlas. It reduces tangent normals and folds the variance into the roughness channel. The two maps total 1,141,096 compressed bytes. The previous temporary shirt maps are unused. `src/character/wardrobe.js` keeps the cut, anatomical offsets and shading in bind millimetres. `trimmings.js` fits the leather behind the rope. `turnshoes.js` contains the shoe last, sole, shaft, tread edges, lace and stitches.

The closing cord has sixteen small real openings in the canvas. The two faces of each eye meet in the dark throat. The outer edges follow the same vertices that the cuffs deform. View it under the stage light with the `lacing` and `throat` cameras. Regenerate the maps with the same Python environment as the sleeves.

```sh
python3 art/character/coat.py
python3 art/character/canvas.py
node scripts/build.cjs scripts/character/stage.js scripts/character/stage.html ../fitting.html
python3 scripts/character/stage.py ../fitting.html ../angles --views front side rear face boots heel
python3 scripts/character/stage.py ../fitting.html ../lacing --open --views lacing throat
```

### Taking a loaf, a needle or a watch

The second fit uses the side of the bread under each palm. The thumb is above the slope and the fingertips curl underneath. The hands stay clear of the camera on release. For thinner pieces, `art/character/precision.mjs` searches oppositions of index and thumb using the game’s finger transforms and the skinned surface in `skin-points.mjs`. It checks the backs of curled fingers too. Touching the plane under an item cannot satisfy this grip. For each of the 21 House pieces `stock.mjs` samples the real packing grid alone and with company. The resulting 97 orientations and 103 hands occupy 33,276 bytes of JSON. These samples are authoring inputs. Other poses, sizes and food still use the ordinary reach.

At 60 Hz, every third vertex, before the final narrowing of the cuffs, the revised standing lift had 0.45 mm peak overlap on the left and 0.18 mm on the right. The closest binding sample was 0.67 mm outside the loaf. Peak wrist deviations were 17.56° and 19.66°. The low lift reached the same peak skin depths. On the watch, refitting against the nail side reduced the largest sampled overlap from 2.02 to 0.26 mm. Earlier checks sampled every seventh vertex of the thin pieces. The needle's thumb and index were each within 0.07 mm.

Closing early while taking something is harder. Separate the camera from the last part of the physical fold. Keep the end of the lift clear of the binding, then drop the tape. The original House also reserves the spot beside the dropped piece during the turn. The early-close binding clears the loaf, although the resting wrists still reach 34.66° and 31.24° sideways. The laid fish is a particularly long load. Its last test reached 1.28 mm peak skin overlap and 0.79 mm at the binding. These results are per-pose samples with skinned vertices and roll segments, not exhaustive clearance guarantees.

### The face in profile

Reusing the two 28-edge eye boundaries preserves the lids, weights and original texture budget. The irises are now on forward-facing curved surfaces. A near glance converges the gaze slightly. A startle lifts the brows, tightens the mouth and delays the return of his half-smile. The brow and the skin come up together. The combed tips follow the head with a small lag, leaving the brow roots fixed. The broken right brow follows the mark on the skin. Both cheek colour and relief are editable in `art/character/portrait.py`. The brass pin follows the actual rolled fabric between the chest and the neck. It shares the coat atlas and the scarf draw.

```sh
python3 art/character/portrait.py
python3 scripts/character/stage.py ../fitting.html ../portrait --views face profile pin
python3 scripts/character/stage.py ../fitting.html ../closure --views blink --advance 152
```

### Release pass

[In the kitchen](frames/loaf-hold.jpg), after the three-piece trip and click. This frame precedes the final recut of the cuffs. The same 78,552,267-byte development page took the loaf out, returned to the original orientation, threw a crumb, set the bag down and recovered the two crusts. The packed frame submitted 176 calls and 2,115,224 triangles. Stow, packed, lift and set-down gave zero non-finite values in the two HDR targets. The extra clothing geometry is a cost, particularly on the nearest actor.

At release both sleeve openings intersected skin. The recut aligns the layers with the elbow-to-wrist axis. In a later fitting-room view at 44% the openings were clean. The radial projection in `scripts/character/wrists.js` tests vertices 10.2–17.7 mm up the arm. In the standing and early-close table lifts at 60 Hz the outer cuff stayed at least 0.75 mm over the tested skin, with no missed rays. The left cuff still pushed just over 1 mm through the visible binding at the start of the lift. Added another 1.9 mm of fold on that side. Use `node scripts/character/exchange.mjs 60 table,table:close 13 --cuffs` to include that radial test. This metric excludes the bare wrist and does not measure inside contact.

## Handoff

The last gameplay change is `437dab8`. These are existing captures from the closest verified builds. No new render was made for handoff.

| [Kitchen inspection](frames/bread-grip.jpg) | [Loaf transfer](frames/loaf-hold.jpg) | [Joined visitor](frames/peer-sling.jpg) |
| --- | --- | --- |
| ![The three pieces in the stitched bag](frames/bread-grip.jpg) | ![The thief lifting the loaf](frames/loaf-hold.jpg) | ![The guest on the rug with the woven sling](frames/peer-sling.jpg) |

The kitchen pair comes from the trip described above, before the cuff recut. The later peer frame uses Character `e8b63ec`, Hearth `1f9baee`, Adventures `543eff0` and Motion `96d3d88`. Two separate clients joined on the rug. It predates the indigo outfit, final eye surfaces, resting hand fix and precision grips. Use the [first matched comparison](frames/peer-first-fit.jpg) and [original visitor](frames/peer-before.jpg) to isolate the first character change from sibling changes.

The current draft still switches between the worn and grounded cloth. A separate experiment improved continuity while standing but clipped the shin during a crouch. It is excluded. A quick close, long fish or deep crouch can strain a wrist, offset the shoulder or give small overlaps. The last assembled arm test is recorded in [integration](INTEGRATION.md). The latest sibling heads, complete rates and aspect matrix, every adventure and a final performance distribution remain unverified. Draw counts and file sizes describe those captures only. The room retains its existing light, atmosphere, bloom and grading. No new night HDRI, reflection pass, weather or steam demo is included. Further distance optimization remains open.
