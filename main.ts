// Tumbleworks — the hand-in program for the make.fun physics sandbox bounty.
// It copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the kit's
// vendored library. Node 22 standard library only: nothing is installed
// before it runs, and it runs twice and must write the same bytes both
// times, so it does no work that depends on the clock or the network.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The scorer's own caps (from the kit's gate): only text_max_bytes shapes
// the dossier's bytes; the others refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; more than 993 files in
// game/ or 48 MiB of game files in all, or a path under game/ over 1000
// bytes: game/ counts beside /output's own 1000-entry cap, its screenshots/
// and dossier.json).
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Before writing the dossier, list every refusal buildDossier would make, so
// a local run prints all of them instead of stopping at the first.
function refusals(dir) {
  const found = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const walk = (path, rel) => {
    let entries = 0;
    let bytes = 0;
    for (const e of readdirSync(path, { withFileTypes: true })) {
      entries += 1;
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (Buffer.byteLength(p) > CAPS.game_path_max_bytes) {
        found.push(`dossier cap: game/${p} is a path of ${Buffer.byteLength(p)} bytes (max ${CAPS.game_path_max_bytes})`);
      }
      if (e.isDirectory()) {
        const sub = walk(join(path, e.name), p);
        entries += sub.entries;
        bytes += sub.bytes;
      } else if (e.isFile()) {
        bytes += lstatSync(join(path, e.name)).size;
      } else {
        found.push(`dossier: game/${p} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
    return { entries, bytes };
  };
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const { entries, bytes } = walk(gameDir, '');
    if (entries > CAPS.game_max_files) found.push(`dossier cap: game/ has ${entries} files and directories (max ${CAPS.game_max_files})`);
    if (bytes > CAPS.game_max_bytes) found.push(`dossier cap: game/'s files come to ${bytes} bytes (max ${CAPS.game_max_bytes})`);
    if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  }
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > CAPS.screenshots.max) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${CAPS.screenshots.max})`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > CAPS.screenshots.max_bytes) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${CAPS.screenshots.max_bytes})`);
      const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return found;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const all = refusals(out);
  console.error(
    `main.ts: no dossier.json written: buildDossier refuses this entry (${all.length} reason${all.length === 1 ? '' : 's'}):\n` +
      all.map((line) => `  ${line}`).join('\n') +
      `\n(buildDossier stopped at the first it met: ${err.message})`,
  );
  process.exitCode = 1;
}
