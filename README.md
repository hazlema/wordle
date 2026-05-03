A browser-based Wordle variant with three difficulty levels, streak tracking, and an on-screen keyboard. No frameworks — plain HTML, CSS, and JavaScript.

![Wordle Prism screenshot](assets/screenshot.png)

[Play now](https://frosty-wordle.netlify.app/)

## Features

- **Three difficulty levels**, each with a distinct word pool:
  - **Easy** — all five answer letters are unique
  - **Medium** — repeated letters may appear
  - **Hard** — at least one letter is guaranteed to repeat
- **6 attempts** to guess the 5-letter target word
- **Dictionary validation** — only real words are accepted
- **Color-coded feedback** on tiles and the on-screen keyboard:
  - Green = correct letter, correct position
  - Yellow = correct letter, wrong position
  - Grey = letter not in the word
- **Streak counter** persisted across sessions via `localStorage`
- **Confetti animation** on a win
- Fully keyboard and mouse playable

## Getting Started

The game is plain HTML/JS with no build step required. Just serve
the project root over HTTP.

## How to Play

1. Click **New** (or the game opens automatically) and pick a difficulty.
2. Type a 5-letter word using your keyboard or the on-screen keys and press **Enter**.
3. Tile colors reveal how close your guess was.
4. Solve the word in 6 tries or fewer to keep your streak alive.

## Word Data

Words are loaded from `data/words.json` at runtime. If the fetch fails (e.g. opening `index.html` directly as a file), the game falls back to a small built-in word list so it remains playable offline.
