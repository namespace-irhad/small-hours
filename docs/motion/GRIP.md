# The hand, the hem and the coin

This is the first contact pass on the original skin and sack. [Baseline](BASELINE.md) · [Movement study](BIOMECHANICS.md) · [Calls and coordinates](CONTRACT.md)

## Same traveller, same speed

In both rows, 2.54 seconds into a 60 Hz take. Front, right profile, back. The body uses the motion of the same game instance for all three cameras. The right profile leaves the legs visible when the sack is full.

![Empty walk](stills/prowl-after.jpg)
![Loaded walk](stills/full-after.jpg)

At 0.210 m/s the same 86 mm step gives 2.44 steps per second and 172 mm per stride. At irregular intervals in the controlled pair, both walks retained those values. With the full sack the median clearance between foot capsules widened from 24.37 to 26.45 mm. Double support occupied 9.34% of the steady interval, up from 6.16%. There was no flight. The load also changes which arm swings. The left hand takes the folded lip, the trunk counters the downward pull and the unoccupied hand continues to swing. Under normal rules, carrying 21 spaces of food slows the thief as well. Use `packed` to see that case.

Same-patch movement divided by the 80.3 mm leg length reached 0.391% empty and 0.395% loaded in the irregular pair. Movement under load at the bearing surface reached 0.137% and 0.139%. Neither foot penetrated the boards in these samples. Limits are 0.6%, 0.4% and 0.5%, respectively. The [original 60 Hz pair](BASELINE.md) reached 0.903% slip and 2.03% penetration. The comprehensive rate comparison belongs to the final inspection.

At 2.193 s in `slip` he turns his shoulder back and sinks with the bag. The fingers open before the elbow comes forward again. The next step is free.

![Lowering the loaded sack](stills/lower.jpg)

The left hand follows a point on the actual seam. With a full sack in `loaded`, the maximum distance from that sample to the nearest pad fell from 50.3 mm to 1.84 mm at 60 Hz. The check starts after he takes the weight, ends as the hand lets go and allows 3 mm for a gathered fold. A pass here cannot certify the interior of billowing cloth or tension in individual stitches.

## Picking up a coin

The rules start the operation and own its duration. The hands plan wrist and finger targets, including the rotation and travel of the existing coin. A small step creates room for a knee, then the torso folds, with the shoulder changing sides as the coin goes into the mouth of the sack. Once the new chest and knees are known, two fixed-length links per arm close the grip in the same frame. This order also lets another player see the reach from behind.

- [Wrist and fingertip keys](../../src/hands/token.js) place the thumb first. Then the last two fingers hook over the rim. Angles are radians, key translations are millimetres.
- [Forearm and upper arm](../../src/hands/elbow.js) transport the hinge between solutions, share roll and keep the wrist within reach. Actual bend and twist are checked from bone transforms.
- [Sack support](../../src/hands/bearing.js) samples the same rim used by the drawn cloth. The shoulder and forearm have to clear the thigh again during the 0.36 s follow-through.
- [Kneeling](../../src/figure/reaching.js) uses the wrist targets to solve how far to come forward. The head follows the spine with room to see down the arms. Only the render position follows part of that advance. [Translation limits](../../src/figure/sight.js) keep it off walls, damp interruptions and leave aim and input untouched.

Contact at 1.36 s with the near edge of the coin within easy reach, then with the centre 115 mm away. Compare the [old shoulder stretch](stills/coin-before.jpg).

![Near coin](stills/coin-after.jpg)
![Far coin](stills/coin-long.jpg)

In the built game, a tap of **E** reached the rules at the first update. At 33.3% of the action the shoulder midpoint error was 5.18 mm, down from 55.94 mm. Both hands touched, the right stayed on the rim, then the coin entered the sack and appeared in the inventory. Compare the [original lift](stills/lift-coin-before.jpg).

![Lift through the player's eyes](stills/lift-coin-after.jpg)
![Just before the right hand opens](stills/stow-coin.jpg)

## Inspection at the grip milestone

Eight dense takes, 30 and 60 Hz, 1,445 poses including `slip`. The table gives maxima at 60 Hz in millimetres, rounded. Shoulder error is the distance between the actual arm midpoint and the bind midpoint transformed by the shirt. The two pad columns give distances to the first and second nearest separate hand regions during lift. Penetration is measured separately over the wider handling interval.

| Take | Shoulder | Nearest | Second | Into object | Through board | Extra view travel |
|---|---:|---:|---:|---:|---:|---:|
| Standing, 69 mm | 6.80 | 0.043 | 0.319 | 0.276 | 0.0054 | 23.1 |
| Crouched, 71 mm | 5.73 | 0.044 | 0.318 | 0.990 | 0.0067 | 32.6 |
| Far, 115 mm | 6.86 | 0.043 | 0.319 | 0.276 | 0.0054 | 56.1 |
| Limit | 16 | 2 | 3 | 1 | 0.5 | 61 |

**Pass for these takes.** The original standing take reached 61.3 mm at the shoulder, 1.97 mm at the second pad and 1.42 mm through the board. There is little spare room at the coin edge in the crouched case. [Checks](../../scripts/motion/touch.js) sample the deformed hand against the game's local signed distance field. These numbers include the approximation in that field. A sub-millimetre figure is useful for comparing poses, with no claim about physical skin compression.

In the first render, an upright camera saw the inside of the shirt. The first correction cleared it but travelled 36 mm on a short pickup. A second correction anticipates the lean, uses the distance to the coin and eases back earlier. Peak additional speed and acceleration for the ordinary standing pick are 0.156 m/s and 2.34 m/s². Across the eight takes the maxima were 0.314 m/s and 3.80 m/s². Of 54 rays from the eye to the centre of the coin, **zero** hit the shirt in front of it. The rays sample every fourth frame during contact and stow. Some of the rim may still be obscured. Comfort on a player's display requires human playtesting.

**Failures corrected during review.** The first long reach grazed the boards at the rear knee. Raising the pelvis slightly and preserving room for the trailing foot left 2.66 mm. The 30 Hz release brushed the thigh proxy by 1.17 mm. Bringing the wrist around it removed that outlier. No new input, inventory rule, camera rotation or noise event is involved.

**Outside this pass.** Other held goods, a moving pull, interrupted gestures and an independently changed skin require separate checks. These numbers apply to the original Small Hours assets on the motion branch.

```sh
node --test scripts/motion/thief-arms.test.js
node scripts/motion/inspect.mjs --clips slip,coin,lowCoin,farCoin --rates 30,60 --dense --all
node scripts/motion/inspect.mjs --clips prowl,loaded,laden --rates jitter --all
npm run build
CHROMIUM=/usr/bin/chromium SWIFTSHADER=1 node scripts/motion/coin.cjs Small-Hours.html /tmp/coin
```
