// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 648 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Gravity in px/s^2 at gravity scale 1. */
export const GRAVITY = 1500;

/** How many times the constraint solver relaxes per step. */
export const SOLVER_ITERATIONS = 10;

/** Velocity kept each step (1 = no air drag). */
export const DAMPING = 0.999;

/** Ground friction: horizontal velocity kept when a particle rests. */
export const GROUND_FRICTION = 0.82;

export const TOOL = {
  GRAB: 'grab',
  BALL: 'ball',
  BOX: 'box',
  PLANK: 'plank',
  WHEEL: 'wheel',
  ROPE: 'rope',
  BOMB: 'bomb',
  ERASE: 'erase',
};

export const PALETTE = {
  skyTop: '#7ec8f7',
  skyBottom: '#e8f6ff',
  hillFar: '#a8d8a0',
  hillNear: '#7ec184',
  ground: '#8a6a45',
  groundTop: '#5da24a',
  groundLine: '#6b4e33',
  wood: '#c98f4e',
  woodDark: '#9c6a30',
  woodLight: '#e0aa68',
  metal: '#5b7fa6',
  metalLight: '#8fb4d9',
  metalDark: '#3a5a7d',
  rubber: '#2e3138',
  rope: '#b08954',
  bomb: '#22242a',
  bombFuse: '#f2c94c',
  star: '#ffd94a',
  goal: '#37c978',
  panel: '#20242e',
  panelEdge: '#3a4152',
  text: '#f2f4f8',
  muted: '#9aa3b2',
  accent: '#ff7a3d',
  accentDark: '#e85d1f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';
