// Emberfall Survival — rendering: the world, the survivor, the wolves,
// and the whole HUD (health, hunger, clock, inventory, build bar).
// Everything is drawn with plain canvas shapes — no images, no fonts
// beyond the system sans — so the game loads from its own files only.

import { darkness, dayNumber, dayProgress, DAY_FRACTION } from './world.js';
import { BUILDINGS } from './player.js';

const GRASS_A = '#5d8a4a';
const GRASS_B = '#547e43';
const NIGHT_TINT = 'rgba(8, 14, 38, 0.55)';

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.9 + t.sway) * 2;
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(t.x - 4, t.y - 6, 8, 16);
  ctx.fillStyle = t.hp <= 0 ? '#7d8a6a' : '#2f6b2a';
  ctx.beginPath();
  ctx.arc(t.x + sway, t.y - 18, t.size * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = t.hp <= 0 ? '#93a07e' : '#3d8a35';
  ctx.beginPath();
  ctx.arc(t.x + sway - 6, t.y - 28, t.size * 0.5, 0, Math.PI * 2);
  ctx.fill();
  if (t.hp > 0 && t.hp < t.maxHp) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${t.hp}/${t.maxHp}`, t.x, t.y - 44);
  }
}

function drawRock(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(-r.size, r.size * 0.5);
  ctx.lineTo(-r.size * 0.4, -r.size * 0.7);
  ctx.lineTo(r.size * 0.6, -r.size * 0.5);
  ctx.lineTo(r.size, r.size * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(-r.size * 0.4, -r.size * 0.7);
  ctx.lineTo(r.size * 0.6, -r.size * 0.5);
  ctx.lineTo(r.size * 0.2, r.size * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (r.hp > 0 && r.hp < r.maxHp) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${r.hp}/${r.maxHp}`, r.x, r.y - r.size - 8);
  }
}

function drawBush(ctx, b) {
  ctx.fillStyle = '#2c5d24';
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.size * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f7d31';
  ctx.beginPath();
  ctx.arc(b.x - 8, b.y - 6, b.size * 0.45, 0, Math.PI * 2);
  ctx.arc(b.x + 9, b.y - 4, b.size * 0.4, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#e23b4e';
    for (let i = 0; i < b.berries; i++) {
      ctx.beginPath();
      ctx.arc(b.x - 8 + i * 9, b.y + 2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBuilding(ctx, b, time) {
  if (b.kind === 'campfire') {
    ctx.fillStyle = '#5d5d60';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d3d40';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
    ctx.fill();
    // crossed logs
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y - 8); ctx.lineTo(b.x + 12, b.y + 8);
    ctx.moveTo(b.x + 12, b.y - 8); ctx.lineTo(b.x - 12, b.y + 8);
    ctx.stroke();
    // flickering flame
    const f = 1 + Math.sin(time * 11 + b.x) * 0.18 + Math.sin(time * 23) * 0.1;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 26 * f);
    ctx.quadraticCurveTo(b.x + 9 * f, b.y - 6, b.x, b.y + 2);
    ctx.quadraticCurveTo(b.x - 9 * f, b.y - 6, b.x, b.y - 26 * f);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 16 * f);
    ctx.quadraticCurveTo(b.x + 5 * f, b.y - 2, b.x, b.y + 2);
    ctx.quadraticCurveTo(b.x - 5 * f, b.y - 2, b.x, b.y - 16 * f);
    ctx.fill();
  } else if (b.kind === 'shelter') {
    ctx.fillStyle = '#8a6b45';
    ctx.beginPath();
    ctx.moveTo(b.x - 34, b.y + 16);
    ctx.lineTo(b.x, b.y - 30);
    ctx.lineTo(b.x + 34, b.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4630';
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y + 16);
    ctx.lineTo(b.x, b.y - 8);
    ctx.lineTo(b.x + 12, b.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a3626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 30); ctx.lineTo(b.x, b.y + 16);
    ctx.stroke();
  } else if (b.kind === 'wall') {
    ctx.fillStyle = '#7a5a35';
    ctx.fillRect(b.x - 26, b.y - 14, 52, 28);
    ctx.fillStyle = '#8f6d42';
    for (let i = 0; i < 4; i++) ctx.fillRect(b.x - 24 + i * 13, b.y - 12, 10, 24);
    ctx.fillStyle = '#5d4630';
    ctx.fillRect(b.x - 26, b.y - 16, 52, 4);
    if (b.hp < 40) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(b.hp)}`, b.x, b.y - 22);
    }
  }
}

function drawPlayer(ctx, p, time) {
  const bob = Math.sin(time * 6) * 1.5;
  // cloak
  ctx.fillStyle = '#b3541e';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 20 + bob);
  ctx.quadraticCurveTo(p.x + 15, p.y + 2, p.x + 12, p.y + 16);
  ctx.lineTo(p.x - 12, p.y + 16);
  ctx.quadraticCurveTo(p.x - 15, p.y + 2, p.x, p.y - 20 + bob);
  ctx.fill();
  // hood + face
  ctx.fillStyle = '#8a3d14';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 3, p.y - 11 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // axe swing
  if (p.swing > 0) {
    const a = p.facing + (1 - p.swing) * 1.8 - 0.9;
    const hx = p.x + Math.cos(a) * 26;
    const hy = p.y + Math.sin(a) * 26;
    ctx.strokeStyle = '#7a5a35';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.facing) * 8, p.y + Math.sin(p.facing) * 8);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // torch glow handled by the night pass
}

function drawWolf(ctx, w, time) {
  const wag = Math.sin(time * 8 + w.x) * 4;
  ctx.fillStyle = '#5a5f6b';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  const hd = Math.atan2(w.y - (w.py ?? w.y), w.x - (w.px ?? w.x));
  const hx = w.x + Math.cos(hd || 0) * 18;
  const hy = w.y + Math.sin(hd || 0) * 10;
  ctx.beginPath();
  ctx.arc(hx, hy, 9, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 6); ctx.lineTo(hx - 3, hy - 14); ctx.lineTo(hx, hy - 6);
  ctx.moveTo(hx + 6, hy - 6); ctx.lineTo(hx + 3, hy - 14); ctx.lineTo(hx, hy - 6);
  ctx.fill();
  // tail
  ctx.strokeStyle = '#5a5f6b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w.x - 18, w.y);
  ctx.quadraticCurveTo(w.x - 28, w.y - 6 + wag, w.x - 30, w.y + 2 + wag);
  ctx.stroke();
  // glowing eyes
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.arc(hx - 3, hy - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(hx + 4, hy - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (w.growl > 0) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GRRR', w.x, w.y - 22);
  }
}

/** Draw the whole scene. `cam` is {x, y} top-left of the viewport. */
export function render(ctx, view, state) {
  const { world, player: p, wolves, clock, time, mouse, messages } = state;
  const { w, h } = view;
  const cam = {
    x: Math.max(0, Math.min(2400 - w, p.x - w / 2)),
    y: Math.max(0, Math.min(1800 - h, p.y - h / 2)),
  };
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // grass checker
  const tile = 120;
  for (let ty = Math.floor(cam.y / tile) * tile; ty < cam.y + h + tile; ty += tile) {
    for (let tx = Math.floor(cam.x / tile) * tile; tx < cam.x + w + tile; tx += tile) {
      ctx.fillStyle = ((tx / tile + ty / tile) % 2 === 0) ? GRASS_A : GRASS_B;
      ctx.fillRect(tx, ty, tile, tile);
    }
  }
  // pond
  ctx.fillStyle = '#3d7ea6';
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.r, world.pond.r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5aa3c8';
  ctx.beginPath();
  ctx.ellipse(world.pond.x - 20, world.pond.y - 12, world.pond.r * 0.7, world.pond.r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // ridge stones
  ctx.fillStyle = '#6f6f78';
  for (const s of world.ridge) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // flowers
  for (const f of world.flowers) {
    ctx.fillStyle = (f.x + f.y) % 3 === 0 ? '#e8e36a' : '#d97ba8';
    ctx.fillRect(f.x, f.y, 3, 3);
  }
  // gather nodes
  for (const t of world.trees) if (t.hp > 0) drawTree(ctx, t, time);
  for (const r of world.rocks) if (r.hp > 0) drawRock(ctx, r);
  for (const b of world.bushes) drawBush(ctx, b);
  // buildings
  for (const b of world.buildings) drawBuilding(ctx, b, time);
  // build ghost
  if (p.buildMode && mouse.inWorld) {
    const gx = mouse.wx, gy = mouse.wy;
    const ok = Math.hypot(gx - p.x, gy - p.y) <= 170 && canAffordGhost(p, state);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ok ? '#7dd87d' : '#e05a5a';
    ctx.beginPath();
    ctx.arc(gx, gy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(BUILDINGS[p.selected].name, gx, gy - 30);
  }
  // wolves then player (player on top)
  for (const wolf of wolves) {
    if (!wolf.dead) { wolf.px = wolf.x; wolf.py = wolf.y; drawWolf(ctx, wolf, time); }
  }
  if (!p.dead) drawPlayer(ctx, p, time);
  ctx.restore();

  // ---- night darkness with warm light holes ----
  const dark = darkness(clock);
  if (dark > 0.01) {
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const o = off.getContext('2d');
    o.fillStyle = `rgba(8, 14, 38, ${dark})`;
    o.fillRect(0, 0, w, h);
    o.globalCompositeOperation = 'destination-out';
    const lights = [[p.x - cam.x, p.y - cam.y, 150]];
    for (const b of world.buildings) {
      if (b.kind === 'campfire') lights.push([b.x - cam.x, b.y - cam.y, 210]);
    }
    for (const [lx, ly, lr] of lights) {
      const g = o.createRadialGradient(lx, ly, 10, lx, ly, lr);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      o.fillStyle = g;
      o.beginPath();
      o.arc(lx, ly, lr, 0, Math.PI * 2);
      o.fill();
    }
    ctx.drawImage(off, 0, 0);
  }

  drawHud(ctx, view, state);
  drawMessages(ctx, view, messages);
  if (state.showTitle) drawTitle(ctx, view, state);
  if (p.dead) drawGameOver(ctx, view, state);
}

function canAffordGhost(p) {
  const b = BUILDINGS[p.selected];
  return p.wood >= b.wood && p.stone >= b.stone;
}

function drawHud(ctx, view, state) {
  const { player: p, clock, world } = state;
  const { w, h } = view;
  // top-left bars
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(10, 10, 250, 64);
  bar(ctx, 18, 18, 200, 16, p.hp / p.maxHp, p.hp < 30 ? '#e05a5a' : '#5ec95e', `❤ ${Math.ceil(p.hp)}`);
  bar(ctx, 18, 40, 200, 16, p.hunger / p.maxHunger, p.hunger < 30 ? '#e09a3a' : '#e8c85a', `🍖 ${Math.ceil(p.hunger)}`);
  // day + clock dial, top centre
  const prog = dayProgress(clock);
  const night = prog >= DAY_FRACTION;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(w / 2 - 130, 10, 260, 44);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${dayNumber(clock)} — ${night ? '🌙 Night' : '☀️ Day'}`, w / 2, 28);
  ctx.strokeStyle = '#888';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2 + 108, 32, 12, 0, Math.PI * 2);
  ctx.stroke();
  const ang = prog * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = night ? '#ffd76a' : '#ffdf5e';
  ctx.beginPath();
  ctx.arc(w / 2 + 108 + Math.cos(ang) * 12, 32 + Math.sin(ang) * 12, 5, 0, Math.PI * 2);
  ctx.fill();
  // inventory, bottom-left
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(10, h - 58, 300, 48);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`🪵 Wood ${p.wood}    🪨 Stone ${p.stone}    🫐 Berry ${p.berry}  (Q: eat)`, 18, h - 30);
  // controls hint, bottom-right
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(w - 330, h - 58, 320, 48);
  ctx.fillStyle = '#ddd';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Click/E gather & fight · B build', w - 18, h - 38);
  ctx.fillText('1 campfire · 2 shelter · 3 wall · Q eat berry', w - 18, h - 18);
  // build bar
  if (p.buildMode) {
    const bw = 430, bx = w / 2 - bw / 2, by = h - 118;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, by, bw, 52);
    let x = bx + 12;
    for (const [kind, b] of Object.entries(BUILDINGS)) {
      const sel = p.selected === kind;
      const afford = p.wood >= b.wood && p.stone >= b.stone;
      ctx.fillStyle = sel ? '#3d6b35' : '#222';
      ctx.fillRect(x, by + 8, 128, 36);
      ctx.fillStyle = afford ? '#fff' : '#999';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`[${b.key}] ${b.name}`, x + 8, by + 22);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`${b.wood}🪵${b.stone ? ` ${b.stone}🪨` : ''}`, x + 8, by + 37);
      x += 136;
    }
  }
  // wolf warning at night
  if (night && state.wolves.some((w) => !w.dead)) {
    ctx.fillStyle = '#ff5a5a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ Wolves are hunting — stay near your campfire! ⚠', w / 2, 78);
  }
  // score line
  ctx.fillStyle = '#fff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${Math.floor(p.score)} · gathered ${p.gathered} · built ${p.built} · wolves slain ${p.wolvesSlain}`, 18, 92);
}

function drawMessages(ctx, view, messages) {
  const { w } = view;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  messages.slice(-3).forEach((m, i) => {
    ctx.globalAlpha = Math.max(0, 1 - (Date.now() - m.at) / 3500);
    ctx.fillStyle = '#fff';
    ctx.fillText(m.text, w / 2, 110 + i * 22);
  });
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, view, state) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL SURVIVAL', w / 2, h / 2 - 60);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Gather by day. Build by dusk. Survive the wolves by night.', w / 2, h / 2 - 20);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ddd';
  ctx.fillText('WASD to move · Click or E to gather & fight · B to build · Q to eat a berry', w / 2, h / 2 + 18);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Click anywhere to begin', w / 2, h / 2 + 56);
}

function drawGameOver(ctx, view, state) {
  const { w, h } = view;
  const p = state.player;
  ctx.fillStyle = 'rgba(20,0,0,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ff6a5a';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('You did not survive the night…', w / 2, h / 2 - 40);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    `Survived ${dayNumber(state.clock) - 1} day${dayNumber(state.clock) === 2 ? '' : 's'} · score ${Math.floor(p.score)} · gathered ${p.gathered} · built ${p.built} · wolves slain ${p.wolvesSlain}`,
    w / 2, h / 2 + 4,
  );
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to try again', w / 2, h / 2 + 44);
}
