// Maze growing and route-finding: recursive backtracker, braided loops,
// breadth-first paths for click-to-walk, wisps and the solution thread.

import { makeRng, shuffle } from './random.js';

// Wall bits per cell.
export const N = 1, E = 2, S = 4, W = 8;
export const DIRS = [
  { dx: 0, dy: -1, bit: N, opp: S },
  { dx: 1, dy: 0, bit: E, opp: W },
  { dx: 0, dy: 1, bit: S, opp: N },
  { dx: -1, dy: 0, bit: W, opp: E },
];

export function growMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(N | E | S | W);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock out some dead-end walls so wrong turns loop back instead
  // of always ending in a cul-de-sac — route choice, not just memory.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const w = walls[y * cols + x];
    const open = DIRS.filter((d) => !(w & d.bit)).length;
    if (open === 1 && rng() < 0.55) {
      const closed = DIRS.filter((d) => {
        const nx = x + d.dx, ny = y + d.dy;
        return (w & d.bit) && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
      });
      if (closed.length) {
        const d = closed[Math.floor(rng() * closed.length)];
        walls[y * cols + x] &= ~d.bit;
        walls[(y + d.dy) * cols + (x + d.dx)] &= ~d.opp;
      }
    }
  }
  return { cols, rows, walls, rng };
}

export function openNeighbours(maze, x, y) {
  const w = maze.walls[y * maze.cols + x];
  const out = [];
  for (const d of DIRS) if (!(w & d.bit)) out.push([x + d.dx, y + d.dy]);
  return out;
}

// Breadth-first route from (sx,sy) to (tx,ty); returns cell list or null.
export function findPath(maze, sx, sy, tx, ty) {
  const { cols, rows } = maze;
  const prev = new Int32Array(cols * rows).fill(-2);
  const queue = [sy * cols + sx];
  prev[sy * cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === ty * cols + tx) break;
    const x = cur % cols, y = (cur / cols) | 0;
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      const ni = ny * cols + nx;
      if (prev[ni] === -2) { prev[ni] = cur; queue.push(ni); }
    }
  }
  if (prev[ty * cols + tx] === -2) return null;
  const path = [];
  for (let cur = ty * cols + tx; cur !== -1; cur = prev[cur]) path.push([cur % cols, (cur / cols) | 0]);
  return path.reverse();
}

// Distances from a cell to everywhere (for placing key, jars, thorns far apart).
export function distancesFrom(maze, sx, sy) {
  const { cols, rows } = maze;
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [sy * cols + sx];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const x = cur % cols, y = (cur / cols) | 0;
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      const ni = ny * cols + nx;
      if (dist[ni] === -1) { dist[ni] = dist[cur] + 1; queue.push(ni); }
    }
  }
  return dist;
}

export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (openNeighbours(maze, x, y).length === 1) out.push([x, y]);
  }
  return out;
}

export { shuffle };
