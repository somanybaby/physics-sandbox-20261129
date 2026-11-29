// A small verlet physics engine: particles with previous positions, distance
// constraints that hold shapes together, and circle / segment collisions.
// Bodies are built from particles, so a plank, a wheel and a rope are all the
// same machinery: a plank is four corner particles with edge and diagonal
// constraints, a wheel is a hub with rim particles and spokes, a rope is a
// chain of particles. Nothing here knows about the screen; render.js draws
// what this builds, scenes.js arranges it.

import { DAMPING, FIELD, GRAVITY, GROUND_FRICTION, SOLVER_ITERATIONS, STEP } from './config.js';

export const KIND_BALL = 'ball';
export const KIND_BOX = 'box';
export const KIND_WHEEL = 'wheel';
export const KIND_ROPE = 'rope';
export const KIND_BOMB = 'bomb';
export const KIND_STAR = 'star';

let nextId = 1;

export function createWorld() {
  return {
    particles: [],
    constraints: [],
    bodies: [],
    debris: [],
    shake: 0,
    time: 0,
    gravityScale: 1,
    explosions: 0,
    broken: 0,
  };
}

function addParticle(world, x, y, radius, fixed, mass) {
  const p = {
    id: nextId,
    x, y, px: x, py: y,
    radius,
    fixed: !!fixed,
    invMass: fixed ? 0 : 1 / (mass || 1),
    onGround: false,
  };
  nextId += 1;
  world.particles.push(p);
  return p;
}

function addConstraint(world, a, b, stiffness, breakAt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const c = {
    a, b,
    rest: Math.hypot(dx, dy),
    stiffness: stiffness === undefined ? 1 : stiffness,
    breakAt: breakAt || 0, // 0 = never breaks; otherwise a stretch ratio
    dead: false,
  };
  world.constraints.push(c);
  return c;
}

/** A free ball: one particle with a radius. */
export function addBall(world, x, y, radius, opts) {
  const o = opts || {};
  const p = addParticle(world, x, y, radius, !!o.fixed, radius * radius * 0.02);
  if (o.fixed) p.noCollide = true;
  const body = { kind: KIND_BALL, particles: [p], radius, color: o.color || 'metal', label: o.label || '' };
  world.bodies.push(body);
  return body;
}

/** A rigid rectangle: four corner particles, four edges and two diagonals. */
export function addBox(world, cx, cy, w, h, angle, opts) {
  const o = opts || {};
  const cos = Math.cos(angle || 0);
  const sin = Math.sin(angle || 0);
  const hw = w / 2;
  const hh = h / 2;
  const corners = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
  ].map(([dx, dy]) => addParticle(
    world,
    cx + dx * cos - dy * sin,
    cy + dx * sin + dy * cos,
    // Small corners on purpose: a box rests on another box's EDGE (segment
    // collision), not corner-on-corner. A fat corner would hold two stacked
    // boxes 10 px apart on two point contacts, and the tower would topple.
    o.cornerRadius || 2,
    !!o.fixed,
    (w * h) / 900,
  ));
  const [a, b, c, d] = corners;
  for (const p of corners) p.boxCorner = true;
  addConstraint(world, a, b, 1);
  addConstraint(world, b, c, 1);
  addConstraint(world, c, d, 1);
  addConstraint(world, d, a, 1);
  addConstraint(world, a, c, 1);
  addConstraint(world, b, d, 1);
  const body = {
    kind: KIND_BOX, particles: corners, w, h,
    color: o.color || 'wood', label: o.label || '',
  };
  world.bodies.push(body);
  return body;
}

/** A wheel: a hub particle, eight rim particles, spokes and a rim ring. */
export function addWheel(world, x, y, radius) {
  const hub = addParticle(world, x, y, 6, false, 1.2);
  const rim = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    rim.push(addParticle(world, x + Math.cos(a) * radius, y + Math.sin(a) * radius, 5, false, 0.5));
  }
  for (let i = 0; i < 8; i += 1) {
    addConstraint(world, hub, rim[i], 1);
    addConstraint(world, rim[i], rim[(i + 1) % 8], 1);
  }
  const body = { kind: KIND_WHEEL, particles: [hub, ...rim], radius, color: 'rubber' };
  world.bodies.push(body);
  return body;
}

/**
 * A rope between two points. `anchorStart` / `anchorEnd` pin that end in
 * place (a bridge cable, a crane line). Returns the body and its particles.
 */
export function addRope(world, x1, y1, x2, y2, segments, opts) {
  const o = opts || {};
  const pts = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const fixed = (i === 0 && o.anchorStart) || (i === segments && o.anchorEnd);
    pts.push(addParticle(world, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, fixed, 0.3));
  }
  for (let i = 0; i < segments; i += 1) {
    addConstraint(world, pts[i], pts[i + 1], 0.9, o.breakable ? 1.5 : 0);
  }
  const body = { kind: KIND_ROPE, particles: pts, color: 'rope' };
  world.bodies.push(body);
  return body;
}

/** A bomb: a ball with a fuse. It goes off on its own after `fuse` seconds. */
export function addBomb(world, x, y, fuse) {
  const p = addParticle(world, x, y, 13, false, 1.2);
  const body = { kind: KIND_BOMB, particles: [p], radius: 13, fuse: fuse === undefined ? 1.2 : fuse, age: 0 };
  world.bodies.push(body);
  return body;
}

/** A star: a light ball the challenges ask the player to knock down. */
export function addStar(world, x, y) {
  const p = addParticle(world, x, y, 12, false, 0.5);
  const body = { kind: KIND_STAR, particles: [p], radius: 12 };
  world.bodies.push(body);
  return body;
}

/** A fixed pin in the world: ropes and bridges hang from these. */
export function addAnchor(world, x, y) {
  const p = addParticle(world, x, y, 4, true, 0);
  p.noCollide = true;
  return p;
}

/** Pin a body to a fixed pivot point: a fixed particle at (x, y) tied to
 * every particle of the body, so the body can rotate around the point but
 * cannot slide off it. A lever resting on a narrow fulcrum slides off and
 * ends up on the floor; a pinned lever is a real catapult hinge. */
export function addPivot(world, body, x, y) {
  const pin = addParticle(world, x, y, 4, true, 0);
  pin.noCollide = true;
  for (const p of body.particles) addConstraint(world, pin, p, 1);
  return pin;
}

/** Remove a body and every particle and constraint that belongs to it. */
export function removeBody(world, body) {
  const set = new Set(body.particles);
  world.constraints = world.constraints.filter((c) => !set.has(c.a) && !set.has(c.b));
  world.particles = world.particles.filter((p) => !set.has(p));
  world.bodies = world.bodies.filter((b) => b !== body);
}

/** The body whose nearest particle is within `maxDist` of (x, y), or null. */
export function bodyAt(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist === undefined ? 60 : maxDist;
  for (const body of world.bodies) {
    for (const p of body.particles) {
      const d = Math.hypot(p.x - x, p.y - y) + (body.kind === KIND_BALL || body.kind === KIND_BOMB || body.kind === KIND_STAR ? 0 : 0);
      if (d < bestD) {
        bestD = d;
        best = body;
      }
    }
  }
  return best;
}

function collideParticleGround(p) {
  if (p.invMass === 0) return;
  if (p.y + p.radius > FIELD.groundY) {
    p.y = FIELD.groundY - p.radius;
    // Ground friction: keep only part of the horizontal velocity.
    const vx = (p.x - p.px) * GROUND_FRICTION;
    p.px = p.x - vx;
    p.onGround = true;
  }
  if (p.x - p.radius < 0) {
    p.x = p.radius;
  } else if (p.x + p.radius > FIELD.width) {
    p.x = FIELD.width - p.radius;
  }
  if (p.y - p.radius < 0) {
    p.y = p.radius;
  }
}

function collideParticles(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i += 1) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j += 1) {
      const b = ps[j];
      // A box corner is a structural point, not a surface: the rectangle
      // test below handles everything touching a box, and two corners
      // shoving each other is what slides a stack apart.
      if (a.boxCorner || b.boxCorner) continue;
      if (a.noCollide || b.noCollide) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = (min - d) / d;
      const total = a.invMass + b.invMass;
      if (total === 0) continue;
      let pushA;
      let pushB;
      if (a.invMass === 0) { pushA = 0; pushB = overlap; }
      else if (b.invMass === 0) { pushA = overlap; pushB = 0; }
      else { pushA = (b.invMass / total) * overlap; pushB = (a.invMass / total) * overlap; }
      a.x -= dx * pushA;
      a.y -= dy * pushA;
      b.x += dx * pushB;
      b.y += dy * pushB;
    }
  }
}

/**
 * Push a particle out of a box. A box is a rigid frame of four corner
 * particles, so the box itself is the oriented rectangle through them: the
 * particle is tested against that rectangle in the box's own frame and
 * pushed out along the smallest penetration axis. Testing against the
 * rectangle -- not against each edge as a segment -- matters: a segment test
 * catches a particle that has sunk inside the box on the wrong edge and
 * holds it there, so a stack squashes a little more at every level until
 * it falls. The rectangle test always pushes out the nearest face.
 */
/**
 * Push a particle out of a box. A box is a rigid frame of four corner
 * particles, so the box itself is the oriented rectangle through them: the
 * particle is tested against that rectangle in the box's own frame. Outside
 * the rectangle it is pushed away from the closest point on it (which is
 * what makes a ball roll correctly around a plank's corner); with its
 * centre inside it is pushed out along the smallest penetration axis.
 * Testing against the rectangle -- not against each edge as a segment --
 * matters: a segment test catches a particle that has sunk inside the box
 * on the wrong edge and holds it there, so a stack squashes a little more
 * at every level until it falls.
 */
function collideParticleBoxes(world, factor, cap = 4) {
  for (const body of world.bodies) {
    if (body.kind !== KIND_BOX) continue;
    const [a, b, c, d] = body.particles;
    const cx = (a.x + b.x + c.x + d.x) / 4;
    const cy = (a.y + b.y + c.y + d.y) / 4;
    // The box's angle from its top edge.
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len = Math.hypot(ex, ey) || 1;
    const cos = ex / len;
    const sin = ey / len;
    const hw = body.w / 2 + 2;
    const hh = body.h / 2;
    for (const p of world.particles) {
      if (body.particles.includes(p)) continue;
      if (p.noCollide) continue; // pivots and anchors are fixed points, not bodies
      const dx = p.x - cx;
      const dy = p.y - cy;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      const r = p.radius;
      // Closest point on the rectangle to the particle, in local space.
      const qx = Math.max(-hw, Math.min(hw, lx));
      const qy = Math.max(-hh, Math.min(hh, ly));
      const ddx = lx - qx;
      const ddy = ly - qy;
      const d2 = ddx * ddx + ddy * ddy;
      let nx;
      let ny;
      let push;
      if (d2 > 1e-9) {
        // Outside: the push runs from the closest point to the centre.
        const d = Math.sqrt(d2);
        if (d >= r) continue;
        push = Math.min(r - d, cap) * factor;
        nx = ddx / d;
        ny = ddy / d;
      } else {
        // Centre inside: out along the smallest penetration axis.
        const ox = hw + r - Math.abs(lx);
        const oy = hh + r - Math.abs(ly);
        if (ox < oy) {
          push = Math.min(ox, cap) * factor;
          nx = lx >= 0 ? 1 : -1;
          ny = 0;
        } else {
          push = Math.min(oy, cap) * factor;
          nx = 0;
          ny = ly >= 0 ? 1 : -1;
        }
      }
      // The local normal into world space.
      const nwx = cos * nx - sin * ny;
      const nwy = sin * nx + cos * ny;
      // Split the push by inverse mass, as the particle-particle test does:
      // a plank resting on two small corner points must be held up by them,
      // not sink through while the points take the whole push. The box's
      // share is spread over its four corners.
      const boxInvMass = body.particles.reduce((s, q) => s + q.invMass, 0);
      const totalInvMass = p.invMass + boxInvMass;
      let particleShare;
      let boxShare;
      if (totalInvMass === 0) { particleShare = 0; boxShare = 0; }
      else if (p.invMass === 0) { particleShare = 0; boxShare = 1; }
      else if (boxInvMass === 0) { particleShare = 1; boxShare = 0; }
      else { particleShare = boxInvMass / totalInvMass; boxShare = p.invMass / totalInvMass; }
      const wx = nwx * push * particleShare;
      const wy = nwy * push * particleShare;
      p.x += wx;
      p.y += wy;
      // Friction: kill part of the particle's velocity along the face, so a
      // plank resting on another does not slide off at the first wobble.
      // In verlet terms the velocity is (p - pp); shrinking its tangential
      // part means moving pp toward p along the tangent.
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const vn = vx * nwx + vy * nwy;
      const tx = vx - vn * nwx;
      const ty = vy - vn * nwy;
      p.px += tx * 0.35;
      p.py += ty * 0.35;
      // The box takes its share of the push: every corner moves by the
      // box's share, so the whole rigid box translates by that much (the
      // share is not divided by four -- that would move the box by only a
      // quarter of its share, and a plank resting on two small points
      // would sink straight through them).
      for (const q of body.particles) {
        q.x -= nwx * push * boxShare;
        q.y -= nwy * push * boxShare;
      }
    }
  }
}

function solveConstraints(world) {
  for (const c of world.constraints) {
    if (c.dead) continue;
    const dx = c.b.x - c.a.x;
    const dy = c.b.y - c.a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) continue;
    if (c.breakAt > 0 && dist > c.rest * c.breakAt) {
      c.dead = true;
      world.broken += 1;
      continue;
    }
    const diff = ((dist - c.rest) / dist) * c.stiffness * 0.5;
    const total = c.a.invMass + c.b.invMass;
    if (total === 0) continue;
    const wa = c.a.invMass / total;
    const wb = c.b.invMass / total;
    c.a.x += dx * diff * 2 * wa;
    c.a.y += dy * diff * 2 * wa;
    c.b.x -= dx * diff * 2 * wb;
    c.b.y -= dy * diff * 2 * wb;
  }
  world.constraints = world.constraints.filter((c) => !c.dead);
}

function explode(world, x, y) {
  const radius = 200; // wider than the 180 px bomb spacing in the chain scene, so the blast reaches the next bomb
  const power = 900;
  for (const p of world.particles) {
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius || d === 0) continue;
    const force = (1 - d / radius) * power;
    // A verlet kick: shove the previous position the other way.
    p.px -= (dx / d) * force * STEP;
    p.py -= (dy / d) * force * STEP;
  }
  // A blast lights nearby bombs: their fuses drop to a blink, so a row of
  // bombs goes off as a chain reaction instead of one at a time.
  for (const b of world.bodies) {
    if (b.kind !== KIND_BOMB) continue;
    const p = b.particles[0];
    if (Math.hypot(p.x - x, p.y - y) < radius) {
      b.fuse = Math.min(b.fuse, b.age + 0.15);
    }
  }
  for (let i = 0; i < 26; i += 1) {
    const rnd = world.random || Math.random;
    const a = rnd() * Math.PI * 2;
    const speed = 60 + rnd() * 320;
    world.debris.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 120,
      life: 0.5 + rnd() * 0.7,
      age: 0,
      size: 3 + rnd() * 7,
      color: ['#ff9a3d', '#ffd94a', '#ff5a3d', '#8b8f98'][Math.floor(rnd() * 4)],
    });
  }
  world.shake = 14;
  world.explosions += 1;
}

/** One fixed step of the world. `drag` is {particle, x, y} or null. */
export function stepWorld(world, drag) {
  const g = GRAVITY * world.gravityScale * STEP * STEP;
  for (const p of world.particles) {
    if (p.fixed) continue;
    const vx = (p.x - p.px) * DAMPING;
    const vy = (p.y - p.py) * DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + g;
    p.onGround = false;
  }
  if (drag && drag.particle && !drag.particle.fixed) {
    // A spring to the mouse: pull the grabbed particle toward the cursor.
    const p = drag.particle;
    p.x += (drag.x - p.x) * 0.35;
    p.y += (drag.y - p.y) * 0.35;
  }
  for (let i = 0; i < SOLVER_ITERATIONS; i += 1) {
    solveConstraints(world);
    collideParticles(world);
    // The rectangle test runs inside the loop at a soft factor: a tall
    // stack only stands when each level is shored up every iteration,
    // but a full-strength push every iteration whips a sagging bridge
    // plank clean off the screen. At 0.4 the ten iterations converge to
    // nearly the full correction (1 - 0.6^10) without any single shove.
    collideParticleBoxes(world, 0.4, 4);
  }
  for (const p of world.particles) collideParticleGround(p);

  // Bombs tick and go off.
  for (const body of [...world.bodies]) {
    if (body.kind !== KIND_BOMB) continue;
    body.age += STEP;
    if (body.age >= body.fuse) {
      const p = body.particles[0];
      explode(world, p.x, p.y);
      removeBody(world, body);
    }
  }

  // Debris ages out.
  for (const d of world.debris) {
    d.age += STEP;
    d.vy += GRAVITY * 0.4 * STEP;
    d.x += d.vx * STEP;
    d.y += d.vy * STEP;
    if (d.y > FIELD.groundY) {
      d.y = FIELD.groundY;
      d.vy *= -0.4;
      d.vx *= 0.7;
    }
  }
  world.debris = world.debris.filter((d) => d.age < d.life);
  if (world.shake > 0) world.shake *= 0.88;
  world.time += STEP;
}

export function clearWorld(world) {
  world.particles.length = 0;
  world.constraints.length = 0;
  world.bodies.length = 0;
  world.debris.length = 0;
  world.shake = 0;
  world.time = 0;
  world.explosions = 0;
  world.broken = 0;
}
