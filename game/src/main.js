// Emberfall Survival — bootstrap, game loop and input.
// Wires the world, the player, the wolves and the renderer together:
// WASD to move, click or E to gather and fight, B for the build menu,
// 1/2/3 to pick a building, Q to eat a berry, R to restart after death.

import { WORLD_W, WORLD_H, isNight, dayNumber } from './world.js';
import { makePlayer, movePlayer, gather, eatBerry, placeBuilding, tickNeeds, nearCampfire, insideShelter } from './player.js';
import { spawnWolf, wolfQuota, tickWolves, attackWolves } from './wolves.js';
import { render } from './render.js';
import { sceneFromUrl, makeScene } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const { scene, seed } = sceneFromUrl();
const initial = makeScene(scene, seed);
const rng = (() => {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();

const state = {
  world: initial.world,
  player: initial.player,
  wolves: initial.wolves || [],
  clock: initial.clock,
  time: 0,
  messages: [],
  showTitle: initial.showTitle,
  mouse: { x: 0, y: 0, wx: 0, wy: 0, inWorld: false },
  started: !initial.showTitle,
  spawnTimer: 0,
  announcedNight: false,
};

function say(text) {
  state.messages.push({ text, at: Date.now() });
  if (state.messages.length > 5) state.messages.shift();
  statusEl.textContent = text;
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// ---- input ----
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  const p = state.player;
  if (e.code === 'KeyR' && p.dead) { restart(); return; }
  if (!state.started || p.dead) return;
  if (e.code === 'KeyE') {
    const msg = gather(p, state.world);
    if (msg) say(msg);
    else {
      const slain = attackWolves(p, state.wolves);
      if (slain > 0) { p.wolvesSlain += slain; p.score += slain * 15; say(`Wolf slain! +${slain * 15} score`); }
    }
  }
  if (e.code === 'KeyQ') say(eatBerry(p));
  if (e.code === 'KeyB') { p.buildMode = !p.buildMode; say(p.buildMode ? 'Build menu — pick 1/2/3, click to place' : 'Build menu closed'); }
  if (e.code === 'Digit1') { p.selected = 'campfire'; p.buildMode = true; }
  if (e.code === 'Digit2') { p.selected = 'shelter'; p.buildMode = true; }
  if (e.code === 'Digit3') { p.selected = 'wall'; p.buildMode = true; }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function worldPoint(clientX, clientY) {
  const cam = {
    x: Math.max(0, Math.min(WORLD_W - canvas.width, state.player.x - canvas.width / 2)),
    y: Math.max(0, Math.min(WORLD_H - canvas.height, state.player.y - canvas.height / 2)),
  };
  return { wx: cam.x + clientX, wy: cam.y + clientY };
}

canvas.addEventListener('mousemove', (e) => {
  const w = worldPoint(e.clientX, e.clientY);
  state.mouse = { x: e.clientX, y: e.clientY, wx: w.wx, wy: w.wy, inWorld: true };
});
canvas.addEventListener('mousedown', (e) => {
  if (!state.started) { state.started = true; state.showTitle = false; return; }
  const p = state.player;
  if (p.dead) return;
  const w = worldPoint(e.clientX, e.clientY);
  if (p.buildMode) {
    say(placeBuilding(p, state.world, p.selected, w.wx, w.wy));
    return;
  }
  // Click: fight a wolf in reach, else gather the nearest node.
  const nearWolf = state.wolves.find((wolf) => !wolf.dead && Math.hypot(wolf.x - p.x, wolf.y - p.y) < 120);
  if (nearWolf) {
    const slain = attackWolves(p, state.wolves);
    if (slain > 0) { p.wolvesSlain += slain; p.score += slain * 15; say(`Wolf slain! +${slain * 15} score`); }
    return;
  }
  const msg = gather(p, state.world);
  if (msg) say(msg);
});

function restart() {
  const fresh = makeScene('play', seed);
  state.world = fresh.world;
  state.player = makePlayer(WORLD_W / 2, WORLD_H / 2);
  state.wolves = [];
  state.clock = 12;
  state.messages = [];
  state.showTitle = false;
  state.started = true;
  state.announcedNight = false;
  say('A new dawn. Survive.');
}

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  const p = state.player;

  if (state.started && !p.dead) {
    state.clock += dt;
    movePlayer(p, keys, dt, WORLD_W, WORLD_H);
    tickNeeds(p, dt, nearCampfire(p, state.world), insideShelter(p, state.world));

    // Night spawns: keep the quota of wolves hunting until dawn.
    if (isNight(state.clock)) {
      if (!state.announcedNight) {
        state.announcedNight = true;
        say('Night falls — wolves are coming!');
      }
      state.spawnTimer -= dt;
      const alive = state.wolves.filter((w) => !w.dead).length;
      if (alive < wolfQuota(dayNumber(state.clock)) && state.spawnTimer <= 0) {
        state.wolves.push(spawnWolf(WORLD_W, WORLD_H, dayNumber(state.clock), rng));
        state.spawnTimer = 2.5;
      }
    } else {
      state.announcedNight = false;
      // Dawn clears the night's wolves; the survivor earned the day.
      if (state.wolves.some((w) => !w.dead)) {
        state.wolves = state.wolves.filter((w) => w.dead);
        p.score += 25;
        say(`Dawn breaks — survived the night! +25 score`);
      }
    }
    const dmg = tickWolves(state.wolves, p, state.world, dt);
    if (dmg > 0) {
      p.hp = Math.max(0, p.hp - dmg);
      say('Bitten! Get to your campfire!');
      if (p.hp <= 0) p.dead = true;
    }
    // Berry bushes regrow.
    for (const b of state.world.bushes) {
      if (b.berries === 0 && b.regrow > 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = 2;
      }
    }
    // Score trickles with survival.
    p.score += dt * 0.4;
  }

  render(ctx, { w: canvas.width, h: canvas.height }, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
