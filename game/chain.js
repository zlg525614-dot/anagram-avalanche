// Chain rule validation and combo multiplier tracking for Anagram Avalanche.
// Every word after the first must start with the last letter of the previous word.

export const MAX_COMBO = 5;

export function createChainState() {
  return {
    prevWord: null,
    requiredLetter: null,
    combo: 1,
    streak: 0,
    longestChain: 0,
    chainWords: [],
  };
}

/**
 * Return the required starting letter for the next word, or null if any letter works.
 */
export function getRequiredStartLetter(prevWord) {
  if (!prevWord) return null;
  const clean = String(prevWord).trim().toUpperCase();
  return clean.length > 0 ? clean[clean.length - 1] : null;
}

/**
 * Check whether `word` satisfies the chain link from `prevWord`.
 */
export function isChainValid(prevWord, word) {
  const required = getRequiredStartLetter(prevWord);
  if (!required) return true;
  const clean = String(word || '').trim().toUpperCase();
  return clean.length > 0 && clean[0] === required;
}

/**
 * Record an accepted word, raise the combo (up to x5), and return the updated state
 * along with the combo multiplier awarded to this word.
 */
export function advanceChain(state, word) {
  const clean = String(word).trim().toUpperCase();
  const nextStreak = state.streak + 1;
  const awardedCombo = Math.min(MAX_COMBO, nextStreak);
  const nextLongest = Math.max(state.longestChain, nextStreak);
  const requiredLetter = getRequiredStartLetter(clean);

  const nextState = {
    prevWord: clean,
    requiredLetter,
    combo: awardedCombo,
    streak: nextStreak,
    longestChain: nextLongest,
    chainWords: [...state.chainWords, clean],
  };

  return {
    state: nextState,
    awardedCombo,
  };
}

/**
 * Reset the combo multiplier to x1 after a rejected submission.
 */
export function resetChainCombo(state) {
  return {
    ...state,
    combo: 1,
    streak: 0,
  };
}
