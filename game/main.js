// Main game state machine, 90s timer, letter rain loop, input wiring,
// and deterministic ?shot=start|play|end&seed=N preview states for Anagram Avalanche.

import { isValidWord, getLetterRarity } from './words.js';
import {
  ROUND_DURATION_SEC,
  TRAY_CAPACITY,
  createRng,
  getLevel,
  getSpawnIntervalMs,
  pickNextLetter,
  createFallingTile,
  stepFallingTiles,
} from './letters.js';
import {
  MAX_COMBO,
  createChainState,
  isChainValid,
  advanceChain,
  resetChainCombo,
} from './chain.js';
import { scoreWord } from './scoring.js';
import { getDomElements, renderGame } from './render.js';
import { bindInput } from './input.js';

const MAX_LOG_ENTRIES = 12;

function createBaseState(mode = 'start') {
  return {
    mode,
    roundDurationSec: ROUND_DURATION_SEC,
    elapsedSec: 0,
    timeLeftSec: ROUND_DURATION_SEC,
    level: 1,
    score: 0,
    wordsFound: 0,
    bestWord: null,
    endReason: 'timeout',
    chain: createChainState(),
    tray: [],
    falling: [],
    stagedTileIds: [],
    previewScore: null,
    popups: [],
    logEntries: [],
    flashKind: null,
    flashTimerSec: 0,
    feedback: {
      kind: 'neutral',
      message: 'Build any 3+ letter word from the tray to start your chain.',
    },
  };
}

function getStagedWord(state) {
  let word = '';
  for (const id of state.stagedTileIds) {
    const tile = state.tray.find((entry) => entry.id === id);
    if (tile) word += tile.letter;
  }
  return word;
}

function updatePreviewScore(state) {
  const word = getStagedWord(state);
  if (
    word.length >= 3 &&
    isChainValid(state.chain.prevWord, word) &&
    isValidWord(word)
  ) {
    const nextCombo = Math.min(MAX_COMBO, state.chain.streak + 1);
    state.previewScore = scoreWord(word, nextCombo);
  } else {
    state.previewScore = null;
  }
}

function createTileObject(id, letter) {
  const upper = String(letter).toUpperCase();
  return {
    id,
    letter: upper,
    rarity: getLetterRarity(upper),
  };
}

function applyAcceptedWord(state, word, withPopup = true) {
  const { state: nextChain, awardedCombo } = advanceChain(state.chain, word);
  const scored = scoreWord(word, awardedCombo);

  state.chain = nextChain;
  state.score += scored.points;
  state.wordsFound += 1;
  if (!state.bestWord || scored.points > state.bestWord.points) {
    state.bestWord = scored;
  }

  state.logEntries.unshift({
    accepted: true,
    word: scored.word,
    points: scored.points,
    detail: `${scored.length} len x ${scored.rarity} rarity x x${awardedCombo}`,
  });
  if (state.logEntries.length > MAX_LOG_ENTRIES) {
    state.logEntries.length = MAX_LOG_ENTRIES;
  }

  state.feedback = {
    kind: 'good',
    message: `Accepted "${scored.word}" for +${scored.points} pts (x${awardedCombo})! Next starts with "${nextChain.requiredLetter}".`,
  };
  state.flashKind = 'good';
  state.flashTimerSec = 0.45;

  if (withPopup) {
    state.popups.push({
      id: Date.now() + Math.random(),
      text: `+${scored.points} PTS · x${awardedCombo}`,
      progress: 0,
    });
  }

  return scored;
}

function applyRejectedWord(state, word, feedbackMsg, logDetail) {
  state.chain = resetChainCombo(state.chain);
  state.flashKind = 'bad';
  state.flashTimerSec = 0.55;
  state.feedback = {
    kind: 'bad',
    message: feedbackMsg,
  };

  state.logEntries.unshift({
    accepted: false,
    word,
    points: 0,
    detail: logDetail,
  });
  if (state.logEntries.length > MAX_LOG_ENTRIES) {
    state.logEntries.length = MAX_LOG_ENTRIES;
  }
}

/**
 * Build deterministic ?shot=play&seed=N state with seeded tray, falling tiles,
 * active combo x3, ~47s left, accepted/rejected log feedback, and staged word.
 */
function buildPlayShotState(seed) {
  const rng = createRng(seed);
  const state = createBaseState('play');
  state.elapsedSec = 43;
  state.timeLeftSec = 47;
  state.level = getLevel(state.elapsedSec);

  // Replay real chain actions so score, combo x3, and log feedback are 100% genuine.
  applyAcceptedWord(state, 'GOLD', false);
  applyRejectedWord(
    state,
    'BARK',
    'Chain broken! Must start with "D". Combo reset to x1.',
    'Needed "D" first · combo x1',
  );
  applyAcceptedWord(state, 'DAWN', false);
  applyAcceptedWord(state, 'NEST', false);
  const lastScored = applyAcceptedWord(state, 'TRAIL', false);

  // Clear flash so the builder looks clean while showing the green accepted feedback bar.
  state.flashKind = null;
  state.flashTimerSec = 0;

  // Seeded physical tray: 10 tiles including a staged valid chain word "LIGHT" (starts with L)
  // plus unused common, uncommon, and rare tiles.
  const baseLetters = ['L', 'I', 'G', 'H', 'T', 'A', 'K', 'E', 'M', 'Q'];
  let nextId = 1;
  state.tray = baseLetters.map((ch) => createTileObject(nextId++, ch));
  // Stage "LIGHT" as the current word being typed
  state.stagedTileIds = [1, 2, 3, 4, 5];
  updatePreviewScore(state);

  // Seeded falling tiles mid-air across distinct lanes
  const fallingLetters = ['R', 'P', 'O', 'Z'];
  const fallingHeights = [0.16, 0.39, 0.61, 0.78];
  state.falling = fallingLetters.map((ch, idx) => {
    const tile = createFallingTile(nextId++, ch, rng, []);
    tile.x = [16, 39, 64, 83][idx] + (rng() - 0.5) * 4;
    tile.y = fallingHeights[idx];
    return tile;
  });

  // Floating score popup rising above the tray from the just-accepted word
  state.popups = [
    {
      id: 900,
      text: `+${lastScored.points} PTS · x${state.chain.combo}`,
      progress: 0.38,
    },
  ];

  return state;
}

/**
 * Build deterministic ?shot=end&seed=N state with realistic round stats.
 */
function buildEndShotState(seed) {
  // Consume seed deterministically for reproducibility
  const rng = createRng(seed);
  rng();

  const state = createBaseState('end');
  state.elapsedSec = ROUND_DURATION_SEC;
  state.timeLeftSec = 0;
  state.level = getLevel(ROUND_DURATION_SEC);
  state.endReason = 'timeout';

  // Run genuine chain sequences through chain.js and scoring.js
  const firstRun = ['STAR', 'RAMP', 'PINE', 'ECHO'];
  for (const word of firstRun) {
    applyAcceptedWord(state, word, false);
  }
  applyRejectedWord(
    state,
    'WIND',
    'Chain broken! Must start with "O". Combo reset to x1.',
    'Needed "O" first · combo x1',
  );
  // 6-word second chain matches renderEndScreen's 6-word trail slice so Longest Chain,
  // displayed trail, Best Word position (RIVER at #5 = x5), and Final Score all align.
  const secondRun = ['ORBIT', 'TRAIL', 'LIGHT', 'TIGER', 'RIVER', 'ROCK'];
  for (const word of secondRun) {
    applyAcceptedWord(state, word, false);
  }

  return state;
}

function parseShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedRaw = Number(params.get('seed'));
  const seed = Number.isFinite(seedRaw) && seedRaw > 0 ? Math.floor(seedRaw) : 1;
  if (shot === 'start' || shot === 'play' || shot === 'end') {
    return { shot, seed };
  }
  return { shot: null, seed };
}

export function createGameApp() {
  const dom = getDomElements(document);
  let state = createBaseState('start');
  let rng = createRng(1);
  let nextTileId = 1;
  let spawnAccMs = 0;
  let rafId = null;
  let lastFrameMs = 0;

  function render() {
    renderGame(dom, state);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function endRound(reason) {
    stopLoop();
    state.mode = 'end';
    state.endReason = reason;
    state.stagedTileIds = [];
    state.previewScore = null;
    render();
  }

  function spawnOneFallingLetter(initialY = -0.06) {
    const letter = pickNextLetter(
      rng,
      state.tray,
      state.falling,
      state.chain.requiredLetter,
    );
    const tile = createFallingTile(nextTileId++, letter, rng, state.falling);
    tile.y = initialY;
    state.falling.push(tile);
  }

  function startRound(customSeed) {
    stopLoop();
    const seed = customSeed ?? (Date.now() & 0x7fffffff);
    rng = createRng(seed);
    nextTileId = 1;
    spawnAccMs = 0;

    state = createBaseState('play');

    // Start with 6 balanced tiles in the tray and 2 already falling
    for (let i = 0; i < 6; i++) {
      const letter = pickNextLetter(rng, state.tray, state.falling, null);
      state.tray.push(createTileObject(nextTileId++, letter));
    }
    spawnOneFallingLetter(0.22);
    spawnOneFallingLetter(0.56);

    lastFrameMs = performance.now();
    render();
    rafId = requestAnimationFrame(tick);
  }

  function tick(nowMs) {
    if (state.mode !== 'play') return;

    const dtMs = Math.min(100, Math.max(0, nowMs - lastFrameMs));
    const dtSec = dtMs / 1000;
    lastFrameMs = nowMs;

    state.elapsedSec += dtSec;
    state.timeLeftSec = Math.max(0, state.roundDurationSec - state.elapsedSec);
    state.level = getLevel(state.elapsedSec);

    if (state.timeLeftSec <= 0) {
      endRound('timeout');
      return;
    }

    // Spawn new falling letters on the level's cadence
    spawnAccMs += dtMs;
    const intervalMs = getSpawnIntervalMs(state.elapsedSec);
    if (spawnAccMs >= intervalMs) {
      spawnAccMs -= intervalMs;
      spawnOneFallingLetter();
    }

    // Advance falling tiles and move landed tiles into the tray
    const stepped = stepFallingTiles(state.falling, dtSec, state.level);
    state.falling = stepped.active;

    for (const landed of stepped.landed) {
      state.tray.push(landed);
      if (state.tray.length > TRAY_CAPACITY) {
        endRound('overflow');
        return;
      }
    }

    // Update floating score popups
    if (state.popups.length > 0) {
      state.popups = state.popups
        .map((popup) => ({ ...popup, progress: popup.progress + dtSec / 1.15 }))
        .filter((popup) => popup.progress < 1);
    }

    // Update flash timer
    if (state.flashTimerSec > 0) {
      state.flashTimerSec = Math.max(0, state.flashTimerSec - dtSec);
      if (state.flashTimerSec === 0) {
        state.flashKind = null;
      }
    }

    render();
    rafId = requestAnimationFrame(tick);
  }

  function handleTypeLetter(letter) {
    const used = new Set(state.stagedTileIds);
    const match = state.tray.find((tile) => !used.has(tile.id) && tile.letter === letter);
    if (!match) {
      state.flashKind = 'bad';
      state.flashTimerSec = 0.28;
      state.feedback = {
        kind: 'bad',
        message: `No available "${letter}" tile in the tray.`,
      };
      render();
      return;
    }

    state.stagedTileIds.push(match.id);
    updatePreviewScore(state);
    render();
  }

  function handleClickTrayTile(tileId) {
    if (state.stagedTileIds.includes(tileId)) return;
    const exists = state.tray.some((tile) => tile.id === tileId);
    if (!exists) return;

    state.stagedTileIds.push(tileId);
    updatePreviewScore(state);
    render();
  }

  function handleRemoveStaged(index) {
    if (index < 0 || index >= state.stagedTileIds.length) return;
    state.stagedTileIds.splice(index, 1);
    updatePreviewScore(state);
    render();
  }

  function handleBackspace() {
    if (state.stagedTileIds.length === 0) return;
    state.stagedTileIds.pop();
    updatePreviewScore(state);
    render();
  }

  function handleClear() {
    if (state.stagedTileIds.length === 0) return;
    state.stagedTileIds = [];
    state.previewScore = null;
    render();
  }

  function handleSubmit() {
    const word = getStagedWord(state);
    if (word.length === 0) return;

    if (word.length < 3) {
      applyRejectedWord(
        state,
        word,
        `"${word}" is too short (minimum 3 letters). Combo reset to x1.`,
        'Too short (<3) · combo x1',
      );
      state.stagedTileIds = [];
      state.previewScore = null;
      render();
      return;
    }

    if (!isChainValid(state.chain.prevWord, word)) {
      const req = state.chain.requiredLetter;
      applyRejectedWord(
        state,
        word,
        `Chain broken! "${word}" must start with "${req}". Combo reset to x1.`,
        `Needed "${req}" first · combo x1`,
      );
      state.stagedTileIds = [];
      state.previewScore = null;
      render();
      return;
    }

    if (!isValidWord(word)) {
      applyRejectedWord(
        state,
        word,
        `"${word}" is not in the word list. Combo reset to x1.`,
        'Not in word list · combo x1',
      );
      state.stagedTileIds = [];
      state.previewScore = null;
      render();
      return;
    }

    // Consume staged tiles from tray and score the accepted chain word
    const usedIds = new Set(state.stagedTileIds);
    state.tray = state.tray.filter((tile) => !usedIds.has(tile.id));
    state.stagedTileIds = [];
    state.previewScore = null;

    applyAcceptedWord(state, word, true);

    // Keep flow lively if the player cleared most of the tray
    if (state.tray.length < 4 && state.falling.length < 2) {
      spawnOneFallingLetter(0.08);
    }

    render();
  }

  bindInput({
    getMode: () => state.mode,
    onStart: () => startRound(),
    onRestart: () => startRound(),
    onTypeLetter: handleTypeLetter,
    onClickTrayTile: handleClickTrayTile,
    onRemoveStaged: handleRemoveStaged,
    onBackspace: handleBackspace,
    onClear: handleClear,
    onSubmit: handleSubmit,
  });

  // Initialize deterministic ?shot= screen or normal title screen
  const { shot, seed } = parseShotParams();
  if (shot === 'play') {
    state = buildPlayShotState(seed);
  } else if (shot === 'end') {
    state = buildEndShotState(seed);
  } else {
    state = createBaseState('start');
  }
  render();
}

createGameApp();
