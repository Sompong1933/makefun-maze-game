// MOTHLIGHT MAZE entry point: canvas, game loop, screens, and wiring
// input + sound + particles to the world. Keyboard and mouse, offline.

import { VIEW, PLAY } from './config.js';
import { createWorld, startRun, startLevel, nextLevel, updateWorld, dropChalk, clickToWalk, say } from './world.js';
import { Renderer, cellGeometry } from './render.js';
import { Input } from './input.js';
import { GardenAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const renderer = new Renderer(ctx);
const audio = new GardenAudio();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let world;
let revealAll = false;
if (shot) {
  ({ world, revealAll } = stageShot(shot));
} else {
  world = createWorld();
  startLevel(world, 0);
  world.screen = 'title';
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = Math.round(VIEW.w * scale * Math.min(2, window.devicePixelRatio || 1));
  canvas.height = Math.round(VIEW.h * scale * Math.min(2, window.devicePixelRatio || 1));
}
window.addEventListener('resize', resize);
resize();

function advance() {
  audio.ensure();
  if (world.screen === 'title' || world.screen === 'won') startRun(world);
  else if (world.screen === 'levelDone') nextLevel(world);
  else if (world.screen === 'paused') world.screen = 'play';
}

const input = new Input(canvas, {
  onKey(key) {
    audio.ensure();
    if (key === 'enter') advance();
    else if (key === ' ') { if (world.screen === 'play') dropChalk(world); else advance(); }
    else if (key === 'p' || key === 'escape') {
      if (world.screen === 'play') world.screen = 'paused';
      else if (world.screen === 'paused') world.screen = 'play';
    } else if (key === 'm') {
      const muted = audio.toggleMute();
      say(world, muted ? 'Sound off. The moth hums silently.' : 'Sound on.');
    } else if (key === 'r' && (world.screen === 'play' || world.screen === 'paused')) {
      startLevel(world, world.levelIndex);
      world.screen = 'play';
      say(world, 'Garden regrown. Same hedges, fresh clock.');
    }
  },
  onClick(mx, my) {
    audio.ensure();
    if (world.screen !== 'play') { advance(); return; }
    const g = cellGeometry(world.level);
    const cellX = Math.floor((mx - g.ox) / g.cell);
    const cellY = Math.floor((my - g.oy) / g.cell);
    if (mx >= PLAY.x && mx <= PLAY.x + PLAY.w && my >= PLAY.y && my <= PLAY.y + PLAY.h)
      clickToWalk(world, cellX, cellY);
  },
});

const EVENT_FX = {
  jar: '#2dd4bf', key: '#fbbf24', lantern: '#fde68a', thorn: '#fb7185',
  sting: '#a78bfa', locked: '#7dd3fc', chalk: '#ffffff', route: '#fbbf24', gate: '#e0f2fe',
};

let last = performance.now();
let frames = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) updateWorld(world, input, dt);
  // World events -> sound + particle bursts at the cell
  for (const event of world.events.splice(0)) {
    audio.effect(event.type);
    const g = cellGeometry(world.level);
    renderer.burst(
      g.ox + (event.x + 0.5) * g.cell,
      g.oy + (event.y + 0.5) * g.cell,
      EVENT_FX[event.type] || '#ffffff',
      event.type === 'gate' ? 60 : 16,
    );
    status.textContent = world.level.message;
  }
  audio.music(now);
  ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
  renderer.draw(world, input, now, shot ? 0 : dt, revealAll);
  frames++;
  if (shot && frames === 12) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
