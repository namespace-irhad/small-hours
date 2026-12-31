# The thief and the physical sack

Character starts from `d12b0b2`. The original House stays playable with this branch alone. All distances are world metres. Y is up. A thief at yaw zero faces −Z, with +X to their right.

## Where the work fits

- Character owns `src/sack.js`, the inspection presentation in `src/stash.js`, the hand and figure surfaces and small attachment hooks. New art and fit code belongs in `src/character/`. The physical bag should stay in the actor's own scene tree throughout Tab. The existing packing grid and the rules still decide which item comes out.
- Motion owns body, gait, arm transport, finger curl and the support solvers. Preserve the bind pose, skin weights on contact pads, existing names and update order. Keep `bag.update(options)`, `bag.hem(angle, out)` and `hands.bagHem`. Hem returns the current world position along the original cut, with the same winding, seam and −2.3 rad sample. The shoulder strap uses world points and a null endpoint at the neck. Optional `options.load` is normalized burden. `full` remains volume. No artist correction should drive the gameplay camera through a body solver.
- Hearth owns the inventory, controls, server, saves and relay. Its guest already calls `loadHands()`, `loadFigure(hands)` and `figure.faceless(false)`. Use fresh transforms and independent inspection state per actor. At `b102cdc` guest draws with a folded receiver. A peer should never use the local pointer or camera. Keep all guest integration optional.
- Adventures owns the levels. Keep travel and environment effects local to their worlds. No change here to level IDs, collision, events, night length, pickup authority or gear. Tests of other branches use detached snapshots only.

## Feet and gaze with Motion

Motion at `96d3d88` fits the sole of the visible skinned mesh named `skin`. Character replaces its geometry before the fit. Continue to pass the actor's own `game.footing` if a destination has live floors. Keep Motion's `useGround`, `fitSoles` and `driven` changes. Both patch orders against the shared base were checked with `git apply --check`. Earlier versions through `921b707` edited the call to the pose solver and need the new attachment hook in this version.

The head arc belongs to the look into the bag. In `loadFigure` the normal nod tapers into the inspector's measured `dip`. Run the unchanged motion update next. Only once it returns should the visual attachments follow the chest, head and shoulder. Apply those offsets once per actor, including in a spectator view.

## One resting hand and one bearing

At Motion `8fd8054` the presence of `hands.attach` means the resting hand and hip target are already solved. Use Motion's `bagArm.grasp` at `bag.hem(-1.97, out)`, lowering, strap anchors and turn with the opposite foot. Character's `idle` returns that pose untouched. Its call to `bag.fit` passes **null for the target** in this configuration. It gathers the wall planes for `belt.press` and exits before the recentering code. No separate vector or reassignment of Motion's hip is needed.

With the original House alone, the free left hand still takes the padded tape and the fitting centres the loaded sack. In both configurations `graspRim` and `reachAcross` remain responsible for contacts in the Tab view. No new solve or render is added.

Hearth recorded the earlier conflict in `dbf5ed3`. Its two source substitutions in `scripts/hearth-context.mjs` are needed only up to Character `f3f9f8b`. The script's conditional checks skip them for the new call sites. Keep its disjoint line assembly at the shared imports and update functions. Check the combination with `node --test scripts/motion/thief-arms.test.js` on a detached checkout. The specific regression was a 3.77 mm forearm intersection in the far coin case.

## Inspection timing

On the original page `look` calls `stash.lean` **before** `place` calls `stash.update`. Hands and then figure run after that. Read the current rules clock once per pose and avoid writing player yaw. Retain `stash.room`, `ready`, `pick`, `put` and the existing pointer space. A rim target is a point on visible cloth. Measure the skinned fingers as well as their targets.

The [log](LOG.md) records exact checkpoints and combined builds.

## Shared travel adapter

Hearth `2d0d446` provides the current paired path. In its disposable checkout script include the Character ref as the fourth argument. Its `openTravelBag` takes the four-argument adapter, fits travelling gear under the exposed `mouth-centre` and passes its workshop to the visitor. A landing already chosen by `g.keep.laid` takes precedence. Apply that path once. The following alternatives are for older pairings or standalone Adventures.

At Adventures `d59058e` add one optional early return at the start of `travellingBag` in the Adventure-owned `src/adventures/view/bag.js`. Both imports already exist.

```js
if (state.stash.travelling) return state.stash.travelling(root, state.input, g, food, { site, fittings, kit });
```

This leaves Adventures' original implementation available in its own checkout. This passes through the original site decision and the wire, spring and felt. With earlier versions omit the last argument. The fallback uses the active boxes and `g.keep.open`. It returns `room`, `aim`, `arrange`, `put`, `open`, `pick`, `over`, `reach`, `hand`, `left`, `right`, `other` and `both`. The house, a journey, and the other player's journey each get an independent pile. No actor reads the viewer's pointer. The game object keys a weak map local to the inspector on that person's hands. The visitor passes its own input, camera and copied models. No new network messages or identifiers are needed.

The original `nest` is a transform for the logical coordinates. Its two children are reference frames at the opening and the bed. No visible mesh is duplicated. The visitor may keep using `sack.lies[item.name].p` in the original grid. On a new journey, call `travelling` again. The older extra mouth decode in Hearth's visitor is redundant with this track. It is harmless and still needed by Hearth alone.


Adventures now passes a workshop as the first argument to `travellingBag`. At Hearth `d61e042` the observer is still asking the old four-argument version for the travelling view. In a disposable build or the guest owner, a direct call on the actor's own `sack` also works.

```js
pack = sack.travelling ? sack.travelling(travel, input, g, food)
  : travellingBag(travel, { stash: sack, hands, input }, g, food);
```

That fallback displays the physical sack and selected props without the optional workshop fittings. Keep its arguments in sync with the installed Adventures version if testing without Character. With Character there is no need to rewrite `createStash` using the previous text substitution.

At Character `4a3fafc`, Motion `8fd8054`, Hearth `076562f` and Adventures `29c6802`, Hearth’s disposable assembly kept the new branch-local seam. All three arm tests passed. The 60 Hz `farCoin` clip with `--dense --all` had 216 frames and zero flagged channels. The closest arm-to-thigh sample in the 432 measurements was **0.277 mm clear**. This addresses the resting hand regression. The check did not include a render or an additional change to the guest.
