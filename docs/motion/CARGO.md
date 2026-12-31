# A hand under the bowl

The player already chooses between lifting the whole pie and removing the lid by how long they press E. Both actions begin with the same fold. A tap brings both wrists around the near side of the dish. Holding E lets the left hand take weight on the wall of the dish while the right shoulder advances over the knee. The right thumb releases first, then the fingers, then the wrist follows the parting lid. [Proportions and support](BIOMECHANICS.md) · [Sack and coin](GRIP.md)

## Original and revised

Same pie, seed 18, 120 mm approach, 60 Hz. Front, right profile and rear at the clink. The hand touched before this work, but pulling the shoulder all the way forward stretched the sleeve and left a hole at the back of the shirt. The new reach comes from the legs, hips, chest and collar. The shoulder figure below measures displacement from the shirt. Arm length is fixed in both versions.

![Removing the lid on the original rig](stills/lid-before.jpg)
![Removing the lid after the stance and shoulder correction](stills/lid-after.jpg)

The built game also accepted the held key. At 30.36% of the lid action, the hand met the knob, the event stream reported a clink and the dish was still on the plank. After release the lid landed on the right and the bag was empty. This is an in-game frame from the stance pass, before the final 3 mm adjustment to rising hip travel and finger clearance.

![The clink seen through the player's own camera](stills/clink.jpg)

The lower hand stays under the bowl until it takes weight on the boards. Keep following the top edge in profile as the elbow opens. The hands move away if the player starts something else, moves out of reach or goes over a drop.

![Following the bowl down at 3.363 seconds](stills/placing.jpg)

## Measurement

The control uses the production rigs from `d12b0b2`, the same original meshes and the same read-only witnesses on both sides. Maxima at 60 Hz. The bowl take reverses, the pot turns far enough to lean and the covered pie turns slowly. The last take lifts just the lid. One leg length (L) is 80.3 mm.

| Take | Socket error before → after, mm | Peak hand depth before → after, mm | Object speed before → after, L/s |
| --- | ---: | ---: | ---: |
| Bowl | 51.6 → 7.24 | 1.20 → 0.38 | 32.6 → 3.95 |
| Pot | 32.9 → 7.04 | 14.9 → 0.92 | 32.8 → 4.05 |
| Covered pie | 73.4 → 6.48 | 3.66 → 0.47 | 22.5 → 2.92 |
| Lid | 91.6 → 5.40 | 16.0 → 0.20 | Base stays still |

The old speed spikes occurred **one tick after** the held flag changed. Interpolation had delivered only part of the displacement on the first tick. The remaining error was carried into the next pose, producing a 44 mm jump on the pot. The replacement starts its 0.42 s arc at the last visible transform and interpolates towards the moving target. The simulation still owns pickup, spills, sound, position and release.

The pot has its own rotating child. Measure against that child's current transform. On the pie, measure the knob and the lower body separately even after the lid changes parent. Sample all finger vertices every grip frame, and the full deformed head, clothes, legs and sleeves every sixth handling sample. Report distances to the mesh field. A low nearest distance alone can come from fingers that go right through the wall, so count depth too.

**PASS** on the four takes at 30 Hz, 60 Hz and a repeating mix of 24, 90, 60, 120, 30 and 75 Hz. 2,372 poses and 65 visible plants. Zero recorded threshold violations in these twelve cases.

| Test | Limit | Worst result |
| --- | ---: | ---: |
| Nearest / next hand region under load | 2 / 3 mm | 0.605 / 0.642 mm |
| Nearest region during put-down | 2 mm | 0.323 mm |
| Knob first / second region | 1.5 / 2 mm | 0.124 / 0.489 mm |
| Bracing palm at the clink | 1.5 mm | 0.031 mm |
| Penetration of the hand | 1 mm | 0.924 mm, left ring finger on the pot at 3.83 s |
| Head penetration | 0.6 mm | 0 mm |
| Peak dish speed / single switch displacement | 7.5 L/s / 0.22 L | 4.05 L/s / 0.115 L |
| Same sole patch displacement / under load | 0.60% / 0.40% L | 0.479% / 0.156% L |
| Sole below boards | 0.50% L | 0% L |
| Static mass projection outside the support polygon | 0.12 L | 0.107 L |
| Wrist flexion / deviation | 60° / 35° | 53.54° / 31.54° |
| 98th-percentile collar length relative to rest | 1.85 | 1.788 |

The first three-angle pass caught a pinched neck and a knee in the pie that were invisible from the eye. The 98th-percentile edge at the pot reached 2.03 times resting length. Kept the head on a cervical arc through recovery and drew the foot back before taking the knob. Count only unique edges of at least 1 mm on the hood from 136 to 173 mm in bind height. The **single longest edge still doubles** for an instant on the lid reach. The contact checks allow small errors. The hood follows weighted bone transforms. At the pie the lid can fill much of the field of view while looking down. The extra reach translation reached 36.1 mm here, with no extra rotation.

**Untested here** are every possible approach angle, stacked goods, inherited custom cloth, drops during a lift and hardware frame rate. Dragging uses a separate grip. The lid contact window runs from 29.2% to 46.3% of its action. The handle is beyond the arm span later in the arc and the hand deliberately opens.

## Replay

```sh
node scripts/motion/inspect.mjs --clips crock,pot,pie,cover --rates 30,60,jitter --dense
node --test scripts/motion/cargo.test.js
npm run build
node scripts/motion/coin.cjs Small-Hours.html /tmp/pie --take=pie
node scripts/motion/coin.cjs Small-Hours.html /tmp/lid --take=cover
```

Use `CHROMIUM=/path/to/chromium SWIFTSHADER=1` before the visual command for the software path. It enters the built game with a fixed seed, places the player beside the real item, presses E and runs complete steps, skipping only the final GPU draw between captures. Edit `src/hands/grip-keys.js` for local wrist transforms and all five finger curls. `src/hands/dish.js` controls the approach and release and `src/figure/carrying.js` drives the preparatory step and body.
