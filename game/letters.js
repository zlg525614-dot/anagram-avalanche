// Seeded PRNG (mulberry32), letter frequencies, level speed-up,
// and falling-letter simulation for Anagram Avalanche.

import { getLetterRarity } from './words.js';

export const ROUND_DURATION_SEC = 90;
export const TRAY_CAPACITY = 14;
export const LEVEL_INTERVAL_SEC = 20;

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

// Weighted frequencies tuned for smooth wordplay and fair chaining.
export const LETTER_WEIGHTS = Object.freeze([
  ['E', 12], ['A', 10], ['R', 8], ['T', 8], ['O', 8], ['I', 7],
  ['N', 7], ['S', 7], ['L', 6], ['D', 5], ['U', 4], ['C', 4],
  ['M', 4], ['P', 4], ['G', 3], ['H', 3], ['B', 3], ['W', 3],
  ['Y', 3], ['F', 3], ['K', 2], ['V', 2], ['J', 1], ['X', 1],
  ['Q', 1], ['Z', 1],
]);

const TOTAL_WEIGHT = LETTER_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);

/**
 * Deterministic 32-bit PRNG (mulberry32) returning floats in [0, 1).
 */
export function createRng(seed) {
  let state = (Number(seed) || 1) >>> 0;
  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Level increases every 20 seconds (Level 1..5 over a 90s blitz).
 */
export function getLevel(elapsedSec) {
  const clamped = Math.max(0, Number(elapsedSec) || 0);
  return Math.min(5, Math.floor(clamped / LEVEL_INTERVAL_SEC) + 1);
}

/**
 * Drop interval starts at 1.2s at Level 1 and speeds up each level.
 */
export function getSpawnIntervalMs(elapsedSec) {
  const level = getLevel(elapsedSec);
  const intervals = [1200, 1020, 860, 740, 640];
  return intervals[level - 1] ?? 640;
}

/**
 * Normalized fall speed (fraction of chute height per second).
 */
export function getFallSpeed(level) {
  return 0.25 + (Math.max(1, level) - 1) * 0.038;
}

/**
 * Draw the next falling letter with fair vowel balance and chain assist
 * so the required chain starting letter never becomes impossible to get.
 */
export function pickNextLetter(rng, trayTiles, fallingTiles, requiredLetter) {
  const allActive = [
    ...trayTiles.map((tile) => tile.letter),
    ...fallingTiles.map((tile) => tile.letter),
  ];

  // If the player needs a chain letter that isn't in the tray or air,
  // prioritize dropping it so the chain rule stays exciting and fair.
  if (requiredLetter && !allActive.includes(requiredLetter)) {
    if (rng() < 0.78) {
      return requiredLetter;
    }
  }

  // Keep at least two vowels available between tray and falling tiles.
  const vowelCount = allActive.filter((ch) => VOWELS.has(ch)).length;
  if (vowelCount < 2 && rng() < 0.65) {
    const vowelPool = ['A', 'E', 'I', 'O', 'U', 'E', 'A'];
    return vowelPool[Math.floor(rng() * vowelPool.length)];
  }

  // Count duplicates in tray so one letter doesn't clog the rack.
  const counts = new Map();
  for (const ch of allActive) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    let roll = rng() * TOTAL_WEIGHT;
    let chosen = 'E';
    for (const [letter, weight] of LETTER_WEIGHTS) {
      roll -= weight;
      if (roll <= 0) {
        chosen = letter;
        break;
      }
    }
    const maxAllowed = VOWELS.has(chosen) ? 3 : 2;
    if ((counts.get(chosen) ?? 0) < maxAllowed) {
      return chosen;
    }
  }

  return 'E';
}

/**
 * Create a new falling tile positioned cleanly across visual lanes.
 */
export function createFallingTile(id, letter, rng, existingFalling) {
  const laneCenters = [12, 24, 36, 50, 64, 76, 88];
  const recentHigh = existingFalling.filter((tile) => tile.y < 0.3);
  const openLanes = laneCenters.filter(
    (cx) => !recentHigh.some((tile) => Math.abs(tile.x - cx) < 11),
  );
  const pool = openLanes.length > 0 ? openLanes : laneCenters;
  const baseLane = pool[Math.floor(rng() * pool.length)];
  const jitter = (rng() - 0.5) * 5;
  const x = Math.max(8, Math.min(92, baseLane + jitter));

  return {
    id,
    letter,
    rarity: getLetterRarity(letter),
    x,
    y: -0.06,
    tiltDeg: Number(((rng() - 0.5) * 14).toFixed(1)),
    speedScale: 0.94 + rng() * 0.14,
  };
}

/**
 * Advance all falling tiles by dtSec and separate tiles that reached the tray.
 */
export function stepFallingTiles(fallingTiles, dtSec, level) {
  const baseSpeed = getFallSpeed(level);
  const active = [];
  const landed = [];

  for (const tile of fallingTiles) {
    const nextY = tile.y + baseSpeed * tile.speedScale * dtSec;
    if (nextY >= 1) {
      landed.push({
        id: tile.id,
        letter: tile.letter,
        rarity: tile.rarity,
      });
    } else {
      active.push({ ...tile, y: nextY });
    }
  }

  return { active, landed };
}
