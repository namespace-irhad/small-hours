# The lantern walker

## Ground contact and transfer

At the same 4.717 s in the controlled corner, the bare foot clears the wrapped ankle. View the contact from front, side and back. These are the original textured game meshes on the inspection floor.

![Original crossing step](stills/corner-before.jpg)
![Revised crossing step](stills/corner-after.jpg)

The leg chain measures 1.06043 m. The foot planner in [gait.js](../../src/walker/gait.js) uses the next support period and the simulation's remaining braking distance. The outward arc accounts for both heels and the forefoot. The true supporting heel or ball stays locked. The swing leg uses a temporary hip and knee rotation over the two-bone solution, with both rotations easing out before landing. A separate spring on each heel lets a knee travel forward. The final reach check can release the heel about the ball if ankle flexion gets too large. Placement clears old contacts, resets the springs and restarts the independent random sequences for gaze and foot placement.

The pelvis gives under the incoming foot. The wrapped side yields slightly farther. Counter-rotation is visible in the opposing yaw of hips and shoulders. The three neck bones cancel part of the vertical and lateral gait cycle without changing the requested head orientation. The game still owns the path, hearing, speed, direction, catches and destination. The walker's drawn footfalls drive the existing sound effect. Their timing can change. The 64 s house take has 48 drawn footfalls, originally 47. Neither set is a thief noise event.

Use the existing `loadWalker(options)` or `makeBody(mesh, options)`. Their optional `motion` field takes the controls in [stride.js](../../src/walker/stride.js). All initial gains are 1. A longer period covers more distance at the same game speed. Width measures the track of the balls of the feet. `kneeLead` controls the FK contribution, `roll` the heel release and `yield` the dip after landing. Width and period are bounded. The time factor scales with the square root of the leg-length ratio. The sole profile and attached geometry are specific to this character.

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
