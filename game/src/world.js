// Emberfall Survival — world generation and shared state.
// A small deterministic world: seeded scatter of trees, rocks and berry
// bushes over a grassy clearing ringed by a pond and a stone ridge, plus
// the day/night clock that drives the whole survival loop.

export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const DAY_LENGTH = 150; // seconds per full day+night cycle
export const DAY_FRACTION = 0.62; // share of the cycle that is daylight

/** Tiny deterministic PRNG so a scene seed always grows the same world. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scatter(rng, count, margin) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    pts.push({
      x: margin + rng() * (WORLD_W - margin * 2),
      y: margin + rng() * (WORLD_H - margin * 2),
    });
  }
  return pts;
}

/** Build a fresh world: trees, rocks, bushes, pond and ridge decorations. */
export function makeWorld(seed) {
  const rng = mulberry32(seed);
  const trees = scatter(rng, 46, 90).map((p) => ({
    ...p, kind: 'tree', hp: 3, maxHp: 3, sway: rng() * Math.PI * 2, size: 26 + rng() * 10,
  }));
  const rocks = scatter(rng, 22, 90).map((p) => ({
    ...p, kind: 'rock', hp: 3, maxHp: 3, size: 20 + rng() * 12, rot: rng() * Math.PI,
  }));
  const bushes = scatter(rng, 18, 90).map((p) => ({
    ...p, kind: 'bush', hp: 1, maxHp: 1, berries: 2, regrow: 0, size: 20 + rng() * 6,
  }));
  // Keep the spawn clearing free of obstacles.
  const clear = (list) => list.filter((o) => Math.hypot(o.x - WORLD_W / 2, o.y - WORLD_H / 2) > 180);
  return {
    seed,
    trees: clear(trees),
    rocks: clear(rocks),
    bushes: clear(bushes),
    pond: { x: WORLD_W * 0.78, y: WORLD_H * 0.24, r: 130 },
    ridge: scatter(rng, 14, 60).map((p) => ({ ...p, r: 30 + rng() * 40 })),
    flowers: scatter(rng, 90, 40),
    buildings: [], // campfires, shelters, walls the player places
  };
}

/** 0..1 progress through the cycle; < DAY_FRACTION is daylight. */
export function dayProgress(clock) {
  return (clock % DAY_LENGTH) / DAY_LENGTH;
}

export function isNight(clock) {
  return dayProgress(clock) >= DAY_FRACTION;
}

/** 0 at noon, 1 at deep night — drives the darkness overlay. */
export function darkness(clock) {
  const p = dayProgress(clock);
  if (p < DAY_FRACTION - 0.08) return 0;
  if (p < DAY_FRACTION) return (p - (DAY_FRACTION - 0.08)) / 0.08 * 0.55;
  if (p < 0.94) return 0.55 + Math.sin((p - DAY_FRACTION) / (0.94 - DAY_FRACTION) * Math.PI) * 0.25;
  return Math.max(0, 0.55 * (1 - (p - 0.94) / 0.06));
}

/** Whole days survived, starting at day 1. */
export function dayNumber(clock) {
  return 1 + Math.floor(clock / DAY_LENGTH);
}

/** Nearest gatherable node to (x, y) within range, or null. */
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const list of [world.trees, world.rocks, world.bushes]) {
    for (const node of list) {
      if (node.hp <= 0 && node.kind !== 'bush') continue;
      if (node.kind === 'bush' && node.berries <= 0) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestD) { bestD = d; best = node; }
    }
  }
  return best;
}
