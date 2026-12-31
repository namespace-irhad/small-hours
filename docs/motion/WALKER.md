# The lantern walker

## Ground contact and transfer

At the same 4.717 s in the controlled corner, the bare foot clears the wrapped ankle. View the contact from front, side and back. These are the original textured game meshes on the inspection floor.

![Original crossing step](stills/corner-before.jpg)
![Revised crossing step](stills/corner-after.jpg)

The leg chain measures 1.06043 m. The foot planner in [gait.js](../../src/walker/gait.js) uses the next support period and the simulation's remaining braking distance. The outward arc accounts for both heels and the forefoot. The true supporting heel or ball stays locked. The swing leg uses a temporary hip and knee rotation over the two-bone solution, with both rotations easing out before landing. A separate spring on each heel lets a knee travel forward. The final reach check can release the heel about the ball if ankle flexion gets too large. Placement clears old contacts, resets the springs and restarts the independent random sequences for gaze and foot placement.

The pelvis gives under the incoming foot. The wrapped side yields slightly farther. Counter-rotation is visible in the opposing yaw of hips and shoulders. The three neck bones cancel part of the vertical and lateral gait cycle without changing the requested head orientation. The game still owns the path, hearing, speed, direction, catches and destination. The walker's drawn footfalls drive the existing sound effect. Their timing can change. The 64 s house take has 48 drawn footfalls, originally 47. Neither set is a thief noise event.

Use the existing `loadWalker(options)` or `makeBody(mesh, options)`. Their optional `motion` field takes the controls in [stride.js](../../src/walker/stride.js). The gait gains default to 1. A longer period covers more distance at the same game speed. Width measures the track of the balls of the feet. `kneeLead` controls the FK contribution, `roll` the heel release and `yield` the dip after landing. Width and period are bounded. The time factor scales with the square root of the leg-length ratio. The sole profile and attached geometry are specific to this character.

## Measured movement

Steady windows use 2.20–8.25 s of `patrol` and 2.90–7.90 s of `hurry`. Each row uses 60 Hz. The cadence is the number of observed intervals divided by their total time. Interval lengths follow the actual path. The yaw value is the correlation of pelvis and chest rotations about the route heading.

| Take | Speed m/s | Steps/s | Step / stride m | Mean lean | Both feet down | Flight | Mass range | Yaw |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Patrol | 0.45 | 1.053 | 0.428 / 0.854 | 3.74° | 33.6% | 0 ms | 37 mm | −0.83 |
| Hurry | 0.75 | 1.417 | 0.529 / 1.060 | 5.85° | 28.0% | 0 ms | 42 mm | −0.80 |

Vertical skull speed at patrol fell from 0.097 to 0.034 m/s RMS. Pelvis speed went from 0.096 to 0.085 m/s. In the hurry, skull speed fell from 0.215 to 0.049 m/s and pelvis speed from 0.217 to 0.131 m/s. The revised head remains mobile. These values describe the giant in the world. The player's camera receives no new offset.

### Reproduce the support checks

```sh
node --test scripts/motion/*.test.js
node scripts/motion/inspect.mjs --clips patrol,hurry --all
node scripts/motion/inspect.mjs --clips patrol,hurry,bend,pivot,weave,hesitate,listen,peer,reach,snatch,jar,house --rates 24,30,60,120,jitter,hitch,paused --json > /tmp/contacts.ndjson
```

At the first lower-body checkpoint this matrix covered **82,636 frames in 84 cases**. Normalized values are percentages of leg length. The tighter bearing check tracks vertices within 0.04% L of the lowest surface. The broader patch and other definitions are unchanged from the [baseline](BASELINE.md).

| Screen | Threshold | Worst case | Result |
|---|---:|---|---|
| Planned drift | ≤ 0.001% L | 0 | Pass |
| Bearing patch slip | ≤ 0.10% L | 0.0257%, wrapped, house 60 Hz, 52.55 s | Pass |
| Broader sole patch slip | ≤ 0.30% L | 0.2255%, wrapped, house 24 Hz, 53.75 s | Pass |
| Penetration | ≤ 0.20% L | 0 in the sampled soles | Pass |
| Float | ≤ 0.40% L | 0.0281%, bare, corner jitter, 8.764 s | Pass |
| Leg capsule gap | ≥ 0 | +0.3303%, S turn 120 Hz, 2.583 s | Pass |
| Ankle flexion | ≤ 32° | 31.28°, left, house 120 Hz, 23.908 s | Pass |
| Knee flexion | ≤ 145° | 131°, right, reach 120 Hz, 3.700 s | Pass |
| Foot speed at switch | ≤ 2.8 L/s | 0.644 L/s, left, S turn hitch, 6.558 s | Pass |
| Projected centre beyond support | ≤ 0.29 L moving | 0.186 L, S turn 60 Hz, 4.233 s | Pass |

The raw broader patch metric includes the soft wrap rolling out of load. It is close to the original figure of 0.225%. The bearing metric improved on patrol from 0.102% to 0.024% L. Neither measure describes the decorative frayed threads. The tests use the original walker's flat floor. Room props are present only in the house take. The matrix also exposes upper-body issues, including wire support, wrist bend and the free forearm's path past the knee. This checkpoint covers the legs only.

### Through the game

Run the normal build first. The optional browser check uses a locally installed Playwright and its Chromium. Set `CHROMIUM` to use another Chromium executable and `SWIFTSHADER=1` for software rendering. The script serves the single HTML over loopback only while checking it. The second argument is an optional capture directory.

```sh
npm run build
node scripts/motion/house.cjs Small-Hours.html /tmp/house-motion
```

The house test pumps the normal loading queue in manual mode, uses the existing title shortcut, follows the real simulation and checks two external views. It restores the player view and sends W through the actual keyboard listener. The measured response is in simulation updates. It does not establish display latency or GPU frame rate.

## Lantern, hands and listening

The original reach and the new one use the same front door intercept, 1.84 s into `catch`. Compare the supporting knee, palm and opposite elbow in the side view.

![Original catch](stills/catch-before.jpg)
![Catch after the arm and hand solve](stills/catch-after.jpg)

The lantern pivots on a 3.1 mm wire against the middle and ring fingers. The editable [grip](../../src/walker/lantern.js) specifies the contact relative to the palm, the angle of the wire and the fifteen finger segments. The hand is posed first. Moving the arm carries the hook. Gravity, the last velocity in m/s and the hinge move the cage below it. The fingers arrest relative travel at 0.26 rad. A low peer can ease the base onto a free spot on the floor. If there is no clear patch the hand keeps the lamp up. The flame, game light and reported light position use the same 176 mm offset.

![Grip during a second swipe](stills/grip.jpg)

[Elbow placement](../../src/walker/elbow.js) starts on the circle left by a rigid shoulder, elbow and wrist chain. It favours the authored bend plane, then steers clear of the torso, knees, head and nearby obstacles. The wrist is ahead of the elbow on a stop. A delayed swing at each knuckle makes the fingers finish a little later. The shoulder blade comes forward for a long reach. Near the floor the hand changes to the pressure poses in [fingers.js](../../src/walker/fingers.js), [reach.js](../../src/walker/reach.js) and [pressure.js](../../src/walker/pressure.js). Check a hold and the way out of it. The hand clears a real rim before moving to the board.

A listen starts with the eyes, then the head turns to lower one ear to the sound. The chest rises fractionally, stops and resumes breathing on release. A sustained sound can get one more check. During capture the face follows the rising hand continuously. Neither cue adds camera motion or new information about the thief.

![Listening at the pantry door in the built game](stills/pantry-after.jpg)
![View out of the closed hand during the lift](stills/held.jpg)

### Like-for-like samples

The measurements below are at 60 updates/s on d12b0b2 and the revised rig, with the same clips and gauges. A minimum gap below zero is inside the test shape. A support section is counted only if skin lies beneath the wire. A positive pad height is above the contact plane. The palm marker sits higher than the pads when the hand closes.

| Take and measurement | Original | Revised |
|---|---:|---:|
| House, largest wrist angle | 92.4° | 49.8° |
| House, maximum wire gap | 52.1 mm | 0.80 mm |
| House, fewest supported sections of seven | 0 | 4 |
| House, maximum flame discrepancy | 10.4 mm | <0.001 mm |
| House, maximum cage tilt | 82.8° | 16.9° |
| House, maximum cage angular speed | 571°/s | 187°/s |
| House, minimum lamp to room gap | −44.7 mm | +17.1 mm |
| Peer, maximum tin height during hold | 102 mm | 0.31 mm |
| Peer, hook displacement during hold | 34.2 mm | <0.001 mm |
| Left sound, worst ear alignment after 1.72 s | 43.9° | 33.1° |
| Catch, palm to mark at first grab | 12.2 mm | 4.61 mm |
| Catch, largest discrepancy during grip | 118 mm | 37.4 mm |
| Catch, lowest hand above floor | −10.1 mm | +0.18 mm |
| Catch, worst head direction error high in the lift | 60.6° | 13.6° |
| Glass, closest hand during seated hold | −32.7 mm | +0.82 mm |
| Table, closest hand during brace | −35.0 mm | +0.79 mm |

In the HTML, A crosses his path looking toward him. At the lock, Shift + D escapes. Continuing on course triggers pat, seize and caught. At 60 Hz both intercepts reach the mark on update 110. At 1.417 s of being held the measured angle from the face to the actual eye of the camera was 10.75°, then 7.17° at 2.10 s. These checks exercise the real rules, controls, camera and renderer after placing the actors at the front door. They do not time an unaided playthrough. The close hand screenshot comes from this check. The pantry screenshot uses the seed 18 observer camera at thief height.

```sh
node scripts/motion/inspect.mjs --clips catch,escape,glass,hark --rates 60 --all
node scripts/motion/inspect.mjs --clips walker --rates 24,30,60,120,jitter,hitch,paused --json > /tmp/walker.ndjson
node scripts/motion/encounter.cjs Small-Hours.html /tmp/encounter
```

### Interpreting the gauges

- The fingertip probe uses all hand vertices with more than 15% combined right hand and digit weights, about the actual posed bones. It measures the lowest point of each digit. During the peer, material within 1.5 mm of the ground gets an individual pin. The hold begins at 95% pose weight.
- The glass probe uses the measured radial profile in 5 mm rings, and a solid tabletop at 820 mm. It treats the inverted glass as full to catch entry into the hollow. `glassSeatMM` starts after 0.72 s and ends as the hand lifts. `glassGapMM` also catches the approach and withdrawal. `boardRestMM` is the minimum separation from wood during support. The fixture exercises the original drop without the player rocking the jar. The hand recovers the phase of the descent from the previous rendered height. `laggedMarkMM` records the distance to the previous mark. `propMM` uses the current contact surface. The hand intentionally departs from a straight interpolation between marks during transfer.
- The ear check measures horizontal error to the nearer ear, with a separate check that the side of the tilt matches the sound. The held-face estimate uses the direction to a point 130 mm above and 100 mm beyond the fist late in a grab. It uses the actual head normal, independent of the pupil movements. This is why the eye-to-camera measurement differs slightly.
- Twist angles use the bind elbow plane carried through the shortest rotation to the posed upper arm and forearm. The angular speed checks use the quaternion difference over actual frame time. The whole-skull clearance probe checks a capsule plus a separate nose. The sleeve and hand probes use nine points per segment against the room boxes, including the nine-piece open kitchen door. These are conservative warnings. They cannot certify skin clearance. The sleeve against the door was also sampled directly on the rendered skin.

### Upper body acceptance

The expanded run contains **96,765 poses and 884 step events**, 17 takes at seven update patterns, using the reduced sole sampling and 10 Hz wire settings. The figures include a targeted rerun of the four room-dependent takes after the last door clearance adjustment. The other 13 takes use no room probes. All declared walker channels stayed within their thresholds in this run. Use the JSON output to see every channel, including extrema and their times.

| Screen | Threshold | Worst observation | Result |
|---|---:|---|---|
| Shoulder elevation | ≤165° | 152.08°, missed swipe, jitter | Pass |
| Elbow bend | 3–150° | 7.25° to 143.13° | Pass |
| Upper arm / forearm axial turn | ≤110° | 103.11° / 104.48° | Pass |
| Wrist bend / sideways | ≤60° / 35° | 55.98°, 120 Hz house at 23.275 s / 34.91°, hitch snatch at 3.658 s | Pass |
| Hand movement / upper arm turn | ≤4.5 L/s, 530°/s | 2.41 L/s / 419.72°/s | Pass |
| Forearm to torso / leg | ≥0 | 0.86% L / 0.31% L | Pass |
| Arm to head | ≥0 | 1.47% L, escape, jitter | Pass |
| Room clearance, head / sleeves / hands | ≥−2 mm | +3.81 / −0.18 / +5.23 mm | Pass |
| Brace height, highest of five pads | −1.5 to +2.5 mm | +0.36 mm | Pass |
| Material slip during full brace | ≤1.5 mm | <0.001 mm | Pass |
| Hand above floor | ≥−1.5 mm | +0.17 mm | Pass |
| First catch / closed grip marker | ≤15 / 42 mm | 10.11 / 38.38 mm | Pass |
| Face to high grip direction | ≤25° | 14.03° | Pass |
| Ear direction / held breath change | ≤34° / 0.12 per s | 33.08° / 0.0129 per s | Pass |
| Jar / wood gap at any time | ≥−2 mm | −0.49 mm at 7.817 s release / +0.79 mm | Pass |
| Lamp to room / body | ≥−0.5 mm / 0 | +17.1 mm / +1.55% L | Pass |
| Wire gap / supported sections | −2 to +4 mm / ≥1 | +0.53 to +0.80 mm / ≥4 | Pass |
| Lamp speed / turn | ≤4.5 L/s, 400°/s | 2.00 L/s / 194.05°/s | Pass |
| Drift of planted tin | ≤1 mm | <0.001 mm | Pass |

The first expanded run **failed** at the kitchen door. Twelve wrist samples at 120 Hz peaked at 62.76°. Nine short-frame samples reached −0.32% L at the trunk and one 60 Hz sleeve sample reached −2.99 mm. Direct skin inspection at the sleeve warning gave about 3 mm of clearance. Increasing the wrist radius alone transferred pressure into the torso. The revised solve inclines the wrist when held wide and uses a small projection along the elbow arc, leaving the actual wire locked to the fingers.

**Untested here** are hair and robe self-collisions, every room seed, contact against the rocking glass after the thief starts pushing it and the GPU cost on a player's device. The probe models the moving lantern and torso with sampled surfaces or capsules. It cannot prove absence of all triangle intersections. The walker travels on level floors in the shipped game. Varying terrain, body scale and carried weight are separate thief checks.
