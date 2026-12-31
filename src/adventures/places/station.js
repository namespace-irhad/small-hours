// Once both pieces of the shore are home, the ends of an old line can
// be reached. Each station uses the same little brass speaking trumpet.
// No new persistent flag. Use the keeper's frozen clues on both sides.
import { pt } from "../measure.js";

function receiver(level, box, x, y, z, face) {
  const end = x - face * .148;
  box("speaking-tube", Math.min(x,end), Math.max(x,end), z - .058, z + .058,
    y, y + .139, "none", "receiver");
  level.station = { ...pt(x,y,z), face };
}

// Treads made from the porcelain under the wire. The narrow piece under
// the leading edge is a real solid too, so a thrown pear cannot pass
// through the back of the step. Beneath the first tread he can still
// cross the iron and creep under the boat.
export function stages(level, box, pickup) {
  const left = -1.61, right = -1.36, inside = -1.14, outside = -.83;
  const first = .255, rise = .157;
  function tread(i, x0, x1, z0, z1, surface, a = x0, b = x1) {
    const height = first + rise * i;
    box("stage-" + i, x0, x1, z0, z1, height - .04, height, surface, "stage");
    box("back-" + i, a, b, z0, z0 + .029, height - rise - .029, height - .04, "none", "web");
  }
  tread(1, left, right, -.1, .202, "board");
  tread(2, left, right, .202, .487, "board");
  tread(3, left, right, .487, .758, "brine");
  tread(4, left, outside, .758, 1.005, "stone", left, right);
  tread(5, inside, outside, 1.005, 1.314, "crust");
  tread(6, inside, outside, 1.314, 1.627, "crust");
  tread(7, -1.407, outside, 1.627, 1.975, "board", inside, outside);
  const high = first + rise * 7;
  box("store", -1.976, -1.407, 1.627, 1.975, high - .04, high, "crust", "stage");
  // The two bands on the mast bear the broad landings. Keep the top of
  // each brace even with its landing, where a heel can reach round it.
  box("low-brace", -1.549, -1.354, 1.005, 1.17, .819, first + rise * 4, "stone", "brace");
  box("high-brace", -1.564, -1.343, 1.421, 1.627, high - .067, high, "board", "brace");
  // One long drop onto iron for a loaded thief who trusts his feet.
  box("rail-spur", -2.07, -1.889, 1.679, 1.917, 0, .018, "rail");
  receiver(level, box, -.978, high, 1.846, -1);
  pickup("provisions", "wheel", -1.699, high, 1.802, .127);
}

// A casting camera up against the western edge of the works. Get under
// its lens from the live lane. Inside he can stand, then climb the two
// dark slides into the light. The outer end is too high to enter there.
export function cameraObscura(level, box, pickup) {
  const shell = (name, a, b, c, d, floor, roof) =>
    box(name, a, b, c, d, floor, roof, "none", "camera");
  shell("bellows", -2.65, -2.53, .651, 1.608, 0, .601);
  shell("dovetail", -2.53, -1.983, .651, .738, 0, .601);
  shell("jamb-a", -2.105, -1.983, .738, .943, 0, .601);
  shell("jamb-b", -2.105, -1.983, 1.235, 1.608, 0, .601);
  shell("lens", -2.105, -1.983, .943, 1.235, .135, .601);
  shell("housing", -2.53, -2.105, .738, 1.236, .309, .601);
  shell("hood", -2.53, -2.105, 1.236, 1.608, .545, .601);
  box("slide-a", -2.53, -2.105, 1.38, 1.608, 0, .162, "metal", "slide");
  box("slide-b", -2.53, -2.105, 1.608, 1.884, 0, .324, "metal", "slide");
  receiver(level, box, -2.382, 0, 1.091, 1);
  pickup("film", "pear", -2.403, 0, .843, -.163);
}

// Crouch at either end of the tube and hold still. His own breath stops.
// The public body clock continues on the host, even for a slow display.
// Nothing in this little exchange needs to become a third story flag.
export const answerAt = .46;
export function listening(g) {
  const at = g.level.station, p = g.player, b = g.body;
  if (!at || !b.holding || b.low < .72 || g.mode !== "play" || Math.abs(p.y - at.y) > .006) return 0;
  const depth = (p.x - at.x) * at.face;
  if (depth < .034 || depth > .241 || Math.abs(p.z - at.z) > .131) return 0;
  const aim = (p.x - at.x) * Math.sin(p.yaw) + (p.z - at.z) * Math.cos(p.yaw);
  return aim > .56 * Math.hypot(depth, p.z - at.z) ? b.held : 0;
}
