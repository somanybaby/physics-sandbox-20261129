# Tumbleworks — a physics sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/somanybaby/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/somanybaby/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Entry for [Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) ($100, 50 places paid).

**Tumbleworks** is a 2D physics sandbox that runs in a desktop browser from
static files — no build step, no network, no library. Build with a toolbar
of parts (balls, crates, planks, wheels, ropes, bombs), grab and drag
anything with the mouse, and watch it tumble: towers topple, bridges sag
and snap, dominoes run, catapults launch, and bombs set off chain
reactions.

## How to play

- **Tools** (toolbar or keys 1–8): Grab, Ball, Crate, Plank, Wheel, Rope,
  Bomb, Erase. Click to place; with Rope, click two ends. Right-click
  removes a body. Grab drags bodies around with a spring.
- **Scenes**: Tower, Bridge, Domino, Catapult, Wrecking, Chain — each one
  is a ready-made arrangement to play with or break.
- **Challenges**: knock the star to the ground, break the bridge, set off
  three bombs. Winning one scores a point and shows a banner.
- **Controls**: Space pauses, G cycles gravity (Earth / Moon / Heavy),
  C clears the field, R rebuilds the current scene.

## The physics

A small verlet engine written for this game (`game/src/physics.js`):
particles with previous positions, distance constraints that hold shapes
together, and circle / segment collisions. A plank is four corner
particles with edge and diagonal constraints; a wheel is a hub with rim
particles and spokes; a rope is a chain of particles. Boxes collide
against each other's edges, so towers genuinely stack — and genuinely
fall. Ropes snap when stretched too far. Bombs kick every particle in
a radius and throw debris.

## Run

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the kit's library.
- `game/` — the game: `index.html` plus `src/` (one job per file:
  `config.js` tuning, `random.js` seeded RNG, `physics.js` the engine,
  `scenes.js` presets and challenges, `render.js` the canvas painter,
  `input.js` mouse and keyboard, `sound.js` synthesized sounds,
  `shots.js` the screenshot scenes, `main.js` the loop).
- `screenshots/` — 4 real renders of the game in a browser.
- `shots.json` — the scenes behind the screenshots.

## License

MIT — see [LICENSE](LICENSE).
