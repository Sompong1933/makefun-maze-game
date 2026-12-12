// Screenshot staging (?shot=cover|title|depths|win): real game states,
// reached by walking the actual solution routes so the map fills honestly,
// then frozen for the camera. Used only to take the entry's screenshots.

import { createWorld, startRun, startLevel, revealAround, say } from './world.js';
import { findPath } from './maze.js';

function walkRoute(world, cells) {
  const level = world.level;
  for (const [x, y] of cells) revealAround(level, x, y);
  const [lx, ly] = cells[cells.length - 1];
  level.player.px = lx + 0.5; level.player.py = ly + 0.5;
  level.player.cellX = lx; level.player.cellY = ly;
  level.steps += cells.length;
}

function routeTo(world, tx, ty) {
  const level = world.level;
  return findPath(level.maze, level.player.cellX, level.player.cellY, tx, ty) || [];
}

export function stageShot(name) {
  const world = createWorld();
  if (name === 'title') {
    startLevel(world, 0);
    world.screen = 'title';
    return { world, revealAll: true };
  }
  if (name === 'cover') {
    // Garden 4, key in hand, two steps from the glowing gate, map 84% full.
    startRun(world);
    startLevel(world, 3);
    world.levelIndex = 3;
    const level = world.level;
    walkRoute(world, routeTo(world, level.keyCell[0], level.keyCell[1]));
    level.hasKey = true;
    for (const jar of level.jars.slice(0, 5)) { jar.taken = true; level.jarsTaken++; }
    const toGate = routeTo(world, level.gate[0], level.gate[1]);
    walkRoute(world, toGate.slice(0, Math.max(1, toGate.length - 2)));
    for (const lamp of level.lanterns) lamp.lit = true;
    level.chalk.add(`${level.start[0] + 2},${level.start[1]}`);
    level.chalk.add(`${level.keyCell[0]},${level.keyCell[1]}`);
    level.time = 98;
    say(world, 'Brass key in hand — the moon gate glows ahead!');
    world.screen = 'play';
    return { world, revealAll: false };
  }
  if (name === 'depths') {
    // Garden 5 mid-run: half the map filled, wisps about, key still hidden.
    startRun(world);
    startLevel(world, 4);
    world.levelIndex = 4;
    const level = world.level;
    const solution = level.solution;
    walkRoute(world, solution.slice(0, Math.floor(solution.length * 0.68)));
    // Two wisps haunt the corridors near the keeper for the camera.
    const near = solution[Math.floor(solution.length * 0.6)];
    const near2 = solution[Math.floor(solution.length * 0.45)];
    if (level.wisps[0]) { level.wisps[0].px = near[0] + 0.5; level.wisps[0].py = near[1] + 0.5; }
    if (level.wisps[1]) { level.wisps[1].px = near2[0] + 0.5; level.wisps[1].py = near2[1] + 0.5; }
    for (const jar of level.jars.slice(0, 3)) { jar.taken = true; level.jarsTaken++; }
    level.lanterns[0].lit = true;
    level.checkpoint = { x: level.lanterns[0].x, y: level.lanterns[0].y };
    level.chalk.add(`${level.start[0] + 1},${level.start[1] - 1}`);
    level.chalk.add(`${level.player.cellX - 2},${level.player.cellY}`);
    level.time = 123;
    say(world, 'Half the deep garden mapped. The key is still out there…');
    world.screen = 'play';
    return { world, revealAll: false };
  }
  if (name === 'win') {
    startRun(world);
    startLevel(world, 4);
    world.levelIndex = 4;
    const level = world.level;
    walkRoute(world, routeTo(world, level.keyCell[0], level.keyCell[1]));
    level.hasKey = true;
    walkRoute(world, routeTo(world, level.gate[0], level.gate[1]));
    level.gateOpen = true;
    level.time = 141;
    world.results = [
      { name: 'First Hedge', time: 38, steps: 64, jars: 4, jarsTotal: 4, stings: 0, stars: 3, explored: 0.82 },
      { name: 'Blossom Rows', time: 57, steps: 96, jars: 5, jarsTotal: 5, stings: 0, stars: 3, explored: 0.77 },
      { name: 'The Long Gloaming', time: 84, steps: 141, jars: 5, jarsTotal: 6, stings: 1, stars: 2, explored: 0.71 },
      { name: 'Thorn Court', time: 109, steps: 178, jars: 7, jarsTotal: 7, stings: 0, stars: 3, explored: 0.68 },
      { name: 'The Moon Gate Deep', time: 141, steps: 226, jars: 8, jarsTotal: 8, stings: 0, stars: 3, explored: 0.74 },
    ];
    world.totalTime = world.results.reduce((n, r) => n + r.time, 0);
    world.totalSteps = world.results.reduce((n, r) => n + r.steps, 0);
    world.totalJars = world.results.reduce((n, r) => n + r.jars, 0);
    world.screen = 'won';
    return { world, revealAll: false };
  }
  startLevel(world, 0);
  world.screen = 'title';
  return { world, revealAll: true };
}
