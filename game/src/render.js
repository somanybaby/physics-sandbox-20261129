// Paints the world on a canvas: sky, hills and ground, then every body by
// kind — wooden planks with grain, metal balls with a highlight, wheels,
// ropes, bombs with a sparking fuse, stars — plus debris, a goal banner and
// the title and pause screens. The playfield is 1280x720 logical pixels and
// the renderer scales it to the canvas, so the game looks the same at any
// window size.

import { FIELD, PALETTE, FONT } from './config.js';
import { KIND_BALL, KIND_BOMB, KIND_BOX, KIND_ROPE, KIND_STAR, KIND_WHEEL } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform((canvas.width / FIELD.width), 0, 0, (canvas.height / FIELD.height), 0, 0);
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(1120, 90, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
    ctx.beginPath();
    ctx.arc(1120, 90, 62, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + time * 12) % 1500) - 120;
      const cy = 70 + i * 42;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 22, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 6, 48, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hills.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(320, 520, 640, FIELD.groundY);
    ctx.quadraticCurveTo(960, 540, 1280, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(240, 580, 520, FIELD.groundY);
    ctx.quadraticCurveTo(860, 600, 1280, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 14);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, FIELD.groundY + 14, FIELD.width, 3);
  }

  function drawBox(body) {
    const [a, b, c, d] = body.particles;
    const stone = body.color === 'stone';
    const metal = body.color === 'metal';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = stone ? '#9aa3ad' : metal ? '#5b7fa6' : PALETTE.wood;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = stone ? '#6e7883' : metal ? '#3a5a7d' : PALETTE.woodDark;
    ctx.stroke();
    if (!stone && !metal) {
      // Wood grain along the long axis.
      const mx = (a.x + c.x) / 2;
      const my = (a.y + c.y) / 2;
      const dx = (b.x - a.x + c.x - d.x) / 2;
      const dy = (b.y - a.y + c.y - d.y) / 2;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      ctx.strokeStyle = 'rgba(120, 74, 28, 0.55)';
      ctx.lineWidth = 2;
      for (const off of [-0.22, 0.2]) {
        ctx.beginPath();
        ctx.moveTo(mx - ux * len * 0.42 + nx * body.h * off, my - uy * len * 0.42 + ny * body.h * off);
        ctx.lineTo(mx + ux * len * 0.42 + nx * body.h * off, my + uy * len * 0.42 + ny * body.h * off);
        ctx.stroke();
      }
    }
    if (body.label) {
      const mx = (a.x + c.x) / 2;
      const my = (a.y + c.y) / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(body.label, mx, my);
    }
  }

  function drawBall(body) {
    const p = body.particles[0];
    const r = body.radius;
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, PALETTE.metalLight);
    grad.addColorStop(0.6, PALETTE.metal);
    grad.addColorStop(1, PALETTE.metalDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(20, 40, 60, 0.5)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.35, p.y - r * 0.4, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWheel(body) {
    const hub = body.particles[0];
    const rim = body.particles.slice(1);
    const r = body.radius;
    ctx.fillStyle = PALETTE.rubber;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#17191d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#8b93a3';
    ctx.lineWidth = 3;
    for (const p of rim) {
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#c8cdd6';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRope(body) {
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(body.particles[0].x, body.particles[0].y);
    for (const p of body.particles.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#7a5a2e';
    for (const p of body.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBomb(body, time) {
    const p = body.particles[0];
    ctx.fillStyle = PALETTE.bomb;
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Sparking fuse.
    const flicker = Math.sin(time * 40) > 0 ? 1 : 0.4;
    ctx.strokeStyle = PALETTE.bombFuse;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - body.radius);
    ctx.quadraticCurveTo(p.x + 8, p.y - body.radius - 12, p.x + 14, p.y - body.radius - 8);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, ${180 + Math.floor(60 * flicker)}, 60, ${flicker})`;
    ctx.beginPath();
    ctx.arc(p.x + 14, p.y - body.radius - 8, 5, 0, Math.PI * 2);
    ctx.fill();
    // Countdown ring.
    const left = Math.max(0, 1 - body.age / body.fuse);
    ctx.strokeStyle = '#ff5a3d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.radius + 6, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
    ctx.stroke();
  }

  function drawStar(body, time) {
    const p = body.particles[0];
    const r = body.radius + Math.sin(time * 5) * 1.5;
    ctx.fillStyle = PALETTE.star;
    ctx.strokeStyle = '#d9a400';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const x = p.x + Math.cos(a) * rad;
      const y = p.y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawBody(body, time) {
    if (body.kind === KIND_BOX) drawBox(body);
    else if (body.kind === KIND_BALL) drawBall(body);
    else if (body.kind === KIND_WHEEL) drawWheel(body);
    else if (body.kind === KIND_ROPE) drawRope(body);
    else if (body.kind === KIND_BOMB) drawBomb(body, time);
    else if (body.kind === KIND_STAR) drawStar(body, time);
  }

  function drawHud(state, screen, best, message) {
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(20, 24, 32, 0.55)';
    ctx.fillRect(12, 12, 330, 40);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Bodies ${state.bodies.length}   Best ${best}`, 24, 20);
    if (message) {
      ctx.font = `bold 30px ${FONT}`;
      ctx.textAlign = 'center';
      const w = ctx.measureText(message).width + 48;
      ctx.fillStyle = 'rgba(32, 36, 46, 0.88)';
      ctx.beginPath();
      ctx.roundRect((FIELD.width - w) / 2, 92, w, 58, 12);
      ctx.fill();
      ctx.fillStyle = '#7dffb0';
      ctx.fillText(message, FIELD.width / 2, 106);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10, 12, 18, 0.5)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 54px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Paused', FIELD.width / 2, FIELD.height / 2 - 60);
      ctx.font = `22px ${FONT}`;
      ctx.fillText('Press Space or P to keep playing', FIELD.width / 2, FIELD.height / 2 + 10);
    }
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.font = `bold 84px ${FONT}`;
      ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 150);
      ctx.font = `bold 30px ${FONT}`;
      ctx.fillStyle = '#ffd94a';
      ctx.fillText('Build it. Break it. Build it better.', FIELD.width / 2, 250);
      ctx.font = `24px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText('Pick a tool, click to place parts, drag to grab them.', FIELD.width / 2, 330);
      ctx.fillText('Bombs go off. Ropes snap. Towers fall. That is the point.', FIELD.width / 2, 368);
      ctx.font = `bold 30px ${FONT}`;
      ctx.fillStyle = '#7dffb0';
      ctx.fillText('Click anywhere to start', FIELD.width / 2, 460);
      ctx.font = `20px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Keys: 1-8 tools · Space pause · G gravity · C clear · R scene', FIELD.width / 2, 520);
    }
  }

  function draw(state, screen, best, message) {
    fit();
    ctx.save();
    if (state.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawBackground(state.time);
    for (const body of state.bodies) drawBody(body, state.time);
    // Debris.
    for (const d of state.debris) {
      ctx.globalAlpha = Math.max(0, 1 - d.age / d.life);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    drawHud(state, screen, best, message);
  }

  return { draw, fit };
}
