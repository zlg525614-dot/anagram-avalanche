# Anagram Avalanche

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/zlg525614-dot/anagram-avalanche/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/zlg525614-dot/anagram-avalanche/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A fast-paced, 90-second browser word-chaining blitz built in vanilla HTML, CSS, and ES modules with zero dependencies and no network requests.

Built for the make.fun bounty **"Build a Word Game People Want to Play"**:
https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

## How to Play

Letters rain down an alpine chute into a 14-slot tray at the bottom of the screen. Every 20 seconds, you level up and the letter rain drops faster.

- **Build words** of 3 or more letters using **only** the tiles currently in your tray.
- **The Chain Rule (the twist):** Every word after your first must start with the **last letter** of your previous accepted word (for example: `STAR -> RAMP -> PINE -> ECHO`).
- **Combo Multiplier:** Each chained word climbs your combo multiplier from `x1` up to `x5`.
- **Scoring:** `word length x sum of letter rarities (1 to 4 pts) x combo multiplier`.
- **Penalties:** Submitting a word that breaks the chain, is shorter than 3 letters, or is not in the built-in dictionary flashes red with the reason and resets your combo to `x1`.
- **End of Round:** The round ends when the 90-second timer reaches `0:00` or when your tray overflows past 14 tiles.

## Controls

- **Type `A`-`Z`** or **click tray tiles** to add letters to your current word.
- **`Enter`** (or **Submit** button): submit the word.
- **`Backspace`** (or click a staged tile / **Undo**): remove a letter.
- **`Esc`** (or **Clear**): clear all staged letters back to the tray.
- **`R`** (on the end screen): play again immediately.

## Running Locally

Start the included zero-dependency static server (Node 22+):

```bash
node serve.ts
```

Then open [http://localhost:8080](http://localhost:8080) in desktop Chrome.

### Deterministic Preview States

For reproducible inspection and screenshots, pass `?shot=` and `?seed=1`:

- `http://localhost:8080/?shot=start&seed=1` (title and how-to-play screen)
- `http://localhost:8080/?shot=play&seed=1` (mid-game board with seeded tray, falling letters, combo `x3`, and feedback log)
- `http://localhost:8080/?shot=end&seed=1` (round summary with seeded stats)
