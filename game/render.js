// DOM renderer for Anagram Avalanche: screens, HUD, falling letters,
// physical tray tiles, word builder, floating popups, and word feedback log.

import { MAX_COMBO } from './chain.js';
import { TRAY_CAPACITY } from './letters.js';
import { formatScore } from './scoring.js';

function rarityTierFromPoints(rarity) {
  if (rarity >= 3) return 'rare';
  if (rarity === 2) return 'uncommon';
  return 'common';
}

function formatTimer(seconds) {
  const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getDomElements(doc = document) {
  return {
    screenStart: doc.getElementById('screen-start'),
    screenPlay: doc.getElementById('screen-play'),
    screenEnd: doc.getElementById('screen-end'),

    hudScore: doc.getElementById('hud-score'),
    hudComboValue: doc.getElementById('hud-combo-value'),
    hudStreak: doc.getElementById('hud-streak'),
    hudComboPips: doc.getElementById('hud-combo-pips'),
    hudTimer: doc.getElementById('hud-timer'),
    hudLevel: doc.getElementById('hud-level'),
    hudTimerFill: doc.getElementById('hud-timer-fill'),
    hudTrayBox: doc.getElementById('hud-tray-box'),
    hudTrayCount: doc.getElementById('hud-tray-count'),

    fallingLayer: doc.getElementById('falling-layer'),
    popupLayer: doc.getElementById('popup-layer'),
    builderPanel: doc.getElementById('builder-panel'),
    chainPrompt: doc.getElementById('chain-prompt'),
    wordPreview: doc.getElementById('word-preview'),
    wordSlots: doc.getElementById('word-slots'),
    feedbackBar: doc.getElementById('feedback-bar'),
    trayHeaderHint: doc.getElementById('tray-header-hint'),
    traySlots: doc.getElementById('tray-slots'),
    logCount: doc.getElementById('log-count'),
    wordLog: doc.getElementById('word-log'),

    endReason: doc.getElementById('end-reason'),
    endScore: doc.getElementById('end-score'),
    endBestWord: doc.getElementById('end-best-word'),
    endBestPoints: doc.getElementById('end-best-points'),
    endLongestChain: doc.getElementById('end-longest-chain'),
    endWordsFound: doc.getElementById('end-words-found'),
    endChainTrail: doc.getElementById('end-chain-trail'),
  };
}

export function renderScreenVisibility(dom, mode) {
  dom.screenStart.classList.toggle('hidden', mode !== 'start');
  dom.screenPlay.classList.toggle('hidden', mode !== 'play');
  dom.screenEnd.classList.toggle('hidden', mode !== 'end');
}

export function renderHud(dom, state) {
  dom.hudScore.textContent = formatScore(state.score);

  const combo = state.chain.combo;
  dom.hudComboValue.textContent = `x${combo}`;
  dom.hudComboValue.classList.toggle('is-hot', combo >= 4);

  if (state.chain.streak > 0) {
    dom.hudStreak.textContent = `${state.chain.streak} in a row`;
  } else {
    dom.hudStreak.textContent = 'Start a chain';
  }

  dom.hudComboPips.replaceChildren();
  for (let i = 1; i <= MAX_COMBO; i++) {
    const pip = document.createElement('span');
    pip.className = i <= combo ? 'combo-pip is-lit' : 'combo-pip';
    dom.hudComboPips.appendChild(pip);
  }

  dom.hudTimer.textContent = formatTimer(state.timeLeftSec);
  dom.hudTimer.classList.toggle('is-urgent', state.timeLeftSec <= 15);
  dom.hudLevel.textContent = `Level ${state.level}`;

  const pct = Math.max(0, Math.min(100, (state.timeLeftSec / state.roundDurationSec) * 100));
  dom.hudTimerFill.style.width = `${pct.toFixed(1)}%`;
  dom.hudTimerFill.classList.toggle('is-warn', state.timeLeftSec <= 30 && state.timeLeftSec > 15);
  dom.hudTimerFill.classList.toggle('is-urgent', state.timeLeftSec <= 15);

  const trayLen = state.tray.length;
  dom.hudTrayCount.textContent = `${trayLen} / ${TRAY_CAPACITY}`;
  dom.hudTrayBox.classList.toggle('is-danger', trayLen >= TRAY_CAPACITY - 3);
}

export function renderFallingLetters(dom, fallingTiles) {
  dom.fallingLayer.replaceChildren();

  for (const tile of fallingTiles) {
    const el = document.createElement('div');
    const tier = rarityTierFromPoints(tile.rarity);
    el.className = `tile falling-tile tier-${tier}`;
    el.style.left = `${tile.x.toFixed(1)}%`;
    el.style.top = `${(tile.y * 88 + 6).toFixed(1)}%`;
    el.style.transform = `translate(-50%, -50%) rotate(${tile.tiltDeg}deg)`;

    el.append(document.createTextNode(tile.letter));
    const rarityBadge = document.createElement('span');
    rarityBadge.className = 'tile-rarity';
    rarityBadge.textContent = String(tile.rarity);
    el.appendChild(rarityBadge);

    dom.fallingLayer.appendChild(el);
  }
}

export function renderScorePopups(dom, popups) {
  dom.popupLayer.replaceChildren();

  for (const popup of popups) {
    const el = document.createElement('div');
    el.className = 'score-popup tabular';
    const progress = Math.max(0, Math.min(1, popup.progress));
    const bottomPct = 10 + progress * 34;
    const opacity = progress < 0.72 ? 1 : Math.max(0, 1 - (progress - 0.72) / 0.28);
    el.style.bottom = `${bottomPct.toFixed(1)}%`;
    el.style.opacity = opacity.toFixed(2);
    el.textContent = popup.text;
    dom.popupLayer.appendChild(el);
  }
}

export function renderWordBuilder(dom, state) {
  // Chain banner
  dom.chainPrompt.replaceChildren();
  const prevWord = state.chain.prevWord;
  const reqLetter = state.chain.requiredLetter;

  if (prevWord && reqLetter) {
    const label = document.createElement('span');
    label.textContent = 'Chain from';

    const prevSpan = document.createElement('span');
    prevSpan.className = 'chain-prev-word';
    const head = prevWord.slice(0, -1);
    const tail = prevWord.slice(-1);
    prevSpan.append(document.createTextNode(head));
    const tailSpan = document.createElement('span');
    tailSpan.className = 'chain-prev-last';
    tailSpan.textContent = tail;
    prevSpan.appendChild(tailSpan);

    const arrow = document.createElement('span');
    arrow.textContent = 'Next word starts with';

    const target = document.createElement('span');
    target.className = 'chain-target-letter';
    target.textContent = reqLetter;

    dom.chainPrompt.append(label, prevSpan, arrow, target);
  } else {
    const firstHint = document.createElement('span');
    firstHint.textContent = 'First word: start with any letter (3+ letters)';
    dom.chainPrompt.appendChild(firstHint);
  }

  // Live points preview
  const typedWord = state.stagedTileIds
    .map((id) => state.tray.find((t) => t.id === id)?.letter ?? '')
    .join('');

  dom.wordPreview.className = 'word-preview tabular';
  if (typedWord.length === 0) {
    dom.wordPreview.textContent = 'Type A-Z or click tray tiles';
  } else if (reqLetter && typedWord[0] !== reqLetter) {
    dom.wordPreview.textContent = `Chain requires "${reqLetter}" first`;
    dom.wordPreview.classList.add('is-invalid-chain');
  } else if (state.previewScore) {
    const p = state.previewScore;
    dom.wordPreview.textContent = `${p.length} len x ${p.rarity} rarity x x${p.combo} = +${p.points} pts`;
    dom.wordPreview.classList.add('is-valid');
  } else {
    dom.wordPreview.textContent = `${typedWord.length} letters`;
  }

  // Staged tiles
  dom.wordSlots.replaceChildren();
  if (state.stagedTileIds.length === 0) {
    const placeholder = document.createElement('span');
    placeholder.className = 'word-placeholder';
    placeholder.textContent = reqLetter
      ? `Start typing a word with "${reqLetter}"...`
      : 'Type a word from the tray below...';
    dom.wordSlots.appendChild(placeholder);
  } else {
    state.stagedTileIds.forEach((tileId, index) => {
      const tile = state.tray.find((t) => t.id === tileId);
      if (!tile) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      const tier = rarityTierFromPoints(tile.rarity);
      const isLinkStart = index === 0 && reqLetter && tile.letter === reqLetter;
      btn.className = `tile staged-tile tier-${tier}${isLinkStart ? ' is-chain-start' : ''}`;
      btn.dataset.stagedIndex = String(index);
      btn.title = 'Click to remove letter';
      btn.append(document.createTextNode(tile.letter));

      const rarityBadge = document.createElement('span');
      rarityBadge.className = 'tile-rarity';
      rarityBadge.textContent = String(tile.rarity);
      btn.appendChild(rarityBadge);

      dom.wordSlots.appendChild(btn);
    });
  }

  // Flash state on builder panel
  dom.builderPanel.classList.toggle('flash-good', state.flashKind === 'good');
  dom.builderPanel.classList.toggle('flash-bad', state.flashKind === 'bad');

  // Feedback message strip
  dom.feedbackBar.className = 'feedback-bar';
  if (state.feedback.kind === 'good') {
    dom.feedbackBar.classList.add('is-good');
  } else if (state.feedback.kind === 'bad') {
    dom.feedbackBar.classList.add('is-bad');
  }
  dom.feedbackBar.textContent = state.feedback.message;
}

export function renderTray(dom, state) {
  const usedSet = new Set(state.stagedTileIds);
  const reqLetter = state.chain.requiredLetter;
  const needsStart = state.stagedTileIds.length === 0 && Boolean(reqLetter);

  const remainingSlots = Math.max(0, TRAY_CAPACITY - state.tray.length);
  dom.trayHeaderHint.textContent = remainingSlots <= 3
    ? `Danger: ${remainingSlots} slots left before overflow!`
    : `Letter Tray (${state.tray.length}/${TRAY_CAPACITY} filled)`;

  dom.traySlots.replaceChildren();
  for (let i = 0; i < TRAY_CAPACITY; i++) {
    const slot = document.createElement('div');
    const isDangerSlot = i >= TRAY_CAPACITY - 3;
    slot.className = isDangerSlot ? 'tray-slot is-danger-slot' : 'tray-slot';

    const tile = state.tray[i];
    if (tile) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const tier = rarityTierFromPoints(tile.rarity);
      const isUsed = usedSet.has(tile.id);
      const isChainMatch = !isUsed && needsStart && tile.letter === reqLetter;

      let classes = `tile tray-tile tier-${tier}`;
      if (isUsed) classes += ' is-used';
      if (isChainMatch) classes += ' is-chain-match';
      btn.className = classes;
      btn.disabled = isUsed;
      btn.dataset.tileId = String(tile.id);
      btn.setAttribute('aria-label', `Letter ${tile.letter}, rarity ${tile.rarity}`);

      btn.append(document.createTextNode(tile.letter));
      const rarityBadge = document.createElement('span');
      rarityBadge.className = 'tile-rarity';
      rarityBadge.textContent = String(tile.rarity);
      btn.appendChild(rarityBadge);

      slot.appendChild(btn);
    }

    dom.traySlots.appendChild(slot);
  }
}

export function renderWordLog(dom, state) {
  dom.logCount.textContent = `${state.wordsFound} found`;
  dom.wordLog.replaceChildren();

  if (state.logEntries.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'log-empty';
    empty.textContent = 'Accepted chain words and feedback appear here.';
    dom.wordLog.appendChild(empty);
    return;
  }

  for (const entry of state.logEntries) {
    const li = document.createElement('li');
    li.className = entry.accepted ? 'log-item is-accept' : 'log-item is-reject';

    const top = document.createElement('div');
    top.className = 'log-item-top';

    const wordSpan = document.createElement('span');
    wordSpan.className = 'log-word';
    if (entry.accepted && entry.word.length >= 2) {
      const first = document.createElement('span');
      first.className = 'link-char';
      first.textContent = entry.word[0];
      const middle = document.createTextNode(entry.word.slice(1, -1));
      const last = document.createElement('span');
      last.className = 'link-char';
      last.textContent = entry.word[entry.word.length - 1];
      wordSpan.append(first, middle, last);
    } else {
      wordSpan.textContent = entry.word || '(empty)';
    }

    const ptsSpan = document.createElement('span');
    ptsSpan.className = entry.accepted ? 'log-points tabular' : 'log-points is-reject';
    ptsSpan.textContent = entry.accepted ? `+${entry.points}` : 'Miss';

    top.append(wordSpan, ptsSpan);

    const detail = document.createElement('div');
    detail.className = 'log-detail';
    detail.textContent = entry.detail;

    li.append(top, detail);
    dom.wordLog.appendChild(li);
  }
}

export function renderEndScreen(dom, state) {
  const isOverflow = state.endReason === 'overflow';
  dom.endReason.textContent = isOverflow ? 'Avalanche Overflow!' : "Time's Up!";
  dom.endReason.classList.toggle('is-overflow', isOverflow);

  dom.endScore.textContent = formatScore(state.score);

  if (state.bestWord) {
    dom.endBestWord.textContent = state.bestWord.word;
    dom.endBestPoints.textContent = `+${formatScore(state.bestWord.points)} pts (x${state.bestWord.combo})`;
  } else {
    dom.endBestWord.textContent = 'None';
    dom.endBestPoints.textContent = '0 pts';
  }

  dom.endLongestChain.textContent = `${state.chain.longestChain} words`;
  dom.endWordsFound.textContent = String(state.wordsFound);

  dom.endChainTrail.replaceChildren();
  const trailWords = state.chain.chainWords.slice(-6);
  if (trailWords.length === 0) {
    dom.endChainTrail.textContent = 'No words chained this round. Give it another run!';
  } else {
    trailWords.forEach((word, idx) => {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.className = 'trail-sep';
        sep.textContent = '->';
        dom.endChainTrail.appendChild(sep);
      }
      const chip = document.createElement('span');
      chip.className = 'trail-word';
      chip.textContent = word;
      dom.endChainTrail.appendChild(chip);
    });
  }
}

export function renderGame(dom, state) {
  renderScreenVisibility(dom, state.mode);
  if (state.mode === 'play') {
    renderHud(dom, state);
    renderFallingLetters(dom, state.falling);
    renderScorePopups(dom, state.popups);
    renderWordBuilder(dom, state);
    renderTray(dom, state);
    renderWordLog(dom, state);
  } else if (state.mode === 'end') {
    renderEndScreen(dom, state);
  }
}
