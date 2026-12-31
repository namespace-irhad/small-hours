# By the fire

The first look should read even from the floor. A small flinch interrupts his breath, his eyes open and the chin comes up behind them. His weight shifts off the working side as the fist comes to his face. The first two frames below are the same player view at 1.958 s of capture in the built HTML before and after that change. The camera position and rules clock are identical.

![Original lift at the fireplace](stills/lift-before.jpg)
![Lift after shifting back onto his seated hip](stills/lift-after.jpg)

At 4.53 s of the **hearth** take, the off hand braces on his knee and the reaching fingers spread over the flagstone. Compare the side view at the fingertips and the back view at the shoulder. The stage cuts away the arch above the fire and uses simple proxies for the seat and board. All three cameras see the same skinned game model.

![Original heel of the hand and fingers striking through the stone](stills/hearth-before.jpg)
![Revised shoulders, elbow bend and fingertip pressure](stills/hearth-after.jpg)

In **underneath**, the thief runs at the hover. The palm first clears the table edge, then sweeps under it at 7.92 s.

![An arm reaching underneath the board](stills/under-table.jpg)

## Timing and support

The [bind survey and rationale](BIOMECHANICS.md#seated-support-before-the-reach) describe this particular seated rig. The belly reacts first, with ribs, jaw and chin following on separate springs. The breathing cycle, silence between snores and alert transitions still come from the original rules. The first waking look has a short protected interval before he can blink. The stool and both feet remain planted throughout. A single rigid lower bone means no separate knee or ankle angles. There are zero steps and zero flight time.

The spine takes the bend lower down for the long reach. The working collar advances while the other palm bears on the trousers. The two-bone arm searches the elbow arc for room around the knee and table, spreading the twist across each link. A different curl for each digit controls palm pressure and lets the tips close under the thief once the floor is clear. [Pose solver](../../src/monster/pose.js) · [Elbow and wrist](../../src/monster/elbow.js) · [Edge trajectory](../../src/monster/edge.js)

The existing `loadMonster()` accepts optional `{ motion }` controls. See [motion.js](../../src/monster/motion.js) for the defaults and ranges. `slump` and `lift` are degrees. `response` multiplies reaction times, `expansion` the breath amplitude, `brace` the shoulder advance and `spread` the opening of the fingers. The report below uses defaults. Extreme edits can break contact.

## What changed

Selected 60 Hz measurements against d12b0b2. The probe follows the deformed mesh. Negative clearances mean penetration. The first row measures the fraction of the eye cue obscured by blinking.

| Observation | Original | Revised |
|---|---:|---:|
| First look, wake | 0.848 | 0 |
| Left / right forefoot gap | 12.89 / 12.52 mm | 0.15 / 0.18 mm |
| Minimum seat gap | −16.95 mm | −3.38 mm |
| Right-side carry, lowest skin over floor | −116.87 mm | +1.41 mm |
| Grab between the knees, gap at slap | −71.3 mm | −0.34 mm |
| Board take, clearance from solid wood | −35.0 mm | +2.10 mm |
| Board take, peak wrist bend | 89.7° | 49.7° |
| Hearth, maximum segment length error | 17.0 mm | <0.001 mm |
| Hearth, first catch vs interpolated palm | 69.2 mm | 4.31 mm |

The **game** capture has a different noise cue from the stage. Seed 18, player at (−0.43, 0, −1.28), yaw −2.32, pitch 0.64, one loud sound at 1.533 s. In both builds he was awake at 2.217 s and hovering at 4.983 s. Slap and capture occurred on the same updates. At the first visible catch the palm was 62.81 then 13.88 mm from the displayed target. During the lift the angle from camera axis to his head fell from 37.46° to 16.94°. These captures preceded the final correction to the held eyeline and the adjustments for high grabs and knees.

![View from the floor just before the strike](stills/hover.jpg)

## Acceptance

**PASS** for the sampled defaults. 68 combinations, 38,235 posed frames and 61 impacts. The first batch found one right upper arm at −4.01 mm on the knee at 4.342 s, 120 Hz. A further 8 mm of shoulder lead between the knees cleared the contact. Rechecked the affected central takes. Retained the other measurements.

| Check | Acceptance | Observed |
|---|---|---|
| Planted slip / gaps | ≤0.2 mm / −1.5 to +2 mm | 0 / +0.15 to +0.18 mm |
| Seat / trouser knee | ≥−6 / ≥−3 mm | −3.38 / −2.71 mm |
| Palm at rest | −3 to +4 mm | −0.51 to +3.38 mm |
| Ground / hearth lip / tabletop | ≥−1.5 / ≥−2 / ≥−2 mm | −0.67 / +5.93 / +1.89 mm |
| Skin at slap | −2 to +6 mm | −0.67 to +5.65 mm |
| Impact / carry marker | ≤15 / ≤36 mm | 5.50 / 28.0 mm |
| Shoulder / elbow | ≤165° / 3–150° | 116.4° / 39.0–144.0° |
| Wrist / lateral / upper twist / forearm roll | ≤60 / 35 / 110 / 110° | 58.9 / 34.5 / 74.3 / 68.0° |
| Arm to head / trunk / other forearm capsules | ≥0 mm | 55 / 248 / 384 mm |
| Mass projection beyond supports | ≤0.002 arm lengths | 0 |
| Peak mass / head / wrist speed | ≤0.85 / 1.8 / 4.5 arm lengths/s | 0.448 / 1.383 / 4.185 |
| Head / trunk / upper arm / hand rotation | ≤270 / 150 / 530 / 470°/s | 231 / 130 / 472 / 408°/s |
| Quiet head speed / breath seam | ≤0.08 / 0.025 arm lengths/s | 0.029 / 0.0004 |
| First blink loss / held face aim | ≤0.20 / 26° | 0 / 12.93° |

The hips-to-chest line ranged from −1.7° to 35.8° forward. Estimated mass height ranged from 0.779 to 0.898 m, using fixed lower-body landmarks and a seat-plus-feet support hull. Each arm measures 1.023 m. At the ground, −0.67 mm is about 0.066% of that length. Median of the regular Node take averages was 0.092 ms per rig update on this machine, with a 0.333 ms maximum average. This excludes drawing, instrumentation and game logic.

**Exceptions.** The impact comparison uses the raw slap or pat in a second simulation with the same inputs. Display interpolation also moves event coordinates. The displayed hand mark can still be 25.04 mm away at impact. Following the unmodified preparatory mark everywhere would fail clearance. In the sweep the visual hand goes over the lip, up to 626 mm from the temporary hover target at 5.475 s. In the drop the target can move at 11.7 arm lengths/s. The visual hand leaves the edge earlier. Neither changes when or where the rules hit. The deliberate cut to the kitchen resets velocity history. The largest measured head change at that cut was 43.7 mm.

**Untested.** The knee test projects vertically inside a patch of the breeches. It cannot resolve folds or all grazing angles. The rig has no cloth dynamics. The board clearance probe uses its solid box plus the real upper surface at impact. Finger-to-finger intersections, every possible escape direction, all camera angles during high catches and physical GPU performance remain unverified.

## Replay

```sh
node --test scripts/motion/sleeper.test.js
node scripts/motion/inspect.mjs --clips doze,stir,wake,behind,embers --rates 60,jitter --fail
node scripts/motion/inspect.mjs --clips hearth,right,knees,spill --rates 60 --dense --fail
node scripts/motion/inspect.mjs --clips hearth,right,knees,spill --rates 24,120,jitter,hitch --fail
node scripts/motion/inspect.mjs --clips board,underneath,diagonal,step,aside,corner --rates 24,60,120,jitter,hitch --fail
node scripts/motion/inspect.mjs --clips wake,hearth,board,underneath --rates 30,paused --fail
npm run build
CHROMIUM=/usr/bin/chromium SWIFTSHADER=1 node scripts/motion/fireside.cjs Small-Hours.html /tmp/fire
```

The dense pass follows all arm skin vertices during reaches and every sixth frame at rest. Regular runs use a spatial subset. Foot drift and seat are checked every ninth frame. [All thresholds and measurement channels](../../scripts/motion/sleep-check.mjs) · [Mesh sampling](../../scripts/motion/seated.js) · [Rule-driven takes](../../scripts/motion/sleeper-clips.js).
