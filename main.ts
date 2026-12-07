// Harbor Lights Soccer — the entry program for best-soccer-game-20261207-1600
// (Node 22, standard library only). It copies this repository's game/ and
// screenshots/ beside it to /output (or $MAKEFUN_OUTPUT_DIR outside the grader)
// and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts,
// the kit's own library, so the dossier is byte for byte what the scorer would
// write from the same files. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (the kit's gate.json): only text_max_bytes shapes the
// dossier's bytes; the others refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB; more than 993 entries in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes.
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

/**
 * Every reason buildDossier would refuse `out` under `caps`, one line each:
 * game/ checked entry by entry (missing index.html, too many entries, too many
 * bytes, a path too long, a link or special file), and screenshots/ checked
 * file by file (none, too many, too big, not a PNG or JPEG). buildDossier
 * itself stops at its first refusal; this lists them all so a local run shows
 * everything to fix at once.
 */
function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  let indexBytes: number | null = null;
  const walk = (rel: string): void => {
    let entries;
    try {
      entries = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes!) {
        found.push(`dossier cap: game/${path} is a path over ${fmt(caps.game_path_max_bytes!)} bytes`);
      }
      gameEntries += 1;
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) walk(path);
      else if (st.isFile()) {
        gameBytes += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else {
        found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
  };
  try {
    if (!lstatSync(gameDir).isDirectory()) throw new Error('not a directory');
    walk('');
  } catch {
    found.push('dossier: game/ is missing or not a directory');
  }
  if (gameEntries > caps.game_max_files!) {
    found.push(`dossier cap: game/ has ${fmt(gameEntries)} files and directories (max ${fmt(caps.game_max_files!)})`);
  }
  if (gameBytes > caps.game_max_bytes!) {
    found.push(`dossier cap: game/'s files come to ${fmt(gameBytes)} bytes (max ${fmt(caps.game_max_bytes!)})`);
  }
  if (indexBytes === null) found.push('dossier: game/index.html is missing');
  else if (indexBytes > 1024 * 1024) found.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max 1,048,576)`);

  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > caps.screenshots!.max) {
      found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots!.max})`);
    }
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const bytes = readFileSync(join(shotsDir, name));
      if (bytes.length > caps.screenshots!.max_bytes) {
        found.push(`dossier cap: screenshots/${name} is ${fmt(bytes.length)} bytes (max ${fmt(caps.screenshots!.max_bytes)})`);
      }
      const head = bytes.subarray(0, 8);
      if (!head.equals(png) && !(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  return found;
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossier.length.toLocaleString('en-US')} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = listRefusals(out);
  if (found.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
        ...found.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join('\n'),
    );
  }
  process.exitCode = 1;
}
