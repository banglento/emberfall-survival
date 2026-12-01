// Emberfall Survival — wolves: the night threat.
// Wolves spawn at the world edge after dark, stalk the player, and shy
// away from campfire light. The axe drives them off; a wall stops them.

export function makeWolf(x, y, day) {
  return {
    x, y, r: 15,
    hp: 40 + day * 6,
    speed: 105 + Math.min(55, day * 6),
    biteCd: 0, growl: 0, lunge: 0,
    dead: false,
  };
}

/** Spawn a wolf just outside the camera's view, at the world edge. */
export function spawnWolf(worldW, worldH, day, rng) {
  const side = Math.floor(rng() * 4);
  const m = 30;
  let x, y;
  if (side === 0) { x = m + rng() * (worldW - m * 2); y = m; }
  else if (side === 1) { x = m + rng() * (worldW - m * 2); y = worldH - m; }
  else if (side === 2) { x = m; y = m + rng() * (worldH - m * 2); }
  else { x = worldW - m; y = m + rng() * (worldH - m * 2); }
  return makeWolf(x, y, day);
}

/** How many wolves should be hunting on this night? */
export function wolfQuota(day) {
  return Math.min(2 + day, 7);
}

/**
 * Step every wolf: stalk the player, keep out of campfire light, chew on
 * walls that block the path, bite when close. Returns damage dealt to
 * the player this step (0 if none).
 */
export function tickWolves(wolves, p, world, dt) {
  let damage = 0;
  for (const w of wolves) {
    if (w.dead) continue;
    w.biteCd = Math.max(0, w.biteCd - dt);
    w.growl = Math.max(0, w.growl - dt);
    w.lunge = Math.max(0, w.lunge - dt);
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const fire = world.buildings.find(
      (b) => b.kind === 'campfire',
    );
    const fireD = fire ? Math.hypot(fire.x - w.x, fire.y - w.y) : Infinity;
    // A wall in the way gets chewed instead of walked through.
    const wall = world.buildings.find(
      (b) => b.kind === 'wall' && Math.hypot(b.x - w.x, b.y - w.y) < 46,
    );
    if (wall) {
      wall.hp -= dt * 6;
      w.growl = 0.4;
      if (wall.hp <= 0) world.buildings.splice(world.buildings.indexOf(wall), 1);
      continue;
    }
    if (fire && fireD < 200) {
      // Too close to the flames: back away from the fire, not the player.
      const fx = (w.x - fire.x) / (fireD || 1);
      const fy = (w.y - fire.y) / (fireD || 1);
      w.x += fx * w.speed * dt;
      w.y += fy * w.speed * dt;
      w.growl = 0.4;
      continue;
    }
    if (fire && fireD < 320 && d > 190) {
      // Circle the firelight, looking for a gap.
      const tx = -dy / d, ty = dx / d;
      w.x += tx * w.speed * 0.6 * dt;
      w.y += ty * w.speed * 0.6 * dt;
      continue;
    }
    if (d > p.r + w.r + 2) {
      const step = w.speed * dt * (fire && fireD < 320 ? 0.55 : 1);
      w.x += (dx / d) * step;
      w.y += (dy / d) * step;
    } else if (w.biteCd <= 0) {
      damage += 9;
      w.biteCd = 1.1;
      w.lunge = 0.3;
      w.growl = 0.5;
    }
  }
  return damage;
}

/** Axe attack: hits every wolf within reach in front of the player. */
export function attackWolves(p, wolves) {
  if (p.swing > 0) return 0;
  p.swing = 1;
  let slain = 0;
  for (const w of wolves) {
    if (w.dead) continue;
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < 120) {
      w.hp -= 26;
      w.x += ((w.x - p.x) / (d || 1)) * 26; // knockback
      w.y += ((w.y - p.y) / (d || 1)) * 26;
      if (w.hp <= 0) { w.dead = true; slain += 1; }
    }
  }
  return slain;
}
