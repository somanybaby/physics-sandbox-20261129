// The preset scenes: what the toolbar's scene buttons build, and the
// challenges that give free play a goal. Each one is a small arrangement of
// the physics engine's parts, so a scene is a few calls, not a level file.

import { FIELD } from './config.js';
import {
  KIND_BOX, KIND_STAR,
  addBall, addBomb, addBox, addPivot, addRope, addStar,
} from './physics.js';

const GROUND = FIELD.groundY;

/** A tall plank tower with a ball and a star on top. Flat planks stacked
 * one on the next, alternating a little narrower and a little offset, like
 * a hand-stacked pile: flat-on-flat stacks stand for good in this engine,
 * while uprights sandwiched between flats slowly sink, so the tower uses
 * flats only. It stands until something knocks it. */
export function buildTower(world) {
  const cx = 640;
  let y = GROUND; // the top surface of the level below; the ground first
  for (let level = 0; level < 12; level += 1) {
    const w = level % 2 === 0 ? 150 : 132;
    addBox(world, cx, y - 7, w, 14, 0);
    y -= 14;
  }
  const topY = y;
  addBall(world, cx, topY - 22, 20);
  addStar(world, cx, topY - 72);
  return { name: 'Tower', hint: 'Knock the star to the ground!' };
}

function nearestCable(cable, x) {
  let nearest = cable.particles[0];
  let best = Infinity;
  for (const p of cable.particles) {
    const d = Math.abs(p.x - x);
    if (d < best) { best = d; nearest = p; }
  }
  return nearest;
}

/** A rope bridge across a gap, its planks hung from the cable. */
export function buildBridge(world) {
  // Two stone platforms with a gap between them. They are fixed
  // terrain: a deck plank once swung over the left platform and launched
  // it clean into the sky.
  addBox(world, 180, GROUND - 40, 300, 80, 0, { color: 'stone', fixed: true });
  addBox(world, 1100, GROUND - 40, 300, 80, 0, { color: 'stone', fixed: true });
  // One cable across the gap, pinned at both ends, free to sag. It is
  // built already sagging on a shallow curve close to its resting shape:
  // a straight cable falls and yanks the deck as it sags.
  const cable = addRope(world, 330, GROUND - 80, 950, GROUND - 80, 20, {
    anchorStart: true, anchorEnd: true, breakable: true,
  });
  cable.particles.forEach((p, i) => {
    if (p.invMass === 0) return; // the pinned ends stay put
    const t = i / (cable.particles.length - 1);
    const dy = 55 * Math.sin(Math.PI * t);
    p.y += dy; p.py += dy;
  });
  // The deck: planks hung from the nearest cable particle, so the bridge
  // holds together until the cable snaps.
  for (let i = 1; i < 10; i += 1) {
    const t = i / 10;
    const x = 330 + (950 - 330) * t;
    const plank = addBox(world, x, GROUND - 52, 48, 12, 0);
    // Hang each top corner from its own cable particle, so the plank
    // hangs level and cannot swing like a pendulum off one point.
    const left = nearestCable(cable, x - 24);
    const right = nearestCable(cable, x + 24);
    world.constraints.push({ a: plank.particles[0], b: left, rest: 22, stiffness: 1, breakAt: 0, dead: false });
    world.constraints.push({ a: plank.particles[1], b: right, rest: 22, stiffness: 1, breakAt: 0, dead: false });
  }
  // A heavy ball resting on the deck. It used to drop from above, but
  // the impact launched a deck plank clean off the screen; resting on
  // the deck, its weight still sags the bridge down to the ground.
  addBall(world, 640, 564, 26);
  return { name: 'Bridge', hint: 'Drop the ball — can the bridge hold?' };
}

/** A domino run: standing planks in a line, a ball on a ramp to start it. */
export function buildDomino(world) {
  const startX = 180;
  for (let i = 0; i < 14; i += 1) {
    const x = startX + i * 62;
    const y = GROUND - 34;
    // Alternate a little lean so the run reads as a curve.
    addBox(world, x, y, 12, 68, i % 4 === 3 ? 0.12 : 0);
  }
  // A ramp and a starter ball at the head of the run.
  addBox(world, 120, GROUND - 60, 120, 12, -0.5);
  addBall(world, 96, GROUND - 130, 18);
  // A prize at the end: a star on a small tower.
  addBox(world, 1080, GROUND - 7, 120, 14, 0);
  addBox(world, 1080, GROUND - 28, 14, 42, 0);
  addStar(world, 1080, GROUND - 70);
  return { name: 'Domino Run', hint: 'Tip the first domino!' };
}

/** A catapult: a lever plank on a fulcrum, a ball on the long end.
 * The pivot sits off-centre (260, not the lever's middle at 300), so
 * the long arm is 210 px and the short arm 130: the long end moves
 * 1.6x as far and as fast as the short end drops. The lever starts
 * tilted with the long end down -- the loaded position -- and the ball
 * sits on it; slam the short end and the long end flicks up. The
 * fulcrum top is narrow (24 px) so the lever pivots on a point instead
 * of dragging its whole face across a wide block. */
export function buildCatapult(world) {
  // A stone base under the arm, and nothing else: the arm is pinned at
  // its centre and rotates around the pin, and the base top sits 33 px
  // below the arm's underside, so the arm never touches it. A post
  // between them was the problem -- the arm's underside swept across
  // it and either friction-locked or knocked the whole fulcrum over.
  // (A round ball fulcrum was tried too: the slam ball just rolled off
  // the arm instead of flicking it.)
  addBox(world, 300, GROUND - 30, 90, 60, 0, { color: 'stone', fixed: true });
  const lever = addBox(world, 300, GROUND - 103, 340, 20, 0.15); // 20 thick so a fast slam ball cannot tunnel through it in one step
  addPivot(world, lever, 300, GROUND - 103); // the hinge: it rotates, never slides off
  // A stop on the lever just inside the ball: as the arm swings up the
  // ball would roll back toward the pivot and leave early, flying
  // backwards. The stop holds it at the tip until the arm is past level
  // and the tip is moving up and toward the target.
  const stop = addBox(world, 408, GROUND - 118, 14, 16, 0.15, { color: 'metal' });
  // Tether the stop to the lever by ONE short link to the near top
  // corner: it rests on the arm by gravity, and the tether only stops
  // it sliding off the end. Two links -- one of them 269 px long, to
  // the far corner -- over-constrained the arm and drove it the wrong
  // way when the slam landed.
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  world.constraints.push({ a: stop.particles[2], b: lever.particles[1], rest: dist(stop.particles[2], lever.particles[1]), stiffness: 1, breakAt: 0, dead: false });
  addBall(world, 440, GROUND - 110, 14);
  // A target tower downrange.
  const tx = 980;
  for (let level = 0; level < 4; level += 1) {
    addBox(world, tx, GROUND - 7 - level * 16, 110 - level * 16, 14, 0);
  }
  addStar(world, tx, GROUND - 7 - 4 * 30 - 30);
  return { name: 'Catapult', hint: 'Slam the short end — launch the ball!' };
}

/** A crane with a chained wrecking ball, and a tower to smash. */
export function buildWrecking(world) {
  // The crane mast and jib. The mast is fixed: the crane is scenery,
  // only its ball moves.
  addBox(world, 180, GROUND - 180, 36, 360, 0, { color: 'metal', fixed: true });
  addBox(world, 320, GROUND - 330, 320, 22, 0, { color: 'metal' });
  addAnchor(world, 450, GROUND - 318);
  const chain = addRope(world, 450, GROUND - 318, 450, GROUND - 120, 8, { anchorStart: true });
  const last = chain.particles[chain.particles.length - 1];
  addBall(world, last.x, last.y + 30, 30);
  // The tower to smash.
  const tx = 880;
  for (let level = 0; level < 5; level += 1) {
    addBox(world, tx, GROUND - 7 - level * 16, 130, 14, 0);
    if (level < 4) {
      addBox(world, tx - 40, GROUND - 24 - level * 16, 14, 34, 0);
      addBox(world, tx + 40, GROUND - 24 - level * 16, 14, 34, 0);
    }
  }
  addStar(world, tx, GROUND - 7 - 5 * 34 - 34);
  return { name: 'Wrecking Ball', hint: 'Swing the ball into the tower!' };
}

/** A row of bombs between towers: light one and watch the chain go. */
export function buildChainReaction(world) {
  const xs = [300, 480, 660, 840, 1020];
  xs.forEach((x, i) => {
    for (let level = 0; level < 3; level += 1) {
      addBox(world, x, GROUND - 7 - level * 16, 100, 14, 0);
    }
    if (i < xs.length - 1) addBomb(world, x + 90, GROUND - 13, 99); // lit by the first
  });
  addBomb(world, 210, GROUND - 13, 1.2);
  return { name: 'Chain Reaction', hint: 'The first bomb is lit — stand back!' };
}

export const SCENES = {
  tower: buildTower,
  bridge: buildBridge,
  domino: buildDomino,
  catapult: buildCatapult,
  wrecking: buildWrecking,
  chain: buildChainReaction,
};

/** Challenges: a goal to check each step, and the text to show when it lands. */
export function checkChallenges(world, challenge) {
  if (!challenge) return null;
  if (challenge === 'star') {
    for (const b of world.bodies) {
      if (b.kind === KIND_STAR) {
        const p = b.particles[0];
        if (p.y + p.radius >= GROUND - 2) return 'Star down! You toppled the tower!';
      }
    }
  }
  if (challenge === 'bridge') {
    let fallen = 0;
    for (const b of world.bodies) {
      // A deck plank counts as down when its corner rests near the ground.
      if (b.kind === KIND_BOX && b.w === 56 && b.particles[0].y > GROUND - 16) fallen += 1;
    }
    if (fallen >= 4) return 'Bridge broken! The deck is down!';
  }
  if (challenge === 'bomb') {
    if (world.explosions >= 3) return 'Chain reaction! Three bombs went off!';
  }
  return null;
}
