# Help Modal — Design

**Date:** 2026-05-03
**Status:** Approved (awaiting implementation plan)

## Goal

Add an in-game help dialog that explains the rules, the tile-color legend, and a few strategy tips. The control lives next to the existing sound toggle in the meta bar. The dialog auto-shows once for first-time visitors and is otherwise click-to-open.

## Non-goals

- No tutorial overlay or step-by-step walk-through.
- No difficulty-level recap (the New Game modal already covers it).
- No settings beyond the existing sound toggle.

## User-visible behavior

### Trigger

- A new `Help` pill button is added to `.meta-bar`, placed between `New Game` and `Sound On`. The order becomes: `New Game · Help · Sound On`.
- The button uses the same pill styling as `.new-btn` and `.sound-toggle` (transparent background, accent text, accent hover state).

### Auto-show on first visit

- On first load, if `localStorage["wordle-prism-help-seen"]` is missing, the help modal opens automatically **before** the level modal.
- When the user dismisses the help modal, the flag is set to `"1"` and the level modal opens (same flow as today).
- On subsequent loads the help modal stays closed and the level modal opens directly, as today.

### Dismissal

The help modal can be dismissed in any of the following ways:

1. Click the `×` close button in the top-right of the modal card.
2. Click anywhere on the backdrop.
3. Press `Esc`.
4. Click the `Got it` button at the bottom of the card.

Any dismissal sets `wordle-prism-help-seen` to `"1"` (idempotent).

### Game input while open

- While the help modal is open, the global `keydown` handler treats it the same way it currently treats the level modal: game keys (`A-Z`, `Enter`, `Backspace`) are intercepted and ignored, except `Esc`, which closes the modal.
- The current `isLevelModalOpen()` check is generalized to `isAnyModalOpen()` so the same suppression covers both modals.

## Modal content

### Eyebrow / title / sub

- Eyebrow: **HELP**
- Title: **How to play**
- Subtitle: *A few rules and tips to help you crack the word.*

### Section 1 — How to play

Three short bullet points:

- You have **6 tries** to guess the **5-letter** word.
- Type your guess, then press **Enter** to submit.
- Only real dictionary words are accepted.

### Section 2 — Color legend

Three rows, each pairing a small replica tile with a description:

| Tile (28px, `.tile.correct/.present/.absent` classes) | Meaning |
| --- | --- |
| `G` (green) | Right letter, right spot. |
| `Y` (yellow) | Right letter, wrong spot. |
| `X` (grey) | Letter not in the word. |

The mini-tiles reuse the existing tile color classes so the legend stays visually true to the live board.

### Section 3 — Tips

Four bullets:

- In your first 2–3 guesses, use **as many different letters as you can** — it narrows the answer fastest.
- Vowels and common letters (**E, A, R, O, S, T**) appear in most words; lean on them early.
- Don't reuse letters that turned grey — they're not in the answer.
- In **Hard** mode, at least one letter always repeats; in **Easy** mode, all five letters are unique.

### Footer button

- A single `Got it` button, styled like the existing pill buttons. Closes the modal and sets the seen flag.

## Architecture

### CSS — extract a shared modal base

The level modal currently owns all modal styling. We extract the generic parts so both modals share them:

- **`.modal`** (new, generic) — `position: fixed`, `inset: 0`, `z-index: 100`, flex centering, `padding: 24px`, `.hidden { display: none }`. Replaces the role of `.level-modal` for layout.
- **`.modal-backdrop`** (existing) — unchanged, used by both.
- **`.modal-card`, `.modal-eyebrow`, `.modal-card h2`, `.modal-sub`** (existing) — unchanged, used by both.
- **`.level-modal`** — keeps only level-specific styles. Currently it has none beyond the layout, so the class effectively becomes a hook for the JS, with `.modal` providing the layout.
- **`.help-modal`** — uses `.modal` for layout. Adds:
  - `.help-section` — vertical rhythm + section heading style.
  - `.help-section h3` — small uppercase section label, matches `.meta-label` typography.
  - `.help-list` — bullet list with comfortable line-height.
  - `.legend-row` — flex row, tile + description.
  - `.legend-tile` — 28×28 mini-tile, reuses `.tile.correct/.present/.absent` background tokens.
  - `.help-close-btn` — absolute-positioned `×` button in the top-right of `.modal-card`.
  - `.help-confirm-btn` — bottom `Got it` pill button.

The level modal markup is updated from `class="level-modal"` to `class="modal level-modal"`. The help modal mirrors that: `class="modal help-modal hidden"`.

### HTML structure (new modal)

```html
<section class="modal help-modal hidden"
         id="help-modal"
         role="dialog"
         aria-modal="true"
         aria-labelledby="help-modal-title">
  <div class="modal-backdrop" data-close-help></div>
  <div class="modal-card">
    <button class="help-close-btn"
            type="button"
            id="help-close-button"
            aria-label="Close help">×</button>
    <p class="modal-eyebrow">Help</p>
    <h2 id="help-modal-title">How to play</h2>
    <p class="modal-sub">A few rules and tips to help you crack the word.</p>

    <section class="help-section">
      <h3>How to play</h3>
      <ul class="help-list">
        <li>You have <strong>6 tries</strong> to guess the <strong>5-letter</strong> word.</li>
        <li>Type your guess, then press <strong>Enter</strong> to submit.</li>
        <li>Only real dictionary words are accepted.</li>
      </ul>
    </section>

    <section class="help-section">
      <h3>Color legend</h3>
      <div class="legend-row">
        <span class="legend-tile correct">G</span>
        <span>Right letter, right spot.</span>
      </div>
      <div class="legend-row">
        <span class="legend-tile present">Y</span>
        <span>Right letter, wrong spot.</span>
      </div>
      <div class="legend-row">
        <span class="legend-tile absent">X</span>
        <span>Letter not in the word.</span>
      </div>
    </section>

    <section class="help-section">
      <h3>Tips</h3>
      <ul class="help-list">
        <li>In your first 2–3 guesses, use <strong>as many different letters as you can</strong> — it narrows the answer fastest.</li>
        <li>Vowels and common letters (<strong>E, A, R, O, S, T</strong>) appear in most words; lean on them early.</li>
        <li>Don't reuse letters that turned grey — they're not in the answer.</li>
        <li>In <strong>Hard</strong> mode, at least one letter always repeats; in <strong>Easy</strong> mode, all five letters are unique.</li>
      </ul>
    </section>

    <button class="help-confirm-btn" type="button" id="help-confirm-button">Got it</button>
  </div>
</section>
```

### JavaScript changes — `src/main.js`

Add at module scope:

- `HELP_SEEN_STORAGE_KEY = "wordle-prism-help-seen"`
- `helpModal = getElement("help-modal")`
- `helpButton = getElement("help-button")`
- `helpCloseButton = getElement("help-close-button")`
- `helpConfirmButton = getElement("help-confirm-button")`

New functions:

- `openHelpModal()` — removes `hidden`, locks input, focuses the close button.
- `closeHelpModal()` — adds `hidden`, sets `wordle-prism-help-seen = "1"`, restores focus to the help button (or to the level modal if it's open).
- `isHelpModalOpen()` — returns `!helpModal.classList.contains("hidden")`.
- `isAnyModalOpen()` — returns `isLevelModalOpen() || isHelpModalOpen()`. Replaces calls to `isLevelModalOpen()` inside the global keydown handler.

Wire-up changes inside `bindEvents`:

- `helpButton.addEventListener("click", openHelpModal)`
- `helpCloseButton.addEventListener("click", closeHelpModal)`
- `helpConfirmButton.addEventListener("click", closeHelpModal)`
- `helpModal.querySelector(".modal-backdrop").addEventListener("click", closeHelpModal)`
- The global `keydown` handler gains an early return: if the help modal is open and the key is `Escape`, call `closeHelpModal()` and return.
- The existing `closest(".new-btn, .sound-toggle")` exclusion is extended to `.new-btn, .sound-toggle, .help-btn, .help-close-btn, .help-confirm-btn`.

Initialization changes inside `initialize()`:

- After existing setup, before `openLevelModal()`:
  - If `localStorage.getItem(HELP_SEEN_STORAGE_KEY)` is `null`, call `openHelpModal()` and skip the immediate `openLevelModal()` call. The level modal opens after the help modal is dismissed.
  - Otherwise, behavior is unchanged.

Sequencing detail: `closeHelpModal()` checks whether the level modal needs to open (by checking a small flag set during init: `pendingLevelModalAfterHelp`). If yes, it calls `openLevelModal()` as part of the dismissal flow. This keeps the first-visit experience as `Help → Level → game`.

## Data flow / state

| State | Where | When set | When read |
| --- | --- | --- | --- |
| `wordle-prism-help-seen` | `localStorage` | On any help-modal dismissal | On `initialize()` to decide auto-open |
| `pendingLevelModalAfterHelp` | module-scope `let` | Set `true` in `initialize()` only when auto-opening help | Read in `closeHelpModal()` to decide whether to chain to level modal |

No persistent state beyond the seen flag.

## Error handling

- `localStorage` access failures (private mode, quota errors, etc.) are non-fatal: a try/catch around the help-modal `getItem`/`setItem` calls treats any failure as "never seen, do not crash." In that scenario the user simply sees the help modal each session — annoying but harmless.
- Note: the existing streak counter trusts `localStorage` without a try/catch. We diverge from that pattern here on purpose, because a thrown `localStorage` error during `initialize()` would otherwise prevent the level modal from opening and leave the user with a non-functional game.

## Accessibility

- `role="dialog"`, `aria-modal="true"`, labelled by `#help-modal-title`.
- Help button: `aria-label="Open how to play"`. Close button: `aria-label="Close help"`.
- On open: focus moves to the close button.
- On close: focus returns to the help button (or, when chaining from auto-open, to the active difficulty tab via the existing `openLevelModal()` flow).
- `Esc` always closes; the global keydown handler short-circuits while help is open.

## Testing strategy

This project has no test harness today and uses plain ES modules. Verification is manual, run against `index.html` served over HTTP:

1. **First-visit flow:** clear `localStorage`, reload → help modal appears → dismiss it → level modal appears.
2. **Repeat-visit flow:** with the seen flag set, reload → no help modal, level modal appears directly.
3. **Each dismissal path:** open help → close via `×`, backdrop, `Esc`, and `Got it` — verify each closes the modal and sets the storage flag.
4. **Keyboard suppression:** open help → press letter keys → no tile fills.
5. **Visual:** legend tiles render with the correct three colors and match the live board.
6. **Responsive:** modal renders correctly at 390px and 680px viewport.
7. **Sound toggle, New Game button, keyboard-shortcut focus exclusions** still work — no regression in the existing global keydown handler.

If a test harness is added later, these become integration tests.

## Out-of-scope follow-ups

- A "Don't show again" preference distinct from the seen flag (the flag effectively serves this).
- A keyboard-shortcut hint legend (e.g., `?` opens help) — not requested.
- Animated entry for the help modal beyond the existing `modal-rise` animation it inherits.
