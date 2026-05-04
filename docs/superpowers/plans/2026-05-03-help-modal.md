# Help Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an in-game help dialog (rules, color legend, strategy tips) accessible via a pill button next to the sound toggle, auto-shown once for first-time visitors.

**Architecture:** Extract a generic `.modal` layout class out of the existing `.level-modal` so both modals share centering, backdrop, and `hidden` behavior. Add a new `.help-modal` (markup, CSS, JS handlers). First-visit auto-show is gated by a `localStorage` flag (`wordle-prism-help-seen`) wrapped in try/catch so that storage failures degrade gracefully. Keyboard input to the game is suppressed while either modal is open.

**Tech Stack:** Vanilla HTML / CSS / JavaScript (ES modules). No build step. No test harness — verification is manual via a local HTTP server (e.g. `python3 -m http.server 8000`) and the browser.

**Spec:** `docs/superpowers/specs/2026-05-03-help-modal-design.md`

---

## File Structure

| File | Change | Responsibility |
| --- | --- | --- |
| `index.html` | Modify | Add `Help` pill button to `.meta-bar`; add new `<section id="help-modal">` markup; add `modal` class to existing level modal element. |
| `styles.css` | Modify | Rename existing `.level-modal` layout block to `.modal`; add `.help-btn` to pill-button selector groups; add ~80 lines of `.help-modal`-specific styles. |
| `src/main.js` | Modify | Add help-modal element references, open/close functions, localStorage helpers; generalize `isLevelModalOpen()` use to `isAnyModalOpen()`; auto-open help once for new users. |

No new files. The project's three-file structure is preserved.

## Verification context

There is no automated test framework. After every code-changing step, the verifier loads the served `index.html` and walks through the relevant manual check. Use `python3 -m http.server 8000` (or any static server) from the repo root and visit `http://localhost:8000`.

Throughout this plan, **"clear the seen flag"** means running this in the browser devtools console:

```js
localStorage.removeItem("wordle-prism-help-seen");
```

---

## Task 1: Refactor — extract `.modal` layout class

**Goal:** Move generic modal layout from `.level-modal` to a new `.modal` class with no behavior change for the existing level modal.

**Files:**
- Modify: `styles.css` (the `LEVEL MODAL` section, currently around lines 408–448)
- Modify: `index.html:57` (the `<section class="level-modal" ...>` opening tag)

- [ ] **Step 1.1: Update `styles.css` modal layout block**

In `styles.css`, replace the existing `LEVEL MODAL` section's layout rules. Find:

```css
.level-modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.level-modal.hidden { display: none; }
```

Replace with:

```css
.modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.modal.hidden { display: none; }

.level-modal {
  /* level-modal currently has no level-specific layout rules.
     Class is kept as a JS hook and as a place for future overrides. */
}
```

All other rules in the section (`.modal-backdrop`, `.modal-card`, `.modal-eyebrow`, `.modal-card h2`, `.modal-sub`, `.difficulty-tabs`, `.difficulty-tab`, `.tab-name`, `.tab-desc`, `@keyframes modal-rise`) remain untouched.

- [ ] **Step 1.2: Update `index.html` to add `modal` class to level modal element**

In `index.html`, find the level modal opening tag (around line 57):

```html
<section
  class="level-modal"
  id="level-modal"
```

Change the class to:

```html
<section
  class="modal level-modal"
  id="level-modal"
```

- [ ] **Step 1.3: Manual verify — level modal still opens and is hidden when expected**

Start the server (`python3 -m http.server 8000` from the repo root). Visit `http://localhost:8000`.

Expected:
- The level modal appears on page load (just like before).
- Picking a difficulty closes the modal and starts the game.
- Clicking `New Game` reopens the modal.
- The modal looks visually identical to before (layout, blurred backdrop, card styling).

If anything is visually different from before, fix in this commit before proceeding.

- [ ] **Step 1.4: Commit**

```bash
git add styles.css index.html
git commit -m "Extract .modal base class from .level-modal"
```

---

## Task 2: Add Help pill button to the meta bar

**Goal:** Add the visible Help button. No behavior yet — it's just markup + styling.

**Files:**
- Modify: `index.html:34-37` (the `<div>` wrapping `New Game` and `Sound On`)
- Modify: `styles.css` (the `.new-btn, .sound-toggle` rule group around lines 174–207)

- [ ] **Step 2.1: Add `Help` button markup**

In `index.html`, find the button group inside `.meta-bar`:

```html
<div>
<button class="new-btn" id="new-game-button" type="button">New Game</button>
<button class="sound-toggle" id="sound-toggle" type="button" aria-pressed="true">Sound On</button>
</div>
```

Replace with:

```html
<div>
<button class="new-btn" id="new-game-button" type="button">New Game</button>
<button class="help-btn" id="help-button" type="button" aria-label="Open how to play">Help</button>
<button class="sound-toggle" id="sound-toggle" type="button" aria-pressed="true">Sound On</button>
</div>
```

- [ ] **Step 2.2: Add `.help-btn` to the existing pill-button selector groups in `styles.css`**

Find the existing rule:

```css
.new-btn,
.sound-toggle {
  background: transparent;
  border: 1px solid var(--border-mid);
  border-radius: 30px;
  padding: 5px 18px;
  color: var(--accent);
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  transition: border-color 180ms, background 180ms, color 180ms;
}
```

Add `.help-btn,` to the selector list:

```css
.new-btn,
.help-btn,
.sound-toggle {
  background: transparent;
  border: 1px solid var(--border-mid);
  border-radius: 30px;
  padding: 5px 18px;
  color: var(--accent);
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  transition: border-color 180ms, background 180ms, color 180ms;
}
```

Then find the hover/focus rule:

```css
.new-btn:hover,
.new-btn:focus-visible,
.sound-toggle:hover,
.sound-toggle:focus-visible {
  border-color: var(--accent);
  background: rgba(106, 168, 156, 0.07);
  color: var(--text);
  outline: none;
}
```

Add the `.help-btn` variants:

```css
.new-btn:hover,
.new-btn:focus-visible,
.help-btn:hover,
.help-btn:focus-visible,
.sound-toggle:hover,
.sound-toggle:focus-visible {
  border-color: var(--accent);
  background: rgba(106, 168, 156, 0.07);
  color: var(--text);
  outline: none;
}
```

- [ ] **Step 2.3: Manual verify — Help button renders with consistent styling**

Reload the browser. Expected:
- A `Help` pill button appears in the meta bar between `New Game` and `Sound On`.
- The button has the same border, padding, font, and uppercase styling as its neighbors.
- Hovering the button changes its border color to the accent green, just like its neighbors.
- Clicking it does nothing yet (intentional — wired up in Task 5).

- [ ] **Step 2.4: Commit**

```bash
git add index.html styles.css
git commit -m "Add Help pill button to meta bar"
```

---

## Task 3: Add help modal HTML

**Goal:** Add the help modal markup. It is `hidden` by default and not yet wired to JS.

**Files:**
- Modify: `index.html` (insert a new `<section>` after the existing level-modal `</section>`, before the `<script>` tag)

- [ ] **Step 3.1: Insert help-modal markup**

In `index.html`, find the closing `</section>` of the level modal (around line 83) followed by the script tag. Insert the new modal between them:

```html
    <section
      class="modal help-modal hidden"
      id="help-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div class="modal-backdrop"></div>
      <div class="modal-card">
        <button
          class="help-close-btn"
          type="button"
          id="help-close-button"
          aria-label="Close help"
        >×</button>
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

- [ ] **Step 3.2: Manual verify — markup loads without errors and remains hidden**

Reload the browser. Expected:
- Page renders normally; level modal still opens.
- No visible help modal anywhere.
- In devtools, run `document.getElementById('help-modal')` — it should return the new section element.
- In devtools, run `document.getElementById('help-modal').classList.remove('hidden')`. The modal should appear (with no styling beyond the inherited `.modal-card` look — that's expected; help-specific CSS comes in Task 4). Re-add `hidden` to clean up: `document.getElementById('help-modal').classList.add('hidden')`.

- [ ] **Step 3.3: Commit**

```bash
git add index.html
git commit -m "Add help modal markup"
```

---

## Task 4: Add help modal CSS

**Goal:** Style the help modal sections, legend tiles, close button, and confirm button.

**Files:**
- Modify: `styles.css` (append a new `HELP MODAL` section after the existing `LEVEL MODAL` block)

- [ ] **Step 4.1: Append help modal styles**

After the level-modal CSS block (after `.tab-desc` and the closing `}` around line 514) and before the `CONFETTI` section, insert the following:

```css
/* ============================================================
   HELP MODAL
   ============================================================ */

.help-modal .modal-card {
  max-width: 420px;
  text-align: left;
  padding: 36px 32px 28px;
  max-height: calc(100dvh - 48px);
  overflow-y: auto;
}

.help-modal .modal-eyebrow,
.help-modal .modal-card h2,
.help-modal .modal-sub {
  text-align: center;
}

.help-modal .modal-sub {
  margin-bottom: 8px;
}

.help-section {
  margin-top: 22px;
  border-top: 1px solid var(--border);
  padding-top: 16px;
}

.help-section h3 {
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 12px;
  font-weight: 500;
}

.help-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  color: var(--text);
  line-height: 1.55;
}

.help-list li {
  padding-left: 14px;
  position: relative;
}

.help-list li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.6em;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--accent);
}

.help-list strong {
  color: var(--text);
  font-weight: 600;
}

.legend-row {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: var(--text);
  padding: 5px 0;
}

.legend-tile {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display);
  font-size: 13px;
  font-weight: 600;
  border-radius: var(--tile-radius);
  text-transform: uppercase;
  flex-shrink: 0;
}

.legend-tile.correct { background: var(--correct); color: var(--correct-text); }
.legend-tile.present { background: var(--present); color: var(--present-text); }
.legend-tile.absent  { background: var(--absent);  color: var(--absent-text); }

.help-close-btn {
  position: absolute;
  top: 12px;
  right: 14px;
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  border-radius: 6px;
  transition: color 160ms, background 160ms;
}

.help-close-btn:hover,
.help-close-btn:focus-visible {
  color: var(--text);
  background: rgba(180, 200, 240, 0.06);
  outline: none;
}

.help-confirm-btn {
  margin-top: 28px;
  width: 100%;
  background: transparent;
  border: 1px solid var(--accent);
  border-radius: 30px;
  padding: 9px 18px;
  color: var(--accent);
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background 180ms, color 180ms;
}

.help-confirm-btn:hover,
.help-confirm-btn:focus-visible {
  background: rgba(106, 168, 156, 0.12);
  color: var(--text);
  outline: none;
}
```

- [ ] **Step 4.2: Manual verify — modal looks polished**

Reload the browser. In devtools, run:

```js
document.getElementById('help-modal').classList.remove('hidden');
```

Expected:
- Modal appears with the same blurred backdrop as the level modal.
- Three sections separated by faint top borders, with small uppercase headings.
- Three legend rows with green / yellow / grey tiles showing `G`, `Y`, `X`.
- A `×` close button in the top-right of the card.
- A `Got it` pill button at the bottom, styled like an accent-bordered version of the existing meta-bar buttons.
- Modal scrolls vertically if the content exceeds the viewport (try resizing window height to ~500px).

Re-hide: `document.getElementById('help-modal').classList.add('hidden')`.

- [ ] **Step 4.3: Commit**

```bash
git add styles.css
git commit -m "Style help modal sections, legend, and buttons"
```

---

## Task 5: Wire up help modal — open and all four close paths

**Goal:** Click `Help` → modal opens. All four dismissal paths (`×`, backdrop, `Esc`, `Got it`) work.

**Files:**
- Modify: `src/main.js` (add element refs, helpers, and event bindings; modify `bindEvents` and the keydown handler)

- [ ] **Step 5.1: Add module-scope element references and constants**

In `src/main.js`, find the existing element references block (around lines 21–32):

```js
const board = getElement("board");
const keyboard = getElement("keyboard");
const statusLine = getElement("status-line");
const newGameButton = getElement("new-game-button");
const soundToggle = getElement("sound-toggle");
const levelLabel = getElement("level-label");
const attemptCount = getElement("attempt-count");
const streakCount = getElement("streak-count");
// const hintCopy = getElement("hint-copy");
const levelModal = getElement("level-modal");
const confettiLayer = getElement("confetti-layer");
const tabs = Array.from(document.querySelectorAll(".difficulty-tab"));
```

Insert the help-modal element references and constant immediately after `const levelModal = getElement("level-modal");`:

```js
const helpModal = getElement("help-modal");
const helpButton = getElement("help-button");
const helpCloseButton = getElement("help-close-button");
const helpConfirmButton = getElement("help-confirm-button");
const helpBackdrop = helpModal.querySelector(".modal-backdrop");
```

Also add a new constant near the existing `SOUND_STORAGE_KEY` declaration (around line 5):

```js
const HELP_SEEN_STORAGE_KEY = "wordle-prism-help-seen";
```

- [ ] **Step 5.2: Add help-modal helper functions**

Locate the existing `openLevelModal` / `closeLevelModal` / `isLevelModalOpen` functions (around lines 183–195). Immediately after `isLevelModalOpen`, add:

```js
function openHelpModal() {
  helpModal.classList.remove("hidden");
  helpCloseButton.focus();
}

function closeHelpModal() {
  if (!isHelpModalOpen()) {
    return;
  }
  helpModal.classList.add("hidden");
  markHelpSeen();
  if (pendingLevelModalAfterHelp) {
    pendingLevelModalAfterHelp = false;
    openLevelModal();
    return;
  }
  helpButton.focus();
}

function isHelpModalOpen() {
  return !helpModal.classList.contains("hidden");
}

function isAnyModalOpen() {
  return isLevelModalOpen() || isHelpModalOpen();
}

function hasSeenHelp() {
  try {
    return localStorage.getItem(HELP_SEEN_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function markHelpSeen() {
  try {
    localStorage.setItem(HELP_SEEN_STORAGE_KEY, "1");
  } catch {
    /* localStorage unavailable; harmless — help just shows again next visit */
  }
}
```

Also add the sequencing flag at module scope, near other `let` declarations (after `let activeFeedbackSound = null;` around line 46):

```js
let pendingLevelModalAfterHelp = false;
```

- [ ] **Step 5.3: Wire click handlers in `bindEvents`**

Find the existing `bindEvents` function (around lines 138–167). After the existing `soundToggle.addEventListener("click", toggleSound);` line, add four new bindings:

```js
  helpButton.addEventListener("click", openHelpModal);
  helpCloseButton.addEventListener("click", closeHelpModal);
  helpConfirmButton.addEventListener("click", closeHelpModal);
  helpBackdrop.addEventListener("click", closeHelpModal);
```

- [ ] **Step 5.4: Add Esc-to-close in the keydown handler**

Find the existing keydown handler inside `bindEvents` (around lines 146–157):

```js
  document.addEventListener("keydown", (event) => {
    if (event.target instanceof Element && event.target.closest(".new-btn, .sound-toggle")) {
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (!isLevelModalOpen() && isGameKey(event.key)) {
      event.preventDefault();
    }
    handleKey(event.key);
  });
```

Replace it with:

```js
  document.addEventListener("keydown", (event) => {
    if (event.target instanceof Element && event.target.closest(".new-btn, .sound-toggle, .help-btn, .help-close-btn, .help-confirm-btn")) {
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (event.key === "Escape" && isHelpModalOpen()) {
      event.preventDefault();
      closeHelpModal();
      return;
    }
    if (!isAnyModalOpen() && isGameKey(event.key)) {
      event.preventDefault();
    }
    handleKey(event.key);
  });
```

- [ ] **Step 5.5: Add modal-open guard inside `handleKey`**

In `src/main.js`, find the existing `handleKey` function (around lines 230–246). Locate this exact line near the top of the function body:

```js
  if (locked) {
```

Replace it with:

```js
  if (locked || isHelpModalOpen()) {
```

That is the only change to `handleKey` — the rest of the function body is unchanged.

- [ ] **Step 5.6: Manual verify — all open and close paths**

Reload the browser. Pick any difficulty to dismiss the level modal. Then exercise each path:

| Action | Expected |
| --- | --- |
| Click `Help` | Help modal opens; close button has focus. |
| Click `×` | Help modal closes; help button has focus. |
| Click `Help` → click backdrop (anywhere outside the card) | Help modal closes. |
| Click `Help` → press `Esc` | Help modal closes. |
| Click `Help` → click `Got it` | Help modal closes. |
| Click `Help` → type letters | No tiles fill on the board. |
| Click `Help` → click an on-screen letter key (after closing the modal — backdrop blocks it while open) | After closing, keyboard works as before. |

Then verify the level modal is unaffected:
- Click `New Game` → level modal opens, you can pick a difficulty as before.

- [ ] **Step 5.7: Commit**

```bash
git add src/main.js
git commit -m "Wire up help modal open/close handlers"
```

---

## Task 6: First-visit auto-show

**Goal:** New users (no `wordle-prism-help-seen` flag in localStorage) see the help modal first; on dismissal, the level modal opens. Returning users see only the level modal as before.

**Files:**
- Modify: `src/main.js` (the `initialize` function around lines 48–62)

- [ ] **Step 6.1: Update `initialize()` to branch on first-visit**

Find the existing `initialize` function:

```js
async function initialize() {
  buildBoard();
  buildKeyboard();
  bindEvents();
  const [loadedWords, loadedGuesses] = await Promise.all([loadWords(), loadValidGuesses()]);
  words = loadedWords;
  validateWordData(words);
  validGuesses = createValidGuessSet(words, loadedGuesses);
  streakCount.textContent = String(streak);
  levelLabel.textContent = "None";
  updateSoundToggle();
  //hintCopy.textContent = "Choose a level to start a new puzzle.";
  setMessage("Choose a level to begin.", "");
  openLevelModal();
}
```

Replace the final two lines with:

```js
  setMessage("Choose a level to begin.", "");
  if (hasSeenHelp()) {
    openLevelModal();
  } else {
    pendingLevelModalAfterHelp = true;
    openHelpModal();
  }
}
```

(Everything above `setMessage(...)` is unchanged.)

- [ ] **Step 6.2: Manual verify — first-visit flow**

In devtools console, clear the seen flag:

```js
localStorage.removeItem("wordle-prism-help-seen");
```

Reload the page. Expected:
- The **help modal** opens first (the level modal does NOT appear yet).
- Dismiss the help modal by any path (`×`, `Got it`, backdrop, or `Esc`).
- Immediately after dismissal, the **level modal** opens.
- Pick a difficulty; the game starts as normal.
- In devtools, `localStorage.getItem("wordle-prism-help-seen")` returns `"1"`.

- [ ] **Step 6.3: Manual verify — repeat-visit flow**

With the seen flag set (from Step 6.2), reload the page again. Expected:
- The **level modal** opens directly. Help modal does NOT auto-open.
- Click `Help` → help modal opens normally; dismissing it does not chain to the level modal (the level modal is already open behind it visually but `pendingLevelModalAfterHelp` is false, so dismissing help just returns focus to the help button).

Wait — there's a subtle case here. If the user clicks `Help` while the level modal is also open (which can happen if they reopen New Game after the first visit), both modals are stacked. Verify the help modal renders on top. (They share `z-index: 100` but the help modal is later in the DOM, so it wins.)

Note: In normal use the `Help` button is hidden behind the level modal's backdrop, so reaching this state requires clicking `Help` *before* clicking `New Game`. It's an edge case — the verification is just that nothing breaks.

- [ ] **Step 6.4: Manual verify — localStorage failure mode (optional but recommended)**

In devtools, simulate a `localStorage.setItem` failure:

```js
const originalSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function () { throw new Error("quota"); };
```

Reload (after clearing the seen flag). Expected:
- Help modal appears, level modal appears after dismissal — game is fully usable.
- No uncaught errors in the console.

Restore: `Storage.prototype.setItem = originalSetItem;`

- [ ] **Step 6.5: Commit**

```bash
git add src/main.js
git commit -m "Auto-open help modal once for first-time visitors"
```

---

## Task 7: Final integration walkthrough

**Goal:** Re-verify the entire feature end-to-end and confirm no regressions in existing functionality.

**Files:** None (verification only).

- [ ] **Step 7.1: Clear the seen flag and walk the full first-visit flow**

In devtools: `localStorage.removeItem("wordle-prism-help-seen");`

Reload. Expected sequence:
1. Help modal opens.
2. Read all three sections — wording is correct: rules, color legend with G/Y/X tiles, four tips (lead tip about using many different letters first).
3. Click `Got it`.
4. Level modal opens. Pick `Easy`.
5. Game starts. Type a 5-letter word and press Enter — letters fill, scoring animates, sounds play (if enabled).

- [ ] **Step 7.2: Verify Help button is reachable mid-game**

While in mid-game (after step 7.1), click `Help`. Expected:
- Help modal opens on top of the in-progress board.
- Typing letters does nothing (no new tiles fill).
- Pressing `Esc` closes the modal.
- The board state is preserved: previous guesses remain as you left them.
- Continue typing the next guess — input works as before.

- [ ] **Step 7.3: Verify existing flows are unbroken**

| Action | Expected |
| --- | --- |
| `New Game` button | Level modal opens. |
| `Sound On` toggle | Toggles between `Sound On` and `Sound Off`; persists in localStorage. |
| Win a game | Confetti, streak increments. |
| Lose a game | Streak resets to 0. |
| Resize window to ≤390px wide | Tiles scale down; help modal remains usable (test by clicking `Help`). |

- [ ] **Step 7.4: Final commit (only if cleanups needed)**

If Steps 7.1–7.3 surfaced any small fixes, commit them now. Otherwise, no commit needed for Task 7.

```bash
# Only if there are pending changes
git add -A
git commit -m "Polish: <describe fix>"
```

---

## Done

After Task 7, the feature is complete and committed across these commits:

1. Extract `.modal` base class from `.level-modal`
2. Add Help pill button to meta bar
3. Add help modal markup
4. Style help modal sections, legend, and buttons
5. Wire up help modal open/close handlers
6. Auto-open help modal once for first-time visitors
7. (Optional) Polish from final walkthrough

The branch is ready to merge.
