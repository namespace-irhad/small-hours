import { WINDOW, WINDOW2 } from "../layout.js";
// Where the daylight of a room comes in: middle and size of the opening, and which way is out.
export const OPENINGS = {
  kitchen: [[1.6, (WINDOW.y[0] + WINDOW.y[1]) / 2, (WINDOW.z[0] + WINDOW.z[1]) / 2, 0.5], [1, 0.25, 0]],
  bedroom: [[-7.15, (WINDOW2.y[0] + WINDOW2.y[1]) / 2, (WINDOW2.z[0] + WINDOW2.z[1]) / 2, 0.75], [-1, 0.25, 0]],
  hall: [[-3, 0.06, 3.96, 0.16], [0, 0.2, 1]], pantry: [[0, 0, 0, 0], [0, 1, 0]], walls: [[0.7, 0.16, 2.36, -0.22], [0, 0.25, -1]],
};
