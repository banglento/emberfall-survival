// Emberfall Survival — the hand-in program (Node 22, standard library only).
//
// The game is plain static files under game/ (game/index.html plus its ES
// modules, no library, no network request) and 3-4 screenshots of it in
// screenshots/. This program hands the entry in: it copies game/ and
// screenshots/ from beside this file into /output and writes
// /output/dossier.json, the summary the judge reads, using the vendored
// make.fun library (vendor/makefun-game.ts, the kit's copy, unchanged).
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): text_max_bytes shapes the
// dossier text; the rest refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB, more than 993 entries in game/
// or 48 MiB of game files, a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

/** One line per refusal buildDossier would make, for a readable stderr. */
function refusalReport(dir: string, err: Error): string {
  const lines: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  const entriesOf = (path: string): string[] => {
    try {
      return readdirSync(path, { withFileTypes: true }).map((e) => e.name);
    } catch {
      return [];
    }
  };

  // game/: must exist, hold index.html, stay under the caps.
  if (!existsSync(gameDir)) lines.push('dossier: game/ is missing (it holds the static game, index.html at its root)');
  else {
    const names = entriesOf(gameDir);
    if (!names.includes('index.html')) lines.push('dossier: game/index.html is missing (the page a browser opens)');
    else {
      const bytes = lstatSync(join(gameDir, 'index.html')).size;
      if (bytes > INDEX_HTML_MAX_BYTES) lines.push(`dossier cap: game/index.html is ${n(bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
    }
    let total = 0;
    let count = 0;
    const walk = (path: string) => {
      for (const name of entriesOf(path)) {
        const full = join(path, name);
        count++;
        const st = lstatSync(full);
        if (st.isDirectory()) walk(full);
        else if (st.isFile()) total += st.size;
        else lines.push(`dossier: game/${name} is a link or special file (game/ holds plain files only)`);
      }
    };
    walk(gameDir);
    if (count > 993) lines.push(`dossier cap: game/ has ${n(count)} entries (max 993)`);
    if (total > 50331648) lines.push(`dossier cap: game/ files total ${n(total)} bytes (max 48 MiB)`);
  }

  // screenshots/: 3-4 PNG/JPEG files, each under 256 KiB.
  if (!existsSync(shotsDir)) lines.push('dossier: screenshots/ is missing (it holds the game screenshots)');
  else {
    const shots = entriesOf(shotsDir)
      .filter((name) => !name.startsWith('.') && lstatSync(join(shotsDir, name)).isFile())
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) lines.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const full = join(shotsDir, name);
      const bytes = lstatSync(full).size;
      if (bytes > maxShotBytes) lines.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(full, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      const isPng = head.equals(pngHead);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }

  if (lines.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length === 1 ? '1 reason' : `${lines.length} reasons`}):`,
    ...lines.map((l) => `  ${l}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
