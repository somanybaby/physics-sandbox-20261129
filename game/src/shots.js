// The screenshot scenes behind ?shot=tower|bridge|catapult|sandbox. Each one
// builds a real scene, then plays the physics forward a fixed number of
// steps from a seeded world, so the frame is what the game really looks
// like mid-collapse or mid-flight, and the same seed always gives the same
// frame. The page paints the staged frame twice and sets window.__shotReady
// for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, addBall, stepWorld } from './physics.js';
import { SCREEN_PLAY } from './render.js';
import { SCENES } from './scenes.js';

function stage(world, name, seed) {
  world.random = createRandom(seed);
  if (name === 'tower') {
    const info = SCENES.tower(world);
    // Pull the second plank 30 px sideways, as a player would: the tower
    // leans, then goes over. A ball dropped on top only squashes this
    // wide stack straight down, and a wider pull finds a new balance.
    const plank = world.bodies[1];
    for (const p of plank.particles) { p.x += 30; p.px += 30; }
    for (let i = 0; i < 150; i += 1) stepWorld(world, null);
    return { screen: SCREEN_PLAY, best: 0, name: info.name, hint: info.hint };
  }
  if (name === 'bridge') {
    const info = SCENES.bridge(world);
    for (let i = 0; i < 170; i += 1) stepWorld(world, null);
    return { screen: SCREEN_PLAY, best: 0, name: info.name, hint: info.hint };
  }
  if (name === 'catapult') {
    const info = SCENES.catapult(world);
    addBall(world, 150, 420, 45); // a heavy ball slammed on the short end
    // 60 steps catches the projectile near the top of its arc, flying
    // at the target tower; by 130 it has already landed.
    for (let i = 0; i < 60; i += 1) stepWorld(world, null);
    return { screen: SCREEN_PLAY, best: 0, name: info.name, hint: info.hint };
  }
  // sandbox: a busy free-play build, mid-motion.
  SCENES.domino(world);
  SCENES.tower(world);
  addBall(world, 96, 400, 18);
  addBall(world, 1150, 200, 24);
  for (let i = 0; i < 110; i += 1) stepWorld(world, null);
  return { screen: SCREEN_PLAY, best: 0, name: 'Sandbox', hint: 'Build anything -- drag, drop, blow it up' };
}

export function stageShot(name, world, seed) {
  return stage(world, name, seed);
}

export { createWorld, STEP };
