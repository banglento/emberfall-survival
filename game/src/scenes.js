// Emberfall Survival — staged scenes for the maker's screenshots.
// ?scene=day | night | build | gather presets the clock, the player's
// pockets and the buildings so each screenshot shows the game at its
// most complete. The same code paths run in normal play; a scene only
// picks a starting state. `?seed=` picks the world (default 7).

import { WORLD_W, WORLD_H, DAY_LENGTH, DAY_FRACTION, makeWorld } from './world.js';
import { makePlayer } from './player.js';

/** Read the scene name from the URL, defaulting to a normal new game. */
export function sceneFromUrl() {
  const q = new URLSearchParams(location.search);
  return {
    scene: q.get('scene') || 'play',
    seed: Number(q.get('seed') || 7),
  };
}

/** Place the player next to the nearest node of a kind, for a good shot. */
function nearNode(world, kind, px, py) {
  const list = kind === 'tree' ? world.trees : kind === 'bush' ? world.bushes : world.rocks;
  let best = null, bestD = Infinity;
  for (const n of list) {
    const d = Math.hypot(n.x - px, n.y - py);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** Build the full initial state for a scene name. */
export function makeScene(scene, seed) {
  const world = makeWorld(seed);
  const cx = WORLD_W / 2, cy = WORLD_H / 2;
  const player = makePlayer(cx, cy);
  let clock = 12; // morning of day 1
  let showTitle = false;
  let wolves = [];

  if (scene === 'day') {
    // Midday, pockets half full, standing by a tree and a berry bush.
    clock = DAY_LENGTH * 0.25;
    player.wood = 4; player.stone = 2; player.berry = 3;
    const tree = nearNode(world, 'tree', cx, cy);
    if (tree) { player.x = tree.x - 48; player.y = tree.y + 22; player.facing = Math.atan2(tree.y - player.y, tree.x - player.x); }
  } else if (scene === 'night') {
    // Deep night: a lit campfire beside the player, three wolves closing in.
    clock = DAY_LENGTH * (DAY_FRACTION + 0.12);
    player.wood = 6; player.stone = 3; player.berry = 2;
    world.buildings.push({ kind: 'campfire', x: cx - 90, y: cy + 40, lit: true, hp: 999 });
    player.x = cx + 40; player.y = cy + 40;
    player.hp = 78;
    // Three wolves already closing in, just outside the firelight.
    wolves = [
      { x: cx + 190, y: cy - 60, r: 15, hp: 46, speed: 110, biteCd: 0, growl: 0.6, lunge: 0, dead: false },
      { x: cx + 230, y: cy + 110, r: 15, hp: 46, speed: 110, biteCd: 0, growl: 0, lunge: 0, dead: false },
      { x: cx - 40, y: cy + 260, r: 15, hp: 46, speed: 110, biteCd: 0, growl: 0.3, lunge: 0, dead: false },
    ];
  } else if (scene === 'build') {
    // A finished little camp: campfire, shelter and two walls, full pockets.
    clock = DAY_LENGTH * 0.42; // late afternoon light
    player.wood = 12; player.stone = 6; player.berry = 5;
    world.buildings.push(
      { kind: 'campfire', x: cx - 70, y: cy + 30, lit: true, hp: 999 },
      { kind: 'shelter', x: cx + 80, y: cy - 20, lit: false, hp: 999 },
      { kind: 'wall', x: cx - 140, y: cy - 60, lit: false, hp: 40 },
      { kind: 'wall', x: cx - 140, y: cy + 90, lit: false, hp: 40 },
    );
    player.x = cx; player.y = cy + 90;
    player.buildMode = true;
    player.selected = 'shelter';
  } else if (scene === 'gather') {
    // Mid-swing at a tree that is one chop from falling, bush in frame.
    clock = DAY_LENGTH * 0.3;
    player.wood = 2; player.stone = 1; player.berry = 1;
    const tree = nearNode(world, 'tree', cx, cy);
    if (tree) {
      tree.hp = 1;
      player.x = tree.x - 60; player.y = tree.y + 24;
      player.facing = Math.atan2(tree.y - player.y, tree.x - player.x);
      player.swing = 0.6;
    }
  } else if (scene === 'play') {
    showTitle = true;
  }
  return { world, player, clock, showTitle, scene, wolves };
}
