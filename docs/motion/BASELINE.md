# Original movement sample

The tests in this commit run against the unchanged d12b0b2 game. The source of each take is [clips.js](../../scripts/motion/clips.js). `house` feeds seed 18 through the actual committed simulation. The other walker takes isolate a manoeuvre under controlled acceleration. See [BIOMECHANICS.md](BIOMECHANICS.md) for measurements and joint envelopes.

```sh
npm ci
node --test scripts/motion/*.test.js
node scripts/motion/inspect.mjs --clips patrol,bend,house --dense --all
node scripts/motion/inspect.mjs --clips patrol,hurry,pivot,bend,listen,peer,reach,house --rates 24,30,60,120,jitter,hitch,paused --json > /tmp/walk.ndjson
```

Use `--fail` for a nonzero exit if any channel exceeds its envelope. Use `--trace` for per-frame data, `--quick` to skip wire and skin. Use a single take when generating a trace. The public script omits per-frame data by default. The output includes side, first violation, minimum, median, nearest-rank 95th percentile, maximum, time of the extrema and number of samples outside each limit. Wall time per pose is an indicative CPU measurement without a renderer.

## How contact is measured

- The 1.0604 m walker leg is the reference length **L**. Distances marked % L equal 100 times the raw normalized channel. Joint measurements use world-space bone landmarks. Knee sign is checked against the foot's forward vector. Flexion of a straight elbow or knee is zero.
- Stance begins when the swing planner releases the foot. Track its planned pin separately from the position of skinned material. Measure the largest horizontal displacement of each continuous contact patch from the first frame it enters the support band. The band includes vertices within 0.2% L of the lowest material and less than 1.2% L off the ground. This tolerates soft tissue rolling across the ground. Record the lowest point, airborne sole penetration and planted float separately.
- `--dense` checks the 9,162 low foot and wrap vertices every frame, including both sides. Bind height below 6.5% L selects vertices. The normal sweep keeps the lowest vertex of each 1.4% × 1.2% L cell per mesh. Decorative threads are excluded. They already hang 13.2 mm through the floor in the original bind pose. The calf and trouser cuffs are outside the sole probe.
- The top wire is 3.1 mm thick. Read the deformed hand triangles in the visible lantern's local frame. At seven positions across the central 36 mm, cast through the wire centre to find the first upward-facing finger surface beneath the lower wire edge. `lampGapMM` gives the smallest measured gap when there is a surface to measure. `lampCover` counts near contacts. A missed cross-section cannot pass by dropping out of the gap calculation. Track crossings through skin separately. Check every frame in dense mode and about 10 Hz otherwise. Compare `walker.lamp()` with the visible flame's light anchor 176 mm below the lantern origin.
- Capsule clearances flag probable intersections for visual review. The thigh pair needs 140 mm, shanks 119 mm, forearm to thigh 119 mm, forearm to shank 104 mm, forearm to trunk axis 170 mm. These are conservative review proxies. A negative gap is an overlap of the test shapes. Check the actual image before claiming that the rendered surfaces meet.
- The mass proxy averages landmarks with 23% at the pelvis, 27% at chest, 8% at head, 16% per leg and 5% per arm. Include the lantern as an extra 1.2%. These are assumed weights. Project onto the convex hull of the grounded soles, allowing a shorter support area as a heel lifts. Report distance beyond this base, whole-body flight, speeds and foot speed at swing transitions.
- `jitter` mixes 24–120 Hz. `hitch` includes the game's 100 ms cap. `paused` interleaves four 60 Hz updates with four 0.1 ms updates to exercise the title's time scale. This is a severe transition test. It does not measure wall-clock speed during an actual menu pause.

## Walker before the motion pass

At 60 Hz the original patrol covers 3.51 m and places ten steps. The second through eighth contacts come at 2.42–8.08 s. During this span the mean interval is 0.944 s, or 1.06 steps/s. At 0.45 m/s this advances the body 0.425 m per step and 0.850 m per stride. No pair of feet leaves support together.

Dense passes at 60 Hz, using the meshes actually drawn. The house take lasts 64 seconds. Values in this table are worst cases.

| Check | Working limit | Patrol | Corner | House |
|---|---:|---:|---:|---:|
| Planned pin drift, % L | 0.001 | 0 | 0 | 0 |
| Sliding patch, % L | 0.30 | 0.219 | 0.214 | 0.222 |
| Sole penetration, % L | 0.20 | 0 | 0.081 | 0.127 |
| Planted gap, % L | 0.40 | 0.685 | 0.685 | 0.685 |
| Shank or thigh capsule gap, % L | ≥ 0 | −6.06 | −10.33 | −6.38 |
| Wrist bend | 60° | 38.3° | 38.0° | 92.4° |
| Largest minimum supporting finger gap | 4 mm | 41.2 mm | 42.2 mm | 52.6 mm |
| Light to lamp API error | 1 mm | 6.44 mm | 6.74 mm | 10.39 mm |
| Angular speed of lamp | 400°/s | 76°/s | 129°/s | 571°/s |

The wider sweep samples 63,938 frames in 56 takes at the seven schedules above. The worst planted patch motion is 0.225% L. The worst ankle speed during a switch is 0.684 L/s under a hitch. The left wrist bends 105.2° at 40.625 s in the hitch house take. The lamp jumps at 24.010 s in the paused house take, reaching an apparent 97.1 L/s and 33,284°/s. Reducing the integration step exposed the dependence of the pendulum on the previous frame's displacement.

### Visual checks and decisions

- The corner at 4.717 s shows one foot cutting through the other in all three views. The moving left ankle reaches 16 mm to the right of centre while the right ankle is 22 mm to the left. The planned balls remain distinct. Measure the whole foot during swing and reserve clearance for the heel.
- The thin wire floats well above the curled fingers on patrol. At 23.733 s in the house, the lamp arm crosses the belly and right forearm when the walker makes room for furniture. The visible wire intersects skin near 24.10 s. Move the grasp toward the supporting fingers, keep it on the correct side of the body and solve the hanging weight from the actual hand.
- At 2.633 s in `peer` the forearm passes through a knee. At 3.68 s in `reach` the ankle reaches 59.4° of dorsiflexion. Examine hip depth, knee direction, heel-off and exit timing together.
- The hall silhouette is readable from thief height. The pause in the pantry looks upright and almost as active as standing. Preserve those sightlines and evaluate a quieter, directional listening cue in the house.

![The original corner at 4.717 seconds from front, side and back](stills/corner-before.jpg)

![Original hall patrol at 16.125 seconds through the game's test camera](stills/hall-before.jpg)

![Original listener at the pantry door at 45.492 seconds](stills/pantry-before.jpg)

## Thief before the movement pass

These measurements use d12b0b2's original hands, full figure and body. They come from 28 takes, 8,796 frames at 60 Hz. The [controls](../../scripts/motion/thief-clips.js) update the real game. The pair below swaps the apparent load after each tick. Every simulation event, position, input and speed stays the same. The separate `packed` take fills all 21 spaces through the bag setter, so that one **does** include slowing and extra noise.

![Original empty walk at 2.54 seconds](stills/prowl-before.jpg)
![Original full walk at 2.54 seconds](stills/full-before.jpg)

The feet and trunk are identical. The left hand closes in front of the shirt when loaded. From the side, the larger bag swings away from the body. The physical model and clothing are separate work on the character branch.

One leg length L is 80.3 mm. For the table use the lowest vertices in a spatial grid over the feet. Slip is the maximum horizontal travel of the same skinned point during continuous support, in a band 0.2% L above the lowest point. The bearing patch uses 0.04% L. The unskinned planner pins themselves showed **zero** slip in all of these takes. Extrema include transitions. Steady values use the take's marked interval.

| Take | Speed m/s | Hz | Step / stride mm | Lean | Flight | Slip / bearing % L | Penetration % L | Largest stance gap % L |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Walk | 0.210 | 2.46 | 85.5 / 171 | −1.58° | 0 | 0.903 / 0.339 | 2.03 | 4.40 |
| Same speed full | 0.210 | 2.46 | 85.5 / 171 | −1.58° | 0 | 0.903 / 0.339 | 2.03 | 4.40 |
| 21 spaces | 0.130 | 1.52 | 85.6 / 171 | −1.6° | 0 | 0.870 / 0.773 | 3.58 | 4.23 |
| Low | 0.1155 | 2.07 | 55.8 / 112 | 50.5° | 0 | 0.846 / 0.344 | 3.62 | 0.148 |
| Run | 0.620 | 4.00 | 155 / 310 | 1.59° | 39.2% | 0.672 / 0.609 | 2.48 | 4.64 |
| Run low | 0.360 | 2.34 | 153 / 306 | 49.4° | 35.0% | 21.7 / 21.7 | 3.67 | 3.37 |

Baseline failures include hip extension of 38.7° at a walk, hip flexion of 158° in a stationary crouch, knees bending past 165° in the low walk, a 3,590°/s heel turn at the stop and 6.8 mm of overlap on the sidestep foot capsules. A steep climb needs a separate vertical-face check. The height probe at the log reports 1.13 L **below its top**, which does not give the depth into the front face.

The same coin in the study and in the unmodified game. At 1.36 s his shoulders detach from the shirt. In first person during the lift the fingers poke through the face of the coin.

![Original shoulder stretch on the floor grab](stills/coin-before.jpg)
![Original lift of the hall coin in the built game](stills/lift-coin-before.jpg)

In the HTML, E first reaches the rules one update after keydown. At action fraction 0.333 the arm midpoint is 55.94 mm from the corresponding point on the torso. The hands alone are solving a displacement comparable to one whole arm length. Over the complete studio take this reaches 61.3 mm, or 89.9 mm with the coin 115 mm from the feet. The two-hand bowl take reaches 51.6 mm. The ham reaches 157 mm. [Original action times and input test](../../scripts/motion/coin.cjs)

Use Node 24 for the geometry adapter. It reads the same compressed model and sack data on disk. The browser receives actual texture maps, the numeric runner creates inert texture objects. The original quiet balance used random sway, so small differences are possible in crouched baseline runs.

```sh
node scripts/motion/inspect.mjs --clips prowl,loaded,sneak,scramble,coin --rates 60 --all
node scripts/motion/inspect.mjs --clips thief --rates 60 --json > /tmp/thief.ndjson
CHROMIUM=/usr/bin/chromium SWIFTSHADER=1 node scripts/motion/coin.cjs Small-Hours.html /tmp/coin
```
