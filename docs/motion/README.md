# Small Hours · Motion study

The [starting measurements](BASELINE.md) and [motion rationale](BIOMECHANICS.md) cover the original rigs. The game owns sound, capture, movement, inventory and the timing of actions. The solver uses a separate visual support clock. See [the integration notes](CONTRACT.md) for a second player, optional load, planted soles and the local ground provider.

## Open the editable study

With Node 24 and the repository dependencies installed, run these commands from the root.

```sh
npm ci
node scripts/build.cjs scripts/motion/studio.js scripts/motion/studio.html node_modules/Motion.html
```

Open the resulting local HTML file in a WebGL 2 browser. Pick a take, press **Play** or **Frame +**, or drag the time control. The first camera follows the character's forward direction, the second shows a profile and the last follows the back. **Thief’s eyes** uses the actor's own camera. The neutral stage isolates contact. The game uses the room and candlelight.

Open **Edit rig and clip**. Change a numeric parameter or an input in the ordered cue list, then **Apply and rewind**. Edit each take in its original actor type. Copy the JSON to keep a variation before choosing another take. Time is seconds, world distances are metres and yaw is radians. Replay advances in fixed 60 Hz increments. Rewinding reconstructs the actor. Playback can slow down on a busy machine.

| Rig | Parameters | Clip sources |
|---|---|---|
| Walker | [Step period, clearance, load transfer, steadiness, ear and lamp](../../src/walker/stride.js) | [Patrol, listening, reaching, house](../../scripts/motion/clips.js) |
| Sleeper | [Expansion, slump, lift and brace](../../src/monster/motion.js) | [Breath, stir, slap](../../scripts/motion/sleeper-clips.js) |
| Thief | [Track, swing, transfer, load, fold and shoulder](../../src/figure/motion.js) | [Travel, posture, handling](../../scripts/motion/thief-clips.js) |

For an exact frame, use the console after pausing. Pass another JSON take as the optional fourth argument to `select`. Select again before sampling an earlier time.

```js
await studio.select("loaded", 60, { transfer: 1, burden: 1 })
studio.sample(2.54, { mode: "three" })
await studio.select("coin", 60)
studio.sample(1.36, { mode: "eye" })
```

## Inspection at handoff

| Status | Evidence and limits |
|---|---|
| Pass in the sampled cases | [Walker](WALKER.md) covers 96,765 poses, 884 steps, two sole surfaces, the lamp and house encounters. [Sleeper](SLEEPER.md) covers 38,235 poses and 61 impacts. |
| Pass in the sampled cases | [Empty and full, lowering and coin](GRIP.md) includes 1,445 dense poses for the grip and release. The equal-speed pair at 0.210 m/s reached 0.391% and 0.395% of leg length in same-patch slip, with zero measured penetration. [Dishes](CARGO.md) covers 2,372 poses at three timing patterns and actual tap and hold on E. |
| Open issues | One hood edge stretches to about twice its resting length on the lid reach. The near view can be dominated by the lid. Clearing the shirt adds damped view translation, up to 56.1 mm on the far coin. The camera keeps its aim. |
| Failed exploratory samples | In an earlier legs-only 100 ms hitch study, the travel margin reached 0.627 and 0.560 leg lengths against 0.55 during direction changes. One switch reached 0.293 against 0.22. The full-body hitch cases remain unverified. |
| Deferred or untested | Original heavy-drag grips remain in play. No final combined run with the new character skin or live guests, complete approach-angle sweep, all-seed collision proof or hardware GPU timing. The study cameras and sampling API produced the evidence below. The final form controls were build-checked only. |

![Walker in the turn](stills/corner-after.jpg)
![Seated reach](stills/hearth-after.jpg)
![Thief without a load](stills/prowl-after.jpg)
![Thief carrying a full sack](stills/full-after.jpg)
![Coin lift](stills/lift-coin-after.jpg)

## Replay through the game

Run `npm run build` and open `Small-Hours.html` for ordinary offline play. The linked reports contain the deterministic encounter and item commands, thresholds and known sampling gaps. Use `node --test scripts/motion/*.test.js` for the motion tests. Optional browser checks use a separately available Playwright and Chromium. Software rendering verifies the pictures, not device frame rates.
