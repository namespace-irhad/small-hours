// Wire names belong to the adventure contract. Player-facing names live here.
export const ROUTES = {
  house: { title: "The House", detail: "Slip past two giants for food." },
  cellar: { title: "The Standing Sea", detail: "Dry salt remembers every step." },
  attic: { title: "The Noon Foundry", detail: "Keep your shadow free of the mould." },
};

export const MEMORY = { cellar: "tide_ring", attic: "sun_crumb" };

// Size is the pattern on the lining. Mass is in whole grams, value in stamped coins.
export const FINDS = {
  brass_key: {
    title: "Bent brass key", size: [2, 1], grams: 22, price: 5, stack: 1,
    detail: "One tooth bends back on itself. The brass is rubbed bare where a thumb once rested.",
    use: "A crank for the climbing spool.",
  },
  red_thread: {
    title: "Red thread", size: [1, 1], grams: 4, price: 2, stack: 4,
    detail: "Wound tight on the hollow bone of a pen. The end is already knotted.",
    use: "Stitch quiet soles or wind a return thread with wax.",
  },
  mirror_shard: {
    title: "Cracked mirror", size: [2, 2], grams: 18, price: 3, stack: 1,
    detail: "A sliver of sky, silvered on one side. The crack forks like a river mouth.",
    use: "A stiff plate for the false bottom.",
  },
  copper_wire: {
    title: "Copper wire", size: [1, 1], grams: 8, price: 2, stack: 3,
    detail: "Soft enough to bend between your teeth. A twist still holds its last shape.",
    use: "Make a spring catch for the false bottom.",
  },
  wax: {
    title: "Beeswax", size: [1, 1], grams: 6, price: 1, stack: 5,
    detail: "A warm curl of wax with a black wick caught in it. It smells of toast.",
    use: "Pad noisy metal, seal wraps or wax a return thread.",
  },
  silver_spoon: {
    title: "Silver spoon", size: [3, 1], grams: 34, price: 7, stack: 1,
    detail: "The bowl is hammered thin. Even a fingernail makes it sing.",
    use: "A smooth runner for the climbing spool.",
  },
};

export const GEAR = {
  felt_wraps: {
    title: "Felt wraps", price: 5, parts: ["red_thread", "wax"], fitting: 1,
    use: "Softer footfalls. Less grip when running.",
  },
  false_bottom: {
    title: "False bottom", price: 10, parts: ["mirror_shard", "copper_wire"], fitting: 3,
    use: "Saves one small find if caught. Cannot hold a memory.",
  },
  spool: {
    title: "Climbing spool", price: 18, parts: ["brass_key", "silver_spoon"], fitting: 4,
    use: "Use the line at the kitchen table. Opens shortcuts beyond the house.",
  },
};

export const KIT_LIMIT = 2;
// A supply for the return journey. The line starts on the workbench and
// runs back to it, so it never displaces either of the two worn tools.
export const CORD = { title: "Return thread", price: 3, parts: ["red_thread", "wax"] };
export const POCKETS = {
  lining: { title: "Sack lining", width: 5, height: 3, grams: 120 },
  drawer: { title: "Home drawer", width: 7, height: 5, grams: 900 },
};
export const good = (id) => typeof id === "string" && Object.hasOwn(FINDS, id);
export const gear = (id) => typeof id === "string" && Object.hasOwn(GEAR, id);
export const route = (id) => typeof id === "string" && Object.hasOwn(ROUTES, id);
export const clue = (id) => id === MEMORY.cellar || id === MEMORY.attic;
export const small = (id) => good(id) && FINDS[id].size.every((n) => n === 1);
