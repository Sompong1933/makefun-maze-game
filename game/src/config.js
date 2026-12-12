// MOTHLIGHT MAZE — layout, palette and the five moonlit gardens.
// One clear job: every constant the other modules share.

export const VIEW = { w: 1280, h: 720 };
export const PLAY = { x: 24, y: 24, w: 832, h: 672 };   // the maze garden
export const PANEL = { x: 880, y: 24, w: 376, h: 672 }; // HUD + filling map

export const PALETTE = {
  night: '#060a18', night2: '#0b1226', panel: '#0d1530', panelEdge: '#2a3a6e',
  ink: '#eaf0ff', dim: '#93a5d8', faint: '#5d6fa8',
  hedge: '#14532d', hedgeHi: '#22c55e', hedgeDeep: '#0a2e1a', blossom: '#f9a8d4',
  stoneA: '#27335c', stoneB: '#212c50', stoneEdge: '#141d3d',
  gold: '#fbbf24', goldHi: '#fde68a', amber: '#f59e0b',
  moon: '#e0f2fe', moonGlow: '#7dd3fc', teal: '#2dd4bf',
  rose: '#fb7185', violet: '#a78bfa', moth: '#fef3c7',
};

export const LEVELS = [
  { name: 'First Hedge',    cols: 15, rows: 11, jars: 4, wisps: 0, thorns: 2,  par: 45,  seed: 1103 },
  { name: 'Blossom Rows',   cols: 17, rows: 13, jars: 5, wisps: 1, thorns: 4,  par: 65,  seed: 2207 },
  { name: 'The Long Gloaming', cols: 21, rows: 15, jars: 6, wisps: 2, thorns: 6, par: 90, seed: 3313 },
  { name: 'Thorn Court',    cols: 23, rows: 17, jars: 7, wisps: 3, thorns: 9,  par: 115, seed: 4421 },
  { name: 'The Moon Gate Deep', cols: 27, rows: 19, jars: 8, wisps: 4, thorns: 12, par: 150, seed: 5531 },
];

export const TUNING = {
  walkSpeed: 3.4,        // cells per second
  sprintSpeed: 5.2,
  staminaMax: 100, staminaDrain: 34, staminaRegen: 22,
  sightCells: 4.6,       // lantern radius, in cells
  chalkMax: 14,
  wispSpeed: 1.55,       // cells per second
  stingSeconds: 5,       // time penalty when a wisp catches you
  thornSlow: 0.45,       // speed multiplier standing in thorns
};

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
