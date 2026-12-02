// Entry hand-in script for Anagram Avalanche (Node 22, standard library only).
// Copies game/ and screenshots/ into /output (or $MAKEFUN_OUTPUT_DIR) and writes
// dossier.json with buildDossier from ./vendor/makefun-game.ts.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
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

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });

const screenshotsDest = join(outputDir, 'screenshots');
mkdirSync(screenshotsDest, { recursive: true });
const screenshotsSrc = join(repoDir, 'screenshots');
if (existsSync(screenshotsSrc)) {
  cpSync(screenshotsSrc, screenshotsDest, { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierBytes = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(formatRefusalReport(outputDir, caps, error));
  process.exitCode = 1;
}

function isDir(targetPath: string): boolean {
  try {
    return lstatSync(targetPath).isDirectory();
  } catch {
    return false;
  }
}

function readHeaderBytes(filePath: string, length: number): Buffer {
  const buf = Buffer.alloc(length);
  const fd = openSync(filePath, 'r');
  try {
    readSync(fd, buf, 0, length, 0);
  } finally {
    closeSync(fd);
  }
  return buf;
}

function isPngOrJpeg(head: Buffer): boolean {
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isPng = head.equals(pngSig);
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  return isPng || isJpeg;
}

function collectRefusals(dir: string, limitCaps: DossierCaps): string[] {
  const issues: string[] = [];
  const fmt = (value: number): string => value.toLocaleString('en-US');

  const gameRoot = join(dir, 'game');
  const maxFiles = limitCaps.game_max_files ?? Infinity;
  const maxBytes = limitCaps.game_max_bytes ?? Infinity;
  const maxPathBytes = limitCaps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isDir(gameRoot)) {
    issues.push('dossier: game/ is missing or not a directory');
  } else {
    let entryCount = 0;
    let totalBytes = 0;
    let indexSize: number | null = null;
    let indexIsDir = false;
    const stack = [''];

    while (stack.length > 0) {
      const rel = stack.pop()!;
      const abs = rel === '' ? gameRoot : join(gameRoot, rel);
      const entries = readdirSync(abs, { withFileTypes: true });
      for (const entry of entries) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathLen = Buffer.byteLength(relPath);
        if (pathLen > maxPathBytes) {
          issues.push(`dossier cap: game/${relPath} path is ${fmt(pathLen)} bytes (max ${fmt(maxPathBytes)})`);
        }
        entryCount += 1;
        const stat = lstatSync(join(gameRoot, relPath));
        if (stat.isDirectory()) {
          if (relPath === 'index.html') indexIsDir = true;
          stack.push(relPath);
        } else if (stat.isFile()) {
          totalBytes += stat.size;
          if (relPath === 'index.html') indexSize = stat.size;
        } else {
          issues.push(`dossier: game/${relPath} must be a regular file or directory`);
        }
      }
    }

    if (entryCount > maxFiles) {
      issues.push(`dossier cap: game/ has ${fmt(entryCount)} entries (max ${fmt(maxFiles)})`);
    }
    if (totalBytes > maxBytes) {
      issues.push(`dossier cap: game/ totals ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)})`);
    }
    if (indexIsDir) {
      issues.push('dossier: game/index.html is a directory, not a file');
    } else if (indexSize === null) {
      issues.push('dossier: game/index.html is missing');
    } else if (indexSize > INDEX_HTML_MAX_BYTES) {
      issues.push(`dossier cap: game/index.html is ${fmt(indexSize)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsRoot = join(dir, 'screenshots');
  const maxShots = Math.min(limitCaps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limitCaps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isDir(shotsRoot)) {
    issues.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const names = readdirSync(shotsRoot, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();

    if (names.length === 0) {
      issues.push('dossier: screenshots/ contains no image files');
    }
    if (names.length > maxShots) {
      issues.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)})`);
    }

    for (const name of names) {
      const fullPath = join(shotsRoot, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        issues.push(`dossier: screenshots/${name} has an invalid filename`);
      }
      const size = lstatSync(fullPath).size;
      if (size > maxShotBytes) {
        issues.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = readHeaderBytes(fullPath, 8);
      if (!isPngOrJpeg(head)) {
        issues.push(`dossier: screenshots/${name} is not a valid PNG or JPEG`);
      }
    }
  }

  return issues;
}

function formatRefusalReport(dir: string, limitCaps: DossierCaps, err: Error): string {
  let issues: string[] = [];
  try {
    issues = collectRefusals(dir, limitCaps);
  } catch {
    // Fallback to buildDossier's message if the filesystem changed while scanning.
  }
  if (issues.length === 0) {
    return `main.ts: no dossier.json written: ${err.message}`;
  }
  return [
    `main.ts: no dossier.json written (${issues.length} ${issues.length === 1 ? 'issue' : 'issues'}):`,
    ...issues.map((line) => `  ${line}`),
    `(first error from buildDossier: ${err.message})`,
  ].join('\n');
}
