// What is different in the house tonight. One thing a night, by the number of the night's kind.
// Plain numbers: the rules are built from this (take.mjs), the page shows it (src/night/tonight.js).
const box = (name, min, max, surface = "wood") => ({ name, min, max, surface, loose: false });
export const WASH = { x: -3.485, z: [0.12, 1.08], top: 1.6, low: 0.17, over: 0.42, step: 0.72 };
export const CHAIR = { x: [0.55, 0.99], z: [1.26, 1.7], seat: 0.5, back: 1.32 };
const leg = (x, z) => box("chair2-leg", [x, 0, z], [x + 0.05, 0.46, z + 0.05]);
export const CHANGES = [
  { name: "none", boxes: [] },
  { name: "candle", boxes: [], dark: "CANDLE" }, // no light on the kitchen table
  { name: "washing", boxes: [
    box("wash-a", [WASH.x - 0.015, WASH.over, WASH.z[0]], [WASH.x + 0.015, WASH.top, WASH.step], "cloth"),
    box("wash-b", [WASH.x - 0.015, WASH.low, WASH.step], [WASH.x + 0.015, WASH.top, WASH.z[1]], "cloth")] },
  { name: "pantry", boxes: [box("pantry-leaf", [-3.83, 0.01, 2.2], [-3.77, 2.05, 2.9])], shut: true },
  { name: "chair", boxes: [
    box("chair2-seat", [CHAIR.x[0], 0.46, CHAIR.z[0]], [CHAIR.x[1], CHAIR.seat, CHAIR.z[1]], "board"),
    box("chair2-back", [CHAIR.x[0], CHAIR.seat, CHAIR.z[0]], [CHAIR.x[0] + 0.05, CHAIR.back, CHAIR.z[1]], "board"),
    leg(CHAIR.x[0], CHAIR.z[0]), leg(CHAIR.x[1] - 0.05, CHAIR.z[0]), leg(CHAIR.x[0], CHAIR.z[1] - 0.05), leg(CHAIR.x[1] - 0.05, CHAIR.z[1] - 0.05)] },
  { name: "lamp", boxes: [], dark: "LAMP" }, // no light on the wall of the hall
];
