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
