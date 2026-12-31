// The six tines on the toy above the cracked cup. A pin closes one contact,
// whatever the stack size or its place in the drawer. Only the notes sound
// over the wire. There is no public list of possessions or trade history.
export const TINES = ["brass_key", "copper_wire", "wax", "red_thread", "mirror_shard", "silver_spoon"];
export const PITCH = [415.305, 466.164, 523.251, 622.254, 698.456, 830.609];
export const PULSE = .34;
export const TUNE = PULSE * 34;

export function notes(profile) {
  let mask = 0;
  for (const grid of [profile.stock.lining, profile.stock.drawer]) {
    for (const piece of grid) if (piece?.kept) {
      const note = TINES.indexOf(piece.itemId);
      if (note >= 0) mask |= 1 << note;
    }
  }
  return mask;
}

export function wind(tune, seat, mask, echo = false) {
  if (!Number.isInteger(mask) || mask < 0 || mask >= 1 << TINES.length) return tune;
  if (!tune) return { first: seat, elapsed: 0, [seat]: mask, echo };
  if (tune[seat] !== undefined || tune.elapsed >= TUNE - 2 * PULSE) return tune;
  return { ...tune, [seat]: mask, together: tune.elapsed };
}

export function advance(tune, dt) {
  if (!tune) return null;
  tune.elapsed += dt;
  return tune.elapsed >= TUNE ? null : tune;
}

// A little unfinished waltz. Two low teeth still hit the comb by themselves.
// Each pin returns a note to the upper phrase. A second thief can send the
// other boat from the opposite end of the stage and bring a reply with it.
const comb = [0, 3, 2, 1, 2, 3, 4, 5, 3, 2, 1, 0];
const phrase = [
  [0, 3], [1.5, 2], [2, 1], [3, 0], [5, 2], [6, 3], [7, 4], [9, 5], [11.5, 3],
  [12, 2], [13.5, 3], [14, 4], [15, 2], [17, 1], [18, 3], [20, 4], [21, 3],
  [23, 1], [24, 0], [25.5, 2], [26, 3], [27, 4], [28, 2], [29, 1], [30, 0],
];
const score = [];
const add = (beat, key, octave, gain, voice) => score.push({
  when: (.8 + beat) * PULSE, key, hz: PITCH[key] * octave, gain, voice,
});
for (let i = 0; i < 11; ++i) {
  add(i * 3, i === 10 ? 0 : i % 2 ? 3 : 0, .5, .009, "clock");
  if (i < 10) add(i * 3 + 1, comb[i + 1], 1, .012, "answer");
}
for (const [beat, key] of phrase) add(beat, key, 1, .026, "pin");
score.sort((a, b) => a.when - b.when);

export function chiming(tune, start, end, ring) {
  if (!tune) return;
  for (const note of score) {
    if (note.when < start) continue;
    if (note.when >= end) break;
    const together = tune.together <= note.when;
    if (note.voice === "answer" && !together && !tune.echo) continue;
    const pins = together ? tune.a | tune.b : tune[tune.first];
    if (note.voice !== "pin" || (pins & 1 << note.key)) ring(note);
  }
}
