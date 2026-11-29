// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play and paused screens, and a challenge can be won.
// ?seed=N fixes the random pattern. ?shot=tower|bridge|catapult|sandbox
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP, TOOL } from './config.js';
import { createRandom } from './random.js';
import { createWorld, clearWorld, stepWorld } from './physics.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { SCENES, checkChallenges } from './scenes.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const GRAVITIES = [1, 0.4, 1.8];
const GRAVITY_NAMES = ['Earth', 'Moon', 'Heavy'];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
world.random = createRandom(seed);
const renderer = createRenderer(canvas);
const sound = createSound();

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}
let score = 0;
let challenge = null;
let challengeName = '';
let message = '';
let messageUntil = 0;
let gravityIndex = 0;
let currentScene = 'tower';
let lastExplosions = 0;

function announce(text) {
  status.textContent = text;
}

function showMessage(text, seconds) {
  message = text;
  messageUntil = performance.now() + seconds * 1000;
}

function saveBest() {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function loadScene(name) {
  clearWorld(world);
  const info = SCENES[name](world);
  currentScene = name;
  challenge = name === 'tower' || name === 'catapult' || name === 'wrecking' || name === 'domino' ? 'star'
    : name === 'bridge' ? 'bridge'
    : name === 'chain' ? 'bomb'
    : null;
  challengeName = info.hint;
  const hint = document.getElementById('hint');
  if (hint) hint.textContent = `${info.name} — ${info.hint}`;
  announce(`${info.name}. ${info.hint}`);
}

function runShot(name) {
  const scene = stageShot(name, world, seed);
  const hint = document.getElementById('hint');
  if (hint && scene.name) hint.textContent = `${scene.name} — ${scene.hint}`;
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, '');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, {
    world: () => world,
    screen: () => screen,
    announce,
    onPlace: () => sound.pop(false),
    setTool: (t) => setTool(t),
    clear: () => {
      clearWorld(world);
      challenge = null;
      announce('Cleared. An empty field, ready to build.');
    },
    cycleGravity: () => cycleGravity(),
    resetScene: () => loadScene(currentScene),
  });

  const toolButtons = [...document.querySelectorAll('[data-tool]')];
  const sceneButtons = [...document.querySelectorAll('[data-scene]')];

  function setTool(t) {
    input.setTool(t);
    for (const b of toolButtons) b.classList.toggle('active', b.dataset.tool === t);
    announce(`Tool: ${t}.`);
  }

  function cycleGravity() {
    gravityIndex = (gravityIndex + 1) % GRAVITIES.length;
    world.gravityScale = GRAVITIES[gravityIndex];
    const btn = document.getElementById('gravity-btn');
    if (btn) btn.textContent = `Gravity: ${GRAVITY_NAMES[gravityIndex]}`;
    announce(`Gravity ${GRAVITY_NAMES[gravityIndex]}.`);
  }

  for (const b of toolButtons) {
    b.addEventListener('click', () => {
      sound.unlock();
      sound.click();
      setTool(b.dataset.tool);
    });
  }
  for (const b of sceneButtons) {
    b.addEventListener('click', () => {
      sound.unlock();
      sound.click();
      loadScene(b.dataset.scene);
      if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
    });
  }

  const pauseBtn = document.getElementById('pause-btn');
  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    });
  }
  const clearBtn = document.getElementById('clear-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      clearWorld(world);
      challenge = null;
      announce('Cleared.');
    });
  }
  const gravityBtn = document.getElementById('gravity-btn');
  if (gravityBtn) gravityBtn.addEventListener('click', cycleGravity);
  const muteBtn = document.getElementById('mute-btn');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const muted = sound.toggleMute();
      muteBtn.textContent = muted ? 'Sound: off' : 'Sound: on';
    });
  }

  canvas.addEventListener('mousedown', () => sound.unlock(), { once: true });

  loadScene('tower');
  setTool(TOOL.BALL);

  let accumulator = 0;
  let last = performance.now();

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      screen = SCREEN_PLAY;
      announce('Playing. Build something, then break it.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        stepWorld(world, null);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        stepWorld(world, input.getDrag());
        accumulator -= STEP;
        if (world.explosions > lastExplosions) {
          lastExplosions = world.explosions;
          sound.boom();
        }
        if (challenge) {
          const won = checkChallenges(world, challenge);
          if (won) {
            score += 1;
            if (score > best) {
              best = score;
              saveBest();
            }
            showMessage(won, 4);
            sound.win();
            announce(won);
            challenge = null;
          }
        }
      }
    } else {
      accumulator = 0;
    }
    const msg = message && now < messageUntil ? message : '';
    renderer.draw(world, screen, best, msg);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  announce('Tumbleworks. Click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
