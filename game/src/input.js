// Mouse and keyboard: where the pointer is in playfield coordinates, which
// tool is picked, what a click does with it, and the grab spring the main
// loop hands to the physics step. The toolbar buttons live in the page's
// DOM and call the same `useTool` the keys do.

import { FIELD, TOOL } from './config.js';
import { addBall, addBomb, addBox, addRope, addWheel, bodyAt, removeBody } from './physics.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, hooks) {
  let tool = TOOL.BALL;
  let mouse = { x: 0, y: 0, down: false, button: 0 };
  let drag = null; // { particle } while the grab tool holds a body
  let ropeStart = null; // first click of a rope
  let actions = 0;
  let direction = 0;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function placeAt(x, y) {
    const world = hooks.world();
    if (tool === TOOL.BALL) addBall(world, x, y, 20 + Math.random() * 8);
    else if (tool === TOOL.BOX) addBox(world, x, y, 90, 90, (Math.random() - 0.5) * 0.2);
    else if (tool === TOOL.PLANK) addBox(world, x, y, 130, 14, (Math.random() - 0.5) * 0.1);
    else if (tool === TOOL.WHEEL) addWheel(world, x, y, 30);
    else if (tool === TOOL.BOMB) addBomb(world, x, y, 1.2);
    else if (tool === TOOL.ROPE) {
      if (!ropeStart) {
        ropeStart = { x, y };
        hooks.announce('Rope: click the other end.');
      } else {
        const segments = Math.max(3, Math.round(Math.hypot(x - ropeStart.x, y - ropeStart.y) / 26));
        addRope(world, ropeStart.x, ropeStart.y, x, y, segments, { anchorStart: true, anchorEnd: true, breakable: true });
        ropeStart = null;
      }
    }
    hooks.onPlace(tool);
  }

  canvas.addEventListener('mousedown', (event) => {
    const p = toField(event);
    mouse = { x: p.x, y: p.y, down: true, button: event.button };
    if (hooks.screen() !== 'play') {
      actions |= ACTION_CONFIRM;
      return;
    }
    if (event.button === 2) {
      const body = bodyAt(hooks.world(), p.x, p.y, 50);
      if (body) removeBody(hooks.world(), body);
      return;
    }
    if (tool === TOOL.GRAB) {
      const body = bodyAt(hooks.world(), p.x, p.y, 70);
      if (body) {
        let nearest = body.particles[0];
        let best = Infinity;
        for (const pt of body.particles) {
          const d = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (d < best) {
            best = d;
            nearest = pt;
          }
        }
        drag = { particle: nearest, x: p.x, y: p.y };
      }
    } else if (tool === TOOL.ERASE) {
      const body = bodyAt(hooks.world(), p.x, p.y, 50);
      if (body) removeBody(hooks.world(), body);
    } else {
      placeAt(p.x, p.y);
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = toField(event);
    mouse.x = p.x;
    mouse.y = p.y;
    if (drag) {
      drag.x = p.x;
      drag.y = p.y;
    }
  });

  window.addEventListener('mouseup', () => {
    mouse.down = false;
    drag = null;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (key === 'p') actions |= ACTION_PAUSE;
    else if (key === 'enter') actions |= ACTION_CONFIRM;
    else if (key === '1') hooks.setTool(TOOL.GRAB);
    else if (key === '2') hooks.setTool(TOOL.BALL);
    else if (key === '3') hooks.setTool(TOOL.BOX);
    else if (key === '4') hooks.setTool(TOOL.PLANK);
    else if (key === '5') hooks.setTool(TOOL.WHEEL);
    else if (key === '6') hooks.setTool(TOOL.ROPE);
    else if (key === '7') hooks.setTool(TOOL.BOMB);
    else if (key === '8') hooks.setTool(TOOL.ERASE);
    else if (key === 'c') hooks.clear();
    else if (key === 'g') hooks.cycleGravity();
    else if (key === 'r') hooks.resetScene();
    else if (key === 'arrowleft' || key === 'a') direction = -1;
    else if (key === 'arrowright' || key === 'd') direction = 1;
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if ((key === 'arrowleft' || key === 'a') && direction === -1) direction = 0;
    if ((key === 'arrowright' || key === 'd') && direction === 1) direction = 0;
  });

  return {
    getTool: () => tool,
    setTool: (t) => {
      tool = t;
      ropeStart = null;
    },
    getDrag: () => drag,
    getMouse: () => mouse,
    takeActions: () => {
      const a = actions;
      actions = 0;
      return a;
    },
    direction: () => direction,
  };
}
