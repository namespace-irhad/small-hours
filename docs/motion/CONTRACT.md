# Character interfaces for the house, heists and home

The existing load and update calls keep working. This branch does not choose a destination, award an item, decide whether a sound is heard, synchronize a clock or send a message. Positions are world metres, +Y up, forward −Z at yaw zero. The protagonist's collision height stays 0.20 m.

## A planted foot in the salt

Use the existing figure for the actor being drawn. After its `update`, read `figure.contacts` (also `figure.pose.contacts` for a standalone `createPose`). It contains **new** ground plants for that update. It is normally empty. No event is produced on spawn, reset or teleport. Contact records are plain values.

| Field | Meaning |
|---|---|
| `id` | Increasing number local to this figure. Remember the last consumed ID per instance if reading twice per frame. |
| `time` | Seconds of rig updates since construction, at the first sampled contact. Use the run clock for persistence or multiplayer. |
| `foot`, `side` | `"left"` or `"right"`, −1 or +1 respectively |
| `x`, `y`, `z` | Contact point projected onto the supporting surface |
| `yaw` | Foot yaw in radians |
| `load` | Normalized carried load in [0, 1] at plant |

```js
// In the run's visual update, after posing this actor.
const contacts = actorFigure?.contacts;
if (contacts) {
  for (const hit of contacts) {
    if (hit.id <= lastSeen) continue;
    lastSeen = hit.id;
    if (isSalt(hit.x, hit.y, hit.z)) imprint({ ...hit });
  }
} else if (justStepped) {
  // Standalone fallback for branches without this feature.
  // Use the simulation's last landed side, position and surface.
  imprint({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, side: landedSide,
    load: Math.min(1, Math.max(0, p.load || 0)) });
}
```

Keep `lastSeen` per figure, initially 0. Sample every update or consume the previous update's contacts once if the visual hook runs earlier. An available empty list means no plant. A print can vary in density or depth with load. A plant is a drawing cue only. In particular, do not double-count simulated noise or use visual contacts as a source of gameplay events.

## Load

If the run has an inventory outside the original house, its own player *view* can supply `motionLoad` in [0, 1] for the **sack and worn gear**, before posing. Leave it undefined in the house. The fallback is the existing `player.load`. An additional hand-held `player.carrying.weight` contributes to total load. Volume remains `player.purse.filled` and is separate from weight. Values are clamped and read only. No new field is required in the save format or in a network packet.

## Rig ownership

Use one independent rig per actor. The local game calls `hands.update` before `figure.update`, which adjusts the camera it receives. Never pass the player's camera, live food objects or mutable inventory to a remote body. The head is hidden in first person and `figure.faceless(false)` enables it for observers. Reuse the same skeleton proportions for other players. Reset on a change of world, not for ordinary interpolated packets.

## Shared anchors with the character artist

Keep the bind hierarchy, the existing names, world scale and rest joint locations. Motion owns the joint solvers, foot placement, arm transport, finger curl and contact tests. Character owns the skin, hand surface, clothes, the physical sack in `src/sack.js` and inspection framing in `src/stash.js`. Both branches can use the original assets on their own.

- After `bag.update(options)`, `bag.hem(angle, out)` returns the current rim position **in world metres**, as before. The angle is measured along the cut of the cloth, in radians. It is independent of the actor's yaw. The grip follows this visible surface. Preserve its winding and seam, including the sample at −2.3 for the neck.
- `options.at` is the middle of the mouth. The strap runs in world space from the shoulder to the neck, with a null terminal point resolved by the sack itself. `floor` is the local floor height in the same world frame. No additional camera transform is needed.
- An optional `options.load` in [0, 1] can convey the normalized burden for cloth response. Treat a missing field as the original behaviour. The existing `full` describes fill and `grow` describes size. The hands rig owns the mouth trajectory and its follow-through. Keep any secondary fabric motion relative to that frame.
- No extra grip target is required. A new character accessory should leave the bearing pads of the fingers and the inner lip of the rim accessible. The movement tests measure contact after skinning and can be rerun against the integrated art.

## Ground inside a crossing

`figure.update(dt, camera, game, input)` selects **`game.footing`** when present. It reads the live object on each frame, including on a guest. Keep the provider identity stable for a given scene. On entering a new scene its first pose plants both soles without emitting footprints. The original House provider returns when the game has no override. For a separate sandbox or home surface, `figure.useGround(other)` supplies the default in place of the House. Clear that default with `figure.useGround()`.

- `ground(x, z, y)` returns a height in world metres. A blocked query returns null. The argument order follows the existing House function. The planner waits for the climb action above a normal riser.
- `face(from, way, low, high)` returns the distance to a vertical face along yaw `way`. The existing climb timing and destination still come from the game.
- `figure.setMotion(values)` takes the bounded visual parameters in [motion.js](../../src/figure/motion.js). Missing values use their defaults. The visible skin is measured once before posing. Different clothes can keep the same bind joints.

To check the landing from a separate local snapshot containing Adventures, run `node scripts/motion/sills.mjs ../small-hours-adventures` in this branch. The optional argument is the root of the other Small Hours checkout. Omit it in an integrated tree. The study walks away and back with seed 18, measuring both feet on the original mesh at 60 Hz. It uses the actual player and stance poses, without an inventory, remote connection or renderer. A fresh pair of measurement pins separates the scenes.

## Arm timing and reset

Call `hands.update(dt, camera, game, time, food)`, then `figure.update(dt, camera, game, input)` once. During play, the first call plans grips and puts the two wrist targets into `hands.task`. The second places the torso, then solves both arms against its current sockets. Read the finished bones, any worn attachments and the contact records **after** that second call. The original standalone hands path, title poses and sack inspection can still pose directly. A single pair of hands belongs to one figure.

`figure.viewOffset` is the small additional world translation applied to this frame's render camera during a reach. Start the next frame from the usual game eye. Never accumulate the offset, relay it to a peer or add it to the player's position. Reset `figure.forget()` at a discontinuous change of scene. A different ground provider, mode or distant teleport clears limb history automatically.
