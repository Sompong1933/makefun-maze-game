// The living garden: level setup, the keeper, wisps, pickups and the clock.
// Pure state + update; rendering and sound listen to `events`.

import { LEVELS, TUNING } from './config.js';
import { growMaze, findPath, distancesFrom, deadEnds, openNeighbours, N, E, S, W } from './maze.js';
import { shuffle } from './random.js';

export function createWorld() {
  return {
    screen: 'title', // title | play | levelDone | won | paused
    levelIndex: 0,
    totalTime: 0, totalSteps: 0, totalJars: 0,
    events: [],
    level: null,
    results: [],
  };
}

export function startRun(world) {
  world.levelIndex = 0;
  world.totalTime = 0; world.totalSteps = 0; world.totalJars = 0;
  world.results = [];
  startLevel(world, 0);
  world.screen = 'play';
}

export function startLevel(world, index) {
  const spec = LEVELS[index];
  const maze = growMaze(spec.cols, spec.rows, spec.seed);
  const rng = maze.rng;
  const start = [0, spec.rows - 1];
  const dist = distancesFrom(maze, start[0], start[1]);
  // The moon gate sits in the farthest cell from the start.
  let gate = start, best = -1;
  for (let y = 0; y < spec.rows; y++) for (let x = 0; x < spec.cols; x++) {
    if (dist[y * spec.cols + x] > best) { best = dist[y * spec.cols + x]; gate = [x, y]; }
  }
  const ends = shuffle(rng, deadEnds(maze).filter(([x, y]) =>
    !(x === start[0] && y === start[1]) && !(x === gate[0] && y === gate[1])));
  const used = new Set([start.join(','), gate.join(',')]);
  const take = (list) => {
    for (const cell of list) if (!used.has(cell.join(','))) { used.add(cell.join(',')); return cell; }
    return null;
  };
  // Brass key: a dead end well away from both start and gate.
  const keyCell = take([...ends].sort((a, b) =>
    Math.min(dist[b[1] * spec.cols + b[0]], 999) - Math.min(dist[a[1] * spec.cols + a[0]], 999))) || [spec.cols - 1, 0];
  const jars = [];
  for (let i = 0; i < spec.jars; i++) { const c = take(ends); if (c) jars.push({ x: c[0], y: c[1], taken: false }); }
  const thorns = [];
  for (let i = 0; i < spec.thorns; i++) { const c = take(ends); if (c) thorns.push({ x: c[0], y: c[1] }); }
  // Two checkpoint lanterns along the solution route.
  const solution = findPath(maze, start[0], start[1], gate[0], gate[1]) || [start, gate];
  const lanterns = [0.38, 0.72].map((f) => {
    const [x, y] = solution[Math.floor(f * (solution.length - 1))];
    return { x, y, lit: false };
  });
  const wisps = [];
  for (let i = 0; i < spec.wisps; i++) {
    const c = take(ends) || [spec.cols - 1, spec.rows - 1];
    wisps.push({ px: c[0] + 0.5, py: c[1] + 0.5, path: [], wait: rng() * 2, phase: rng() * 6.28 });
  }

  world.level = {
    spec, maze, start, gate, keyCell, jars, thorns, lanterns, wisps, solution,
    explored: new Uint8Array(spec.cols * spec.rows),
    chalk: new Set(),
    player: { px: start[0] + 0.5, py: start[1] + 0.5, cellX: start[0], cellY: start[1], facing: 1, moving: 0 },
    checkpoint: { x: start[0], y: start[1] },
    hasKey: false, gateOpen: false, jarsTaken: 0,
    time: 0, steps: 0, stings: 0, stamina: TUNING.staminaMax,
    clickPath: [], message: '', messageT: 0, stingFlash: 0, keyHintT: 0,
    finished: false,
  };
  revealAround(world.level, start[0], start[1]);
  say(world, index === 0 ? 'Find the brass key, then the moon gate.' : `${spec.name} — key first, gate after.`);
}

export function say(world, text) {
  if (world.level) { world.level.message = text; world.level.messageT = 4.2; }
}

export function revealAround(level, cx, cy) {
  const { cols, rows } = level.maze;
  const r = Math.ceil(TUNING.sightCells);
  for (let y = Math.max(0, cy - r); y <= Math.min(rows - 1, cy + r); y++)
    for (let x = Math.max(0, cx - r); x <= Math.min(cols - 1, cx + r); x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= TUNING.sightCells * TUNING.sightCells) level.explored[y * cols + x] = 1;
    }
}

export function exploredFraction(level) {
  let n = 0;
  for (const v of level.explored) n += v;
  return n / level.explored.length;
}

// Can a circle at (px,py) with radius r stand here? Walls are cell edges.
function blocked(level, px, py, r) {
  const { cols, rows, walls } = level.maze;
  const cx = Math.floor(px), cy = Math.floor(py);
  if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return true;
  const w = walls[cy * cols + cx];
  const fx = px - cx, fy = py - cy;
  if ((w & W) && fx < r) return true;
  if ((w & E) && fx > 1 - r) return true;
  if ((w & N) && fy < r) return true;
  if ((w & S) && fy > 1 - r) return true;
  // Corner posts: diagonal neighbours' walls pinch the corners.
  const corners = [
    [cx - 1, cy - 1, fx, fy], [cx + 1, cy - 1, 1 - fx, fy],
    [cx - 1, cy + 1, fx, 1 - fy], [cx + 1, cy + 1, 1 - fx, 1 - fy],
  ];
  for (const [nx, ny, ax, ay] of corners) {
    if (ax < r && ay < r && nx >= 0 && ny >= 0 && nx < cols && ny < rows) {
      if (Math.hypot(ax, ay) < r * 0.9) return true;
    }
  }
  return false;
}

export function updateWorld(world, input, dt) {
  const level = world.level;
  if (!level || world.screen !== 'play') return;
  level.time += dt;
  if (level.messageT > 0) level.messageT -= dt;
  if (level.stingFlash > 0) level.stingFlash -= dt;
  const p = level.player;

  // --- movement: keys win, otherwise follow the click-to-walk route
  let vx = input.dx, vy = input.dy;
  if (vx || vy) level.clickPath = [];
  else if (level.clickPath.length) {
    const [tx, ty] = level.clickPath[0];
    const dx = tx + 0.5 - p.px, dy = ty + 0.5 - p.py;
    if (Math.hypot(dx, dy) < 0.09) level.clickPath.shift();
    else { vx = dx; vy = dy; }
  }
  const inThorns = level.thorns.some((t) => t.x === Math.floor(p.px) && t.y === Math.floor(p.py));
  const sprinting = input.sprint && level.stamina > 1 && (vx || vy);
  level.stamina = Math.max(0, Math.min(TUNING.staminaMax,
    level.stamina + (sprinting ? -TUNING.staminaDrain : TUNING.staminaRegen) * dt));
  let speed = sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed;
  if (inThorns) speed *= TUNING.thornSlow;
  const len = Math.hypot(vx, vy);
  p.moving = len > 0 ? Math.min(1, p.moving + dt * 8) : Math.max(0, p.moving - dt * 8);
  if (len > 0) {
    vx = (vx / len) * speed * dt; vy = (vy / len) * speed * dt;
    if (vx) p.facing = vx > 0 ? 1 : -1;
    if (!blocked(level, p.px + vx, p.py, 0.30)) p.px += vx;
    if (!blocked(level, p.px, p.py + vy, 0.30)) p.py += vy;
  }

  // --- entering a new cell: count the step, fill the map
  const cx = Math.floor(p.px), cy = Math.floor(p.py);
  if (cx !== p.cellX || cy !== p.cellY) {
    p.cellX = cx; p.cellY = cy;
    level.steps++;
    revealAround(level, cx, cy);
    if (level.thorns.some((t) => t.x === cx && t.y === cy)) {
      world.events.push({ type: 'thorn', x: cx, y: cy });
      say(world, 'Thorns! Slow going — and the clock keeps running.');
    }
    for (const jar of level.jars) if (!jar.taken && jar.x === cx && jar.y === cy) {
      jar.taken = true; level.jarsTaken++;
      world.events.push({ type: 'jar', x: cx, y: cy });
      say(world, `Firefly jar ${level.jarsTaken} of ${level.jars.length} — the moth approves.`);
    }
    if (!level.hasKey && level.keyCell[0] === cx && level.keyCell[1] === cy) {
      level.hasKey = true;
      world.events.push({ type: 'key', x: cx, y: cy });
      say(world, 'Brass key! Now find the glowing moon gate.');
    }
    for (const lamp of level.lanterns) if (!lamp.lit && lamp.x === cx && lamp.y === cy) {
      lamp.lit = true;
      level.checkpoint = { x: cx, y: cy };
      world.events.push({ type: 'lantern', x: cx, y: cy });
      say(world, 'Checkpoint lantern lit. Wisps send you back here.');
    }
    if (level.gate[0] === cx && level.gate[1] === cy) {
      if (level.hasKey && !level.finished) finishLevel(world);
      else if (!level.hasKey && level.time - level.keyHintT > 3) {
        level.keyHintT = level.time;
        world.events.push({ type: 'locked', x: cx, y: cy });
        say(world, 'The moon gate is locked. It wants the brass key.');
      }
    }
  }

  // --- gloom wisps wander the corridors; a touch costs time + position
  for (const wisp of level.wisps) {
    if (wisp.wait > 0) { wisp.wait -= dt; }
    else {
      if (!wisp.path.length) {
        const wx = Math.floor(wisp.px), wy = Math.floor(wisp.py);
        const opts = openNeighbours(level.maze, wx, wy);
        const [nx, ny] = opts[Math.floor(Math.random() * opts.length)] || [wx, wy];
        wisp.path = [[nx, ny]];
        if (Math.random() < 0.25) wisp.wait = 0.6;
      }
      const [tx, ty] = wisp.path[0];
      const dx = tx + 0.5 - wisp.px, dy = ty + 0.5 - wisp.py;
      const d = Math.hypot(dx, dy);
      if (d < 0.06) wisp.path.shift();
      else { wisp.px += (dx / d) * TUNING.wispSpeed * dt; wisp.py += (dy / d) * TUNING.wispSpeed * dt; }
    }
    if (Math.hypot(wisp.px - p.px, wisp.py - p.py) < 0.42 && level.stingFlash <= 0) {
      level.stings++;
      level.time += TUNING.stingSeconds;
      level.stingFlash = 1.6;
      p.px = level.checkpoint.x + 0.5; p.py = level.checkpoint.y + 0.5;
      p.cellX = level.checkpoint.x; p.cellY = level.checkpoint.y;
      level.clickPath = [];
      revealAround(level, p.cellX, p.cellY);
      world.events.push({ type: 'sting', x: p.cellX, y: p.cellY });
      say(world, `A gloom wisp stung you! +${TUNING.stingSeconds}s, back to the lantern.`);
    }
  }
}

export function starsFor(level) {
  let stars = 1;
  if (level.time <= level.spec.par) stars++;
  if (level.jarsTaken >= level.jars.length && level.stings === 0) stars++;
  return stars;
}

function finishLevel(world) {
  const level = world.level;
  level.finished = true;
  level.gateOpen = true;
  const result = {
    name: level.spec.name, time: level.time, steps: level.steps,
    jars: level.jarsTaken, jarsTotal: level.jars.length,
    stings: level.stings, stars: starsFor(level),
    explored: exploredFraction(level),
  };
  world.results.push(result);
  world.totalTime += level.time;
  world.totalSteps += level.steps;
  world.totalJars += level.jarsTaken;
  world.events.push({ type: 'gate', x: level.gate[0], y: level.gate[1] });
  world.screen = world.levelIndex >= LEVELS.length - 1 ? 'won' : 'levelDone';
}

export function nextLevel(world) {
  world.levelIndex++;
  startLevel(world, world.levelIndex);
  world.screen = 'play';
}

export function dropChalk(world) {
  const level = world.level;
  if (!level || world.screen !== 'play') return;
  const key = `${level.player.cellX},${level.player.cellY}`;
  if (level.chalk.has(key)) level.chalk.delete(key);
  else if (level.chalk.size < TUNING.chalkMax) {
    level.chalk.add(key);
    world.events.push({ type: 'chalk', x: level.player.cellX, y: level.player.cellY });
  } else say(world, 'Out of chalk — Space on an old mark picks it up.');
}

export function clickToWalk(world, cellX, cellY) {
  const level = world.level;
  if (!level || world.screen !== 'play') return;
  if (cellX < 0 || cellY < 0 || cellX >= level.maze.cols || cellY >= level.maze.rows) return;
  const path = findPath(level.maze, level.player.cellX, level.player.cellY, cellX, cellY);
  if (path && path.length > 1) {
    level.clickPath = path.slice(1);
    world.events.push({ type: 'route', x: cellX, y: cellY });
  }
}
