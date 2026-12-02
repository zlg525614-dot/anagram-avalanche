// Word scoring formula for Anagram Avalanche:
// score = word length * letter rarity sum * combo multiplier.

import { getLetterRarity } from './words.js';

export function calculateWordRarity(word) {
  const clean = String(word || '').trim().toUpperCase();
  let sum = 0;
  for (const ch of clean) {
    sum += getLetterRarity(ch);
  }
  return sum;
}

export function scoreWord(word, combo) {
  const clean = String(word || '').trim().toUpperCase();
  const length = clean.length;
  const rarity = calculateWordRarity(clean);
  const multiplier = Math.max(1, Math.floor(Number(combo) || 1));
  const points = length * rarity * multiplier;

  return {
    word: clean,
    length,
    rarity,
    combo: multiplier,
    points,
  };
}

export function formatScore(points) {
  return Math.max(0, Math.round(Number(points) || 0)).toLocaleString('en-US');
}
