// Drawing the moonlit garden: stone paths, blossom hedges, lantern light,
// fog that remembers, the keeper and her moth, and the HUD panel whose
// map fills in as you explore. All art is canvas shapes — no assets.

import { VIEW, PLAY, PANEL, PALETTE as C, TUNING, formatTime } from './config.js';
import { N, E, S, W } from './maze.js';
import { cellHash } from './random.js';
import { exploredFraction } from './world.js';

export function cellGeometry(level) {
  const { cols, rows } = level.maze;
  const cell = Math.min(PLAY.w / cols, PLAY.h / rows);
  return {
    cell,
    ox: PLAY.x + (PLAY.w - cell * cols) / 2,
    oy: PLAY.y + (PLAY.h - cell * rows) / 2,
    cols, rows,
  };
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.particles = [];
  }

  burst(x, y, colour, count = 18, speed = 90) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
        life: 0.7 + Math.random() * 0.7, age: 0, colour, size: 2 + Math.random() * 3,
      });
    }
  }

  draw(world, input, now, dt, revealAll = false) {
    const ctx = this.ctx;
    ctx.fillStyle = C.night;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    this.drawStars(now);
    const level = world.level;
    if (level) {
      this.drawGarden(world, input, now, revealAll);
      this.drawPanel(world, now);
    }
    this.drawParticles(dt);
    if (world.screen === 'title') this.drawTitle(world, now);
    if (world.screen === 'levelDone') this.drawLevelDone(world, now);
    if (world.screen === 'won') this.drawWon(world, now);
    if (world.screen === 'paused') this.overlay('Paused', 'P or Enter to keep walking · R restarts the garden');
  }

  drawStars(now) {
    const ctx = this.ctx;
    for (let i = 0; i < 90; i++) {
      const x = cellHash(i, 7, 1) * VIEW.w, y = cellHash(i, 13, 2) * VIEW.h;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(now * 0.7 + i));
      ctx.fillStyle = '#c7d7ff';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  drawGarden(world, input, now, revealAll) {
    const ctx = this.ctx;
    const level = world.level;
    const g = cellGeometry(level);
    const { cols, rows, walls } = level.maze;
    const seen = (x, y) => revealAll || level.explored[y * cols + x];
    const X = (cx) => g.ox + cx * g.cell;
    const Y = (cy) => g.oy + cy * g.cell;

    // Garden bed
    ctx.fillStyle = '#081426';
    roundRect(ctx, PLAY.x - 6, PLAY.y - 6, PLAY.w + 12, PLAY.h + 12, 18); ctx.fill();
    ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2;
    roundRect(ctx, PLAY.x - 6, PLAY.y - 6, PLAY.w + 12, PLAY.h + 12, 18); ctx.stroke();

    // Stone path floors (explored) / dark gloom (unexplored)
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (!seen(x, y)) {
        ctx.fillStyle = (x + y) % 2 ? '#0a1128' : '#0c1430';
        ctx.fillRect(X(x), Y(y), g.cell, g.cell);
        if (cellHash(x, y, 9) > 0.86) {
          ctx.fillStyle = 'rgba(167,139,250,0.35)';
          ctx.beginPath(); ctx.arc(X(x) + g.cell * cellHash(x, y, 10), Y(y) + g.cell * cellHash(x, y, 11), 1.8, 0, 7); ctx.fill();
        }
        continue;
      }
      ctx.fillStyle = (x + y) % 2 ? C.stoneA : C.stoneB;
      ctx.fillRect(X(x), Y(y), g.cell, g.cell);
      ctx.strokeStyle = C.stoneEdge; ctx.lineWidth = 1;
      ctx.strokeRect(X(x) + 0.5, Y(y) + 0.5, g.cell - 1, g.cell - 1);
      // worn speckles + the odd fallen petal
      for (let i = 0; i < 3; i++) {
        const hx = cellHash(x, y, 20 + i), hy = cellHash(x, y, 30 + i);
        ctx.fillStyle = i === 0 && hx > 0.7 ? 'rgba(249,168,212,0.5)' : 'rgba(190,205,255,0.16)';
        ctx.beginPath(); ctx.arc(X(x) + hx * g.cell, Y(y) + hy * g.cell, 1.6, 0, 7); ctx.fill();
      }
    }

    // Click-to-walk route thread
    if (level.clickPath.length) {
      ctx.strokeStyle = 'rgba(251,191,36,0.75)';
      ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(X(level.player.px), Y(level.player.py));
      for (const [cx, cy] of level.clickPath) ctx.lineTo(X(cx + 0.5), Y(cy + 0.5));
      ctx.stroke(); ctx.setLineDash([]);
    }

    // Chalk marks
    for (const key of level.chalk) {
      const [cx, cy] = key.split(',').map(Number);
      if (!seen(cx, cy)) continue;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      const px = X(cx + 0.5), py = Y(cy + 0.5), r = g.cell * 0.22;
      ctx.beginPath();
      ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
      ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
      ctx.stroke();
    }

    for (const t of level.thorns) if (seen(t.x, t.y)) this.drawThorns(X(t.x + 0.5), Y(t.y + 0.5), g.cell, t.x, t.y);
    for (const jar of level.jars) if (!jar.taken && seen(jar.x, jar.y)) this.drawJar(X(jar.x + 0.5), Y(jar.y + 0.5), g.cell, now);
    for (const lamp of level.lanterns) if (seen(lamp.x, lamp.y)) this.drawLanternPost(X(lamp.x + 0.5), Y(lamp.y + 0.5), g.cell, lamp.lit, now);
    if (!level.hasKey && seen(level.keyCell[0], level.keyCell[1]))
      this.drawKey(X(level.keyCell[0] + 0.5), Y(level.keyCell[1] + 0.5), g.cell, now);
    if (seen(level.gate[0], level.gate[1]))
      this.drawMoonGate(X(level.gate[0] + 0.5), Y(level.gate[1] + 0.5), g.cell, level, now);
    // Start marker
    if (seen(level.start[0], level.start[1]))
      label(ctx, 'START', X(level.start[0] + 0.5), Y(level.start[1] + 0.82), C.teal);

    // Hedges: thick blossom walls on every walled edge touching explored ground
    const hedge = (x1, y1, x2, y2, salt) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = C.hedgeDeep; ctx.lineWidth = g.cell * 0.34;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = C.hedge; ctx.lineWidth = g.cell * 0.27;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(34,197,94,0.55)'; ctx.lineWidth = g.cell * 0.11;
      ctx.beginPath(); ctx.moveTo(x1, y1 - g.cell * 0.05); ctx.lineTo(x2, y2 - g.cell * 0.05); ctx.stroke();
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const hx = x1 + (x2 - x1) * t, hy = y1 + (y2 - y1) * t;
        const h = cellHash(Math.round(hx), Math.round(hy), salt);
        if (h > 0.55) {
          ctx.fillStyle = h > 0.85 ? C.blossom : 'rgba(74,222,128,0.8)';
          ctx.beginPath(); ctx.arc(hx + (h - 0.7) * 8, hy + (cellHash(i, salt, 3) - 0.5) * g.cell * 0.16, g.cell * 0.055, 0, 7); ctx.fill();
        }
      }
    };
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const w = walls[y * cols + x];
      if ((w & N) && (seen(x, y) || (y > 0 && seen(x, y - 1)))) hedge(X(x), Y(y), X(x + 1), Y(y), x * 3 + y);
      if ((w & W) && (seen(x, y) || (x > 0 && seen(x - 1, y)))) hedge(X(x), Y(y), X(x), Y(y + 1), x + y * 5);
      if (x === cols - 1 && (w & E) && seen(x, y)) hedge(X(x + 1), Y(y), X(x + 1), Y(y + 1), 91 + y);
      if (y === rows - 1 && (w & S) && seen(x, y)) hedge(X(x), Y(y + 1), X(x + 1), Y(y + 1), 57 + x);
    }

    for (const wisp of level.wisps) {
      if (seen(Math.floor(wisp.px), Math.floor(wisp.py)))
        this.drawWisp(X(wisp.px), Y(wisp.py), g.cell, now + wisp.phase);
    }

    // Lantern light + remembered gloom
    const px = X(level.player.px), py = Y(level.player.py);
    if (!revealAll) {
      const radius = TUNING.sightCells * g.cell;
      const grad = ctx.createRadialGradient(px, py, radius * 0.25, px, py, radius);
      grad.addColorStop(0, 'rgba(4,8,22,0)');
      grad.addColorStop(0.65, 'rgba(4,8,22,0.18)');
      grad.addColorStop(1, 'rgba(4,8,22,0.52)');
      ctx.fillStyle = grad;
      ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
      // Warm lantern pool
      const warm = ctx.createRadialGradient(px, py, 4, px, py, radius * 0.72);
      warm.addColorStop(0, 'rgba(251,191,36,0.20)');
      warm.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = warm;
      ctx.beginPath(); ctx.arc(px, py, radius * 0.72, 0, 7); ctx.fill();
      // Mouse aim: the moth flutters toward the cursor, widening the light
      if (input?.mouse.inside && world.screen === 'play') {
        const mx = input.mouse.x, my = input.mouse.y;
        if (mx > PLAY.x && mx < PLAY.x + PLAY.w && my > PLAY.y && my < PLAY.y + PLAY.h) {
          const beam = ctx.createRadialGradient(mx, my, 2, mx, my, g.cell * 1.7);
          beam.addColorStop(0, 'rgba(254,243,199,0.16)');
          beam.addColorStop(1, 'rgba(254,243,199,0)');
          ctx.fillStyle = beam;
          ctx.beginPath(); ctx.arc(mx, my, g.cell * 1.7, 0, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(254,243,199,0.35)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(mx, my, 9 + Math.sin(now * 4) * 1.5, 0, 7); ctx.stroke();
        }
      }
    }
    if (level.stingFlash > 0) {
      ctx.fillStyle = `rgba(167,139,250,${0.28 * Math.min(1, level.stingFlash)})`;
      ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
    }

    this.drawKeeper(px, py, g.cell, level, now);
  }

  drawThorns(px, py, cell, cx, cy) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#1c1030'; ctx.lineWidth = cell * 0.09; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const h = cellHash(cx, cy, 40 + i);
      ctx.beginPath();
      ctx.moveTo(px - cell * 0.34 + h * cell * 0.2, py + cell * 0.3);
      ctx.quadraticCurveTo(px + (h - 0.5) * cell * 0.7, py - cell * 0.1, px + (h - 0.35) * cell * 0.75, py - cell * 0.34);
      ctx.stroke();
    }
    ctx.fillStyle = C.rose;
    for (let i = 0; i < 4; i++) {
      const h = cellHash(cx, cy, 50 + i);
      ctx.beginPath(); ctx.arc(px + (h - 0.5) * cell * 0.6, py + (cellHash(cy, cx, 51 + i) - 0.5) * cell * 0.55, cell * 0.05, 0, 7); ctx.fill();
    }
  }

  drawJar(px, py, cell, now) {
    const ctx = this.ctx;
    const bob = Math.sin(now * 2.4 + px) * cell * 0.04;
    const glow = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, cell * 0.85);
    glow.addColorStop(0, 'rgba(45,212,191,0.4)'); glow.addColorStop(1, 'rgba(45,212,191,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py + bob, cell * 0.85, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(204,251,241,0.28)';
    ctx.strokeStyle = 'rgba(153,246,228,0.9)'; ctx.lineWidth = 2;
    roundRect(ctx, px - cell * 0.17, py - cell * 0.22 + bob, cell * 0.34, cell * 0.44, cell * 0.09);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.teal;
    for (let i = 0; i < 4; i++) {
      const a = now * 3 + i * 1.7;
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * cell * 0.09, py + bob + Math.sin(a * 1.3) * cell * 0.13, cell * 0.045, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#134e4a';
    ctx.fillRect(px - cell * 0.19, py - cell * 0.3 + bob, cell * 0.38, cell * 0.09);
  }

  drawLanternPost(px, py, cell, lit, now) {
    const ctx = this.ctx;
    if (lit) {
      const glow = ctx.createRadialGradient(px, py - cell * 0.2, 2, px, py - cell * 0.2, cell * 1.15);
      glow.addColorStop(0, 'rgba(251,191,36,0.42)'); glow.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px, py - cell * 0.2, cell * 1.15, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#3b2f1d'; ctx.lineWidth = cell * 0.08; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py + cell * 0.36); ctx.lineTo(px, py - cell * 0.34); ctx.stroke();
    ctx.fillStyle = lit ? C.goldHi : '#475569';
    ctx.strokeStyle = lit ? C.amber : '#334155'; ctx.lineWidth = 2;
    roundRect(ctx, px - cell * 0.13, py - cell * 0.34, cell * 0.26, cell * 0.3, 4);
    ctx.fill(); ctx.stroke();
    if (lit) {
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath(); ctx.arc(px, py - cell * 0.19, cell * 0.06 + Math.sin(now * 9 + px) * 1, 0, 7); ctx.fill();
    }
  }

  drawKey(px, py, cell, now) {
    const ctx = this.ctx;
    const bob = Math.sin(now * 3) * cell * 0.05;
    const glow = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, cell * 0.95);
    glow.addColorStop(0, 'rgba(251,191,36,0.5)'); glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py + bob, cell * 0.95, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(px, py + bob);
    ctx.rotate(-0.6 + Math.sin(now * 2) * 0.12);
    ctx.strokeStyle = C.gold; ctx.fillStyle = C.gold; ctx.lineWidth = cell * 0.09; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-cell * 0.16, 0, cell * 0.15, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-cell * 0.03, 0); ctx.lineTo(cell * 0.34, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cell * 0.24, 0); ctx.lineTo(cell * 0.24, cell * 0.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cell * 0.34, 0); ctx.lineTo(cell * 0.34, cell * 0.2); ctx.stroke();
    ctx.restore();
    label(ctx, 'BRASS KEY', px, py - cell * 0.52 + bob, C.goldHi);
  }

  drawMoonGate(px, py, cell, level, now) {
    const ctx = this.ctx;
    const pulse = 0.75 + Math.sin(now * 2.6) * 0.25;
    const glow = ctx.createRadialGradient(px, py, 2, px, py, cell * 1.5);
    glow.addColorStop(0, `rgba(125,211,252,${0.5 * pulse})`);
    glow.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, cell * 1.5, 0, 7); ctx.fill();
    // Stone pillars + arch
    ctx.fillStyle = '#334155';
    ctx.fillRect(px - cell * 0.42, py - cell * 0.1, cell * 0.17, cell * 0.52);
    ctx.fillRect(px + cell * 0.25, py - cell * 0.1, cell * 0.17, cell * 0.52);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px - cell * 0.46, py + cell * 0.36, cell * 0.25, cell * 0.09);
    ctx.fillRect(px + cell * 0.21, py + cell * 0.36, cell * 0.25, cell * 0.09);
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = cell * 0.15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(px, py - cell * 0.08, cell * 0.34, Math.PI, 0); ctx.stroke();
    // Shimmering doorway
    const door = ctx.createLinearGradient(px, py - cell * 0.42, px, py + cell * 0.42);
    door.addColorStop(0, level.hasKey ? 'rgba(224,242,254,0.95)' : 'rgba(125,211,252,0.55)');
    door.addColorStop(1, 'rgba(56,130,246,0.25)');
    ctx.fillStyle = door;
    ctx.beginPath();
    ctx.moveTo(px - cell * 0.25, py + cell * 0.42);
    ctx.lineTo(px - cell * 0.25, py - cell * 0.08);
    ctx.arc(px, py - cell * 0.08, cell * 0.25, Math.PI, 0);
    ctx.lineTo(px + cell * 0.25, py + cell * 0.42);
    ctx.closePath(); ctx.fill();
    // Crescent crest
    ctx.fillStyle = C.moon;
    ctx.beginPath(); ctx.arc(px, py - cell * 0.52, cell * 0.13, 0, 7); ctx.fill();
    ctx.fillStyle = '#0b1226';
    ctx.beginPath(); ctx.arc(px + cell * 0.06, py - cell * 0.55, cell * 0.11, 0, 7); ctx.fill();
    if (!level.hasKey) {
      // Padlock
      ctx.fillStyle = C.gold;
      roundRect(ctx, px - cell * 0.11, py + cell * 0.02, cell * 0.22, cell * 0.19, 3); ctx.fill();
      ctx.strokeStyle = C.gold; ctx.lineWidth = cell * 0.055;
      ctx.beginPath(); ctx.arc(px, py + cell * 0.02, cell * 0.085, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#451a03';
      ctx.beginPath(); ctx.arc(px, py + cell * 0.11, cell * 0.035, 0, 7); ctx.fill();
    }
    label(ctx, level.hasKey ? 'MOON GATE — OPEN!' : 'MOON GATE · EXIT', px, py - cell * 0.78, C.moon);
  }

  drawWisp(px, py, cell, now) {
    const ctx = this.ctx;
    const bob = Math.sin(now * 3.2) * cell * 0.06;
    const glow = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, cell * 0.8);
    glow.addColorStop(0, 'rgba(167,139,250,0.45)'); glow.addColorStop(1, 'rgba(167,139,250,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py + bob, cell * 0.8, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(139,92,246,0.92)';
    ctx.beginPath();
    ctx.arc(px, py - cell * 0.05 + bob, cell * 0.24, Math.PI, 0);
    for (let i = 0; i <= 4; i++) {
      const x = px + cell * 0.24 - i * cell * 0.12;
      ctx.quadraticCurveTo(x - cell * 0.06, py + cell * (i % 2 ? 0.16 : 0.3) + bob, x - cell * 0.12, py + cell * 0.2 + bob);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ede9fe';
    ctx.beginPath();
    ctx.arc(px - cell * 0.09, py - cell * 0.08 + bob, cell * 0.045, 0, 7);
    ctx.arc(px + cell * 0.09, py - cell * 0.08 + bob, cell * 0.045, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#2e1065';
    ctx.beginPath();
    ctx.arc(px - cell * 0.09, py - cell * 0.07 + bob, cell * 0.02, 0, 7);
    ctx.arc(px + cell * 0.09, py - cell * 0.07 + bob, cell * 0.02, 0, 7);
    ctx.fill();
  }

  drawKeeper(px, py, cell, level, now) {
    const ctx = this.ctx;
    const p = level.player;
    const bob = Math.sin(now * 11) * cell * 0.03 * p.moving;
    const s = cell / 34; // scale unit
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(px, py + 13 * s, 11 * s, 4.5 * s, 0, 0, 7); ctx.fill();
    // Cloak
    const cloak = ctx.createLinearGradient(px, py - 16 * s, px, py + 14 * s);
    cloak.addColorStop(0, '#0f766e'); cloak.addColorStop(1, '#134e4a');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(px, py - 17 * s + bob);
    ctx.quadraticCurveTo(px + 13 * s, py - 6 * s + bob, px + 10 * s, py + 13 * s);
    ctx.quadraticCurveTo(px, py + 16 * s, px - 10 * s, py + 13 * s);
    ctx.quadraticCurveTo(px - 13 * s, py - 6 * s + bob, px, py - 17 * s + bob);
    ctx.fill();
    ctx.strokeStyle = 'rgba(45,212,191,0.7)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
    // Hood + face
    ctx.fillStyle = '#115e59';
    ctx.beginPath(); ctx.arc(px, py - 12 * s + bob, 8.5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#fde8d7';
    ctx.beginPath(); ctx.arc(px + p.facing * 1.5 * s, py - 11 * s + bob, 5.6 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(px + p.facing * 3.4 * s - 2 * s, py - 11.5 * s + bob, 1.1 * s, 0, 7);
    ctx.arc(px + p.facing * 3.4 * s + 2.4 * s, py - 11.5 * s + bob, 1.1 * s, 0, 7);
    ctx.fill();
    // Scarf
    ctx.fillStyle = C.rose;
    roundRect(ctx, px - 6 * s, py - 6.5 * s + bob, 12 * s, 3.6 * s, 2 * s); ctx.fill();
    // Lantern in hand
    const lx = px + p.facing * 13 * s, ly = py + 2 * s + Math.sin(now * 7) * 1.6 * s;
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26 * s);
    glow.addColorStop(0, 'rgba(253,230,138,0.75)'); glow.addColorStop(1, 'rgba(253,230,138,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 26 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.moveTo(px + p.facing * 7 * s, py - 2 * s + bob); ctx.lineTo(lx, ly - 6 * s); ctx.stroke();
    ctx.fillStyle = C.goldHi;
    roundRect(ctx, lx - 4.5 * s, ly - 6 * s, 9 * s, 11 * s, 2 * s); ctx.fill();
    ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6 * s;
    roundRect(ctx, lx - 4.5 * s, ly - 6 * s, 9 * s, 11 * s, 2 * s); ctx.stroke();
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath(); ctx.arc(lx, ly - 0.5 * s, 2.4 * s, 0, 7); ctx.fill();
    // The moth companion, orbiting the lantern
    const ma = now * 2.6;
    const mx = lx + Math.cos(ma) * 15 * s, my = ly - 8 * s + Math.sin(ma * 1.7) * 6 * s;
    const flap = Math.sin(now * 26) * 0.7;
    ctx.fillStyle = 'rgba(254,243,199,0.95)';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(side * (0.5 + flap * 0.5));
      ctx.beginPath(); ctx.ellipse(side * 4.5 * s, 0, 5 * s, 2.6 * s, side * 0.4, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#92400e';
    ctx.beginPath(); ctx.ellipse(mx, my, 1.8 * s, 3.4 * s, 0, 0, 7); ctx.fill();
    if (level.hasKey) label(ctx, 'KEY ✓', px, py - cell * 0.72, C.goldHi);
  }

  drawPanel(world, now) {
    const ctx = this.ctx;
    const level = world.level;
    const { x, y, w, h } = PANEL;
    ctx.fillStyle = 'rgba(13,21,48,0.94)';
    roundRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 18); ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = C.moth;
    ctx.font = '800 30px Georgia, serif';
    ctx.fillText('MOTHLIGHT', x + 22, y + 44);
    ctx.fillStyle = C.teal;
    ctx.fillText('MAZE', x + 22 + ctx.measureText('MOTHLIGHT ').width, y + 44);
    ctx.fillStyle = C.dim;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`Garden ${world.levelIndex + 1} of 5 · ${level.spec.name}`, x + 22, y + 68);

    // Timed + counted run, big and unmissable
    const stat = (sx, sy, title, value, colour) => {
      ctx.fillStyle = C.faint;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillText(title, sx, sy);
      ctx.fillStyle = colour;
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.fillText(value, sx, sy + 36);
    };
    stat(x + 22, y + 98, '⏱ TIME', formatTime(level.time), level.time <= level.spec.par ? C.ink : C.rose);
    stat(x + 150, y + 98, '👣 STEPS', String(level.steps), C.ink);
    stat(x + 262, y + 98, 'PAR', formatTime(level.spec.par), C.dim);
    ctx.fillStyle = C.dim;
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(`🫙 Firefly jars  ${level.jarsTaken} / ${level.jars.length}`, x + 22, y + 162);
    ctx.fillStyle = level.hasKey ? C.goldHi : C.dim;
    ctx.fillText(level.hasKey ? '🗝 Key — gate open!' : '🗝 Key — not found', x + 208, y + 162);
    // Stamina
    ctx.fillStyle = C.faint;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('SPRINT (SHIFT)', x + 22, y + 184);
    ctx.fillStyle = '#1e2a52';
    roundRect(ctx, x + 22, y + 190, w - 44, 9, 5); ctx.fill();
    ctx.fillStyle = level.stamina > 25 ? C.teal : C.rose;
    roundRect(ctx, x + 22, y + 190, (w - 44) * (level.stamina / TUNING.staminaMax), 9, 5); ctx.fill();

    // The map that fills as you go
    const mapY = y + 216;
    ctx.fillStyle = C.ink;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('🗺  GARDEN MAP', x + 22, mapY);
    ctx.fillStyle = C.teal;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(exploredFraction(level) * 100)}% explored`, x + w - 22, mapY);
    ctx.textAlign = 'left';
    this.drawMinimap(level, x + 22, mapY + 12, w - 44, 252, now);

    // Message line
    const msgY = mapY + 12 + 252 + 16;
    ctx.fillStyle = 'rgba(251,191,36,0.12)';
    roundRect(ctx, x + 22, msgY, w - 44, 44, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.4)'; ctx.lineWidth = 1;
    roundRect(ctx, x + 22, msgY, w - 44, 44, 10); ctx.stroke();
    ctx.fillStyle = C.goldHi;
    ctx.font = '600 14.5px system-ui, sans-serif';
    wrapText(ctx, level.messageT > 0 ? level.message : 'Key first, then the moon gate. Mind the wisps.', x + 34, msgY + 19, w - 68, 18);

    ctx.fillStyle = C.dim;
    ctx.font = '600 13px system-ui, sans-serif';
    const lines = [
      'WASD / arrows — walk      Shift — sprint',
      'Click a path — walk there   Space — chalk mark',
      'P pause · M mute · R restart garden',
    ];
    lines.forEach((line, i) => ctx.fillText(line, x + 22, msgY + 72 + i * 20));
  }

  drawMinimap(level, x, y, w, h, now) {
    const ctx = this.ctx;
    const { cols, rows, walls } = level.maze;
    const cell = Math.min(w / cols, h / rows);
    const ox = x + (w - cell * cols) / 2, oy = y + (h - cell * rows) / 2;
    ctx.fillStyle = '#081026';
    roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 10); ctx.stroke();
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      if (!level.explored[cy * cols + cx]) continue;
      ctx.fillStyle = (cx + cy) % 2 ? '#2b3a6b' : '#25335e';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
    }
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = Math.max(1.6, cell * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      if (!level.explored[cy * cols + cx]) continue;
      const wbits = walls[cy * cols + cx];
      if (wbits & N) { ctx.moveTo(ox + cx * cell, oy + cy * cell); ctx.lineTo(ox + (cx + 1) * cell, oy + cy * cell); }
      if (wbits & W) { ctx.moveTo(ox + cx * cell, oy + cy * cell); ctx.lineTo(ox + cx * cell, oy + (cy + 1) * cell); }
      if (cx === cols - 1 && (wbits & E)) { ctx.moveTo(ox + (cx + 1) * cell, oy + cy * cell); ctx.lineTo(ox + (cx + 1) * cell, oy + (cy + 1) * cell); }
      if (cy === rows - 1 && (wbits & S)) { ctx.moveTo(ox + cx * cell, oy + (cy + 1) * cell); ctx.lineTo(ox + (cx + 1) * cell, oy + (cy + 1) * cell); }
    }
    ctx.stroke();
    const dot = (cx, cy, colour, r) => {
      ctx.fillStyle = colour;
      ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, 7); ctx.fill();
    };
    for (const key of level.chalk) {
      const [cx, cy] = key.split(',').map(Number);
      dot(cx, cy, '#ffffff', Math.max(2, cell * 0.16));
    }
    for (const jar of level.jars) if (!jar.taken && level.explored[jar.y * cols + jar.x]) dot(jar.x, jar.y, C.teal, Math.max(2.4, cell * 0.2));
    if (!level.hasKey && level.explored[level.keyCell[1] * cols + level.keyCell[0]])
      dot(level.keyCell[0], level.keyCell[1], C.gold, Math.max(3, cell * 0.26));
    if (level.explored[level.gate[1] * cols + level.gate[0]]) {
      const gx = ox + (level.gate[0] + 0.5) * cell, gy = oy + (level.gate[1] + 0.5) * cell;
      ctx.fillStyle = C.moonGlow;
      star(ctx, gx, gy, Math.max(5, cell * 0.42) * (1 + Math.sin(now * 4) * 0.15));
    }
    // Keeper: pulsing white-gold dot with a ring
    const px = ox + level.player.px * cell, py = oy + level.player.py * cell;
    ctx.strokeStyle = 'rgba(253,230,138,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, Math.max(6, cell * 0.5) + Math.sin(now * 5) * 1.5, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath(); ctx.arc(px, py, Math.max(3.4, cell * 0.3), 0, 7); ctx.fill();
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    this.particles = this.particles.filter((p) => (p.age += dt) < p.life);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt;
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  overlay(title, sub) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,8,22,0.62)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.ink;
    ctx.font = '800 54px Georgia, serif';
    ctx.fillText(title, VIEW.w / 2, 330);
    ctx.fillStyle = C.dim;
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(sub, VIEW.w / 2, 372);
    ctx.textAlign = 'left';
  }

  drawTitle(world, now) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,8,22,0.7)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.moth;
    ctx.font = '800 84px Georgia, serif';
    ctx.shadowColor = 'rgba(251,191,36,0.55)'; ctx.shadowBlur = 34;
    ctx.fillText('MOTHLIGHT MAZE', VIEW.w / 2, 196);
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.moon;
    ctx.font = 'italic 600 23px Georgia, serif';
    ctx.fillText('Five moonlit hedge gardens. One brass key each. A moth for company.', VIEW.w / 2, 238);
    const rows = [
      ['🗝', 'Find the brass key hidden in a dead end'],
      ['🌙', 'Open the glowing moon gate — the way out'],
      ['🗺', 'Your map fills in as you explore; chalk marks dead ends (Space)'],
      ['⏱', 'Every run is timed and step-counted — beat par, gather firefly jars'],
      ['👻', 'Gloom wisps sting: +5s and back to your last lantern'],
    ];
    ctx.font = '600 20px system-ui, sans-serif';
    rows.forEach(([icon, text], i) => {
      const y = 308 + i * 38;
      ctx.textAlign = 'right';
      ctx.fillText(icon, VIEW.w / 2 - 330, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = C.ink;
      ctx.fillText(text, VIEW.w / 2 - 306, y);
    });
    ctx.textAlign = 'center';
    const pulse = 0.75 + Math.sin(now * 3.4) * 0.25;
    ctx.fillStyle = `rgba(253,230,138,${pulse})`;
    ctx.font = '800 27px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to enter the first garden', VIEW.w / 2, 548);
    ctx.fillStyle = C.dim;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows walk · Shift sprint · Click a path to walk there · P pause · M mute', VIEW.w / 2, 586);
    ctx.textAlign = 'left';
  }

  drawLevelDone(world, now) {
    const r = world.results[world.results.length - 1];
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,8,22,0.6)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.moon;
    ctx.font = '800 58px Georgia, serif';
    ctx.fillText('Through the Moon Gate!', VIEW.w / 2, 218);
    ctx.font = '44px system-ui, sans-serif';
    ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), VIEW.w / 2, 282);
    ctx.fillStyle = C.ink;
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(`${r.name} cleared in ${formatTime(r.time)} · ${r.steps} steps`, VIEW.w / 2, 340);
    ctx.fillStyle = C.dim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`Firefly jars ${r.jars}/${r.jarsTotal} · Wisp stings ${r.stings} · Map ${Math.round(r.explored * 100)}% explored`, VIEW.w / 2, 378);
    ctx.fillStyle = C.goldHi;
    ctx.font = '800 25px system-ui, sans-serif';
    ctx.fillText(`Click or press Enter — garden ${world.levelIndex + 2} of 5 awaits`, VIEW.w / 2, 456);
    ctx.textAlign = 'left';
  }

  drawWon(world, now) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,8,22,0.62)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.moth;
    ctx.font = '800 66px Georgia, serif';
    ctx.shadowColor = 'rgba(251,191,36,0.6)'; ctx.shadowBlur = 30;
    ctx.fillText('🌙  DAWN BREAKS  🌙', VIEW.w / 2, 178);
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.moon;
    ctx.font = 'italic 600 22px Georgia, serif';
    ctx.fillText('All five gardens walked. The moth settles on your lantern, content.', VIEW.w / 2, 220);
    const stars = world.results.reduce((n, r) => n + r.stars, 0);
    ctx.fillStyle = C.ink;
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(`Total time ${formatTime(world.totalTime)} · ${world.totalSteps} steps · ${world.totalJars} firefly jars · ${stars}/15 ★`, VIEW.w / 2, 282);
    ctx.font = '600 19px system-ui, sans-serif';
    world.results.forEach((r, i) => {
      ctx.fillStyle = i % 2 ? C.dim : C.ink;
      ctx.fillText(`${i + 1}. ${r.name} — ${formatTime(r.time)} · ${r.steps} steps · jars ${r.jars}/${r.jarsTotal} · ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}`,
        VIEW.w / 2, 336 + i * 34);
    });
    ctx.fillStyle = C.goldHi;
    ctx.font = '800 25px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to walk the gardens again', VIEW.w / 2, 556);
    ctx.textAlign = 'left';
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, text, x, y, colour) {
  ctx.font = '800 13px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 14;
  x = Math.max(PLAY.x + w / 2 + 4, Math.min(PLAY.x + PLAY.w - w / 2 - 4, x));
  y = Math.max(PLAY.y + 16, y);
  ctx.fillStyle = 'rgba(4,8,22,0.78)';
  roundRect(ctx, x - w / 2, y - 11, w, 20, 9); ctx.fill();
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 3.5);
  ctx.textAlign = 'left';
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word; cy += lineHeight;
    } else line = trial;
  }
  ctx.fillText(line, x, cy);
}
