// Emberfall Survival — the player: movement, gathering, eating, building.
// Everything the survivor does lives here: swinging the axe, picking
// berries, eating to stay fed, and spending resources on a campfire,
// a shelter or a wooden wall.

import { nearestNode } from './world.js';

export const BUILDINGS = {
  campfire: { name: 'Campfire', wood: 5, stone: 2, key: '1', hint: 'light + warmth, wolves keep away' },
  shelter: { name: 'Shelter', wood: 8, stone: 0, key: '2', hint: 'sleep safe, slow heal' },
  wall: { name: 'Wall', wood: 2, stone: 0, key: '3', hint: 'blocks wolves' },
};

export function makePlayer(x, y) {
  return {
    x, y, r: 16, speed: 230,
    hp: 100, maxHp: 100,
    hunger: 100, maxHunger: 100,
    wood: 0, stone: 0, berry: 0,
    facing: 0, swing: 0, // swing: 0..1 axe-swing animation
    buildMode: false, selected: 'campfire',
    dead: false, score: 0, gathered: 0, built: 0, wolvesSlain: 0,
  };
}

/** Move with the held keys, clamped to the world. Returns distance moved. */
export function movePlayer(p, keys, dt, worldW, worldH) {
  let dx = 0, dy = 0;
  if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
  if (dx === 0 && dy === 0) return 0;
  const len = Math.hypot(dx, dy);
  dx /= len; dy /= len;
  p.x = Math.max(24, Math.min(worldW - 24, p.x + dx * p.speed * dt));
  p.y = Math.max(24, Math.min(worldH - 24, p.y + dy * p.speed * dt));
  p.facing = Math.atan2(dy, dx);
  return p.speed * dt;
}

/** One axe swing / pick at the nearest node in reach. Returns a message. */
export function gather(p, world) {
  if (p.swing > 0) return null;
  const node = nearestNode(world, p.x, p.y, 110);
  if (!node) return null;
  p.swing = 1;
  p.facing = Math.atan2(node.y - p.y, node.x - p.x);
  node.hp -= 1;
  if (node.kind === 'tree') {
    p.wood += 1; p.gathered += 1;
    if (node.hp <= 0) { p.wood += 2; return 'Tree felled! +3 wood'; }
    return 'Chop! +1 wood';
  }
  if (node.kind === 'rock') {
    p.stone += 1; p.gathered += 1;
    if (node.hp <= 0) { p.stone += 1; return 'Rock mined! +2 stone'; }
    return 'Chip! +1 stone';
  }
  // bush: pick the berries, bush regrows after a while
  p.berry += node.berries; p.gathered += node.berries;
  const got = node.berries;
  node.berries = 0; node.regrow = 25;
  return `Picked ${got} berries`;
}

/** Eat one berry: restores hunger and a little health. */
export function eatBerry(p) {
  if (p.berry <= 0) return 'No berries — pick a bush first';
  p.berry -= 1;
  p.hunger = Math.min(p.maxHunger, p.hunger + 26);
  p.hp = Math.min(p.maxHp, p.hp + 6);
  return 'Ate a berry (+26 hunger)';
}

/** Can the player afford this building right now? */
export function canAfford(p, kind) {
  const b = BUILDINGS[kind];
  return p.wood >= b.wood && p.stone >= b.stone;
}

/** Place the selected building at (x, y) if affordable. Returns message. */
export function placeBuilding(p, world, kind, x, y) {
  const b = BUILDINGS[kind];
  if (!b) return 'Unknown building';
  if (!canAfford(p, kind)) return `Need ${b.wood} wood${b.stone ? ` + ${b.stone} stone` : ''} for a ${b.name}`;
  if (Math.hypot(x - p.x, y - p.y) > 170) return 'Too far — build closer to yourself';
  for (const other of world.buildings) {
    if (Math.hypot(other.x - x, other.y - y) < 46) return 'Too close to another building';
  }
  p.wood -= b.wood; p.stone -= b.stone;
  p.built += 1;
  world.buildings.push({ kind, x, y, lit: kind === 'campfire', hp: kind === 'wall' ? 40 : 999 });
  return `${b.name} built!`;
}

/** Per-second survival pressure: hunger drains, starvation hurts. */
export function tickNeeds(p, dt, nearFire, inShelter) {
  if (p.dead) return;
  const drain = (nearFire || inShelter) ? 0.55 : 1.0;
  p.hunger = Math.max(0, p.hunger - dt * drain);
  if (p.hunger <= 0) p.hp = Math.max(0, p.hp - dt * 2.2);
  if (nearFire && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + dt * 1.6);
  else if (inShelter && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + dt * 0.8);
  if (p.hp <= 0) p.dead = true;
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 3.2);
}

/** Is the player inside any campfire's warm light? */
export function nearCampfire(p, world) {
  return world.buildings.some((b) => b.kind === 'campfire' && Math.hypot(b.x - p.x, b.y - p.y) < 170);
}

export function insideShelter(p, world) {
  return world.buildings.some((b) => b.kind === 'shelter' && Math.hypot(b.x - p.x, b.y - p.y) < 60);
}
