const ROWS = 6;
const COLS = 5;
const TILE_REVEAL_DELAY_MS = 70;
const MATCH_SOUND_SPACING_MS = 120;
const SOUND_STORAGE_KEY = "wordle-prism-sound";
const HELP_SEEN_STORAGE_KEY = "wordle-prism-help-seen";
const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const STATE_WEIGHT = {
  absent: 1,
  present: 2,
  correct: 3
};
const feedbackSounds = {
  correct: createFeedbackSound("../assets/exact.wav"),
  present: createFeedbackSound("../assets/close.wav")
};
const fallbackWords = {
  easy: ["about", "adieu", "brave", "crane", "flour", "ghost", "mirth", "piano", "quilt", "tiger"],
  medium: ["angel", "berry", "civic", "eagle", "happy", "llama", "otter", "poppy", "queen", "vivid"],
  hard: ["alloy", "apple", "array", "belle", "class", "dizzy", "eerie", "fluff", "queue", "sassy"]
};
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
const helpModal = getElement("help-modal");
const helpButton = getElement("help-button");
const helpCloseButton = getElement("help-close-button");
const helpConfirmButton = getElement("help-confirm-button");
const helpBackdrop = helpModal.querySelector(".modal-backdrop");
const confettiLayer = getElement("confetti-layer");
const tabs = Array.from(document.querySelectorAll(".difficulty-tab"));
let words = fallbackWords;
let validGuesses = new Set();
let level = "easy";
let target = "";
let row = 0;
let col = 0;
let locked = true;
let streak = Number(localStorage.getItem("wordle-prism-streak") || "0");
let guesses = Array.from({ length: ROWS }, () => []);
let keyboardStates = new Map();
let soundEnabled = localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
let nextFeedbackSoundAt = 0;
let pendingFeedbackSoundTimers = [];
let activeFeedbackSound = null;
let pendingLevelModalAfterHelp = false;
initialize();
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
  if (hasSeenHelp()) {
    openLevelModal();
  } else {
    pendingLevelModalAfterHelp = true;
    openHelpModal();
  }
}
async function loadWords() {
  try {
    const response = await fetch("./data/words.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Word list returned ${response.status}`);
    }
    return await response.json();
  } catch {
    setMessage("Using the built-in word list. Start guessing.", "");
    return fallbackWords;
  }
}
async function loadValidGuesses() {
  try {
    const response = await fetch("./data/valid-guesses.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Guess list returned ${response.status}`);
    }
    return await response.json();
  } catch {
    return [];
  }
}
function validateWordData(data) {
  Object.keys(data).forEach((wordLevel) => {
    data[wordLevel] = data[wordLevel].map((word) => word.toLowerCase()).filter((word) => /^[a-z]{5}$/.test(word));
  });
  data.easy = data.easy.filter((word) => new Set(word).size === COLS);
  data.hard = data.hard.filter((word) => new Set(word).size < COLS);
}
function createValidGuessSet(data, guesses) {
  const allAnswerWords = [...data.easy, ...data.medium, ...data.hard];
  const allGuesses = [...guesses, ...allAnswerWords, ...fallbackWords.easy, ...fallbackWords.medium, ...fallbackWords.hard];
  return new Set(allGuesses.map((word) => word.toUpperCase()).filter((word) => /^[A-Z]{5}$/.test(word)));
}
function buildBoard() {
  const fragment = document.createDocumentFragment();
  for (let rowIndex = 0; rowIndex < ROWS; rowIndex += 1) {
    for (let colIndex = 0; colIndex < COLS; colIndex += 1) {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.setAttribute("role", "gridcell");
      tile.setAttribute("aria-label", `Row ${rowIndex + 1}, column ${colIndex + 1}`);
      tile.dataset.row = String(rowIndex);
      tile.dataset.col = String(colIndex);
      fragment.append(tile);
    }
  }
  board.append(fragment);
}
function buildKeyboard() {
  KEY_ROWS.forEach((letters, rowIndex) => {
    const keyRow = document.createElement("div");
    keyRow.className = "key-row";
    if (rowIndex === 2) {
      keyRow.append(createKey("Enter", "ENTER", true));
    }
    letters.split("").forEach((letter) => {
      keyRow.append(createKey(letter, letter, false));
    });
    if (rowIndex === 2) {
      keyRow.append(createKey("Back", "BACKSPACE", true));
    }
    keyboard.append(keyRow);
  });
}
function createKey(label, value, command) {
  const key = document.createElement("button");
  key.type = "button";
  key.className = command ? "key command" : "key";
  key.textContent = label;
  key.dataset.key = value;
  key.setAttribute("aria-label", command && value === "BACKSPACE" ? "Backspace" : label);
  return key;
}
function bindEvents() {
  keyboard.addEventListener("click", (event) => {
    const button = event.target.closest("[data-key]");
    if (!button) {
      return;
    }
    handleKey(button.dataset.key || "");
  });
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
  newGameButton.addEventListener("click", openLevelModal);
  soundToggle.addEventListener("click", toggleSound);
  helpButton.addEventListener("click", openHelpModal);
  helpCloseButton.addEventListener("click", closeHelpModal);
  helpConfirmButton.addEventListener("click", closeHelpModal);
  helpBackdrop.addEventListener("click", closeHelpModal);
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const nextLevel = tab.dataset.level || "easy";
      startGame(nextLevel);
      closeLevelModal();
    });
  });
}
function toggleSound() {
  soundEnabled = !soundEnabled;
  localStorage.setItem(SOUND_STORAGE_KEY, soundEnabled ? "on" : "off");
  if (!soundEnabled) {
    clearPendingFeedbackSounds();
  }
  updateSoundToggle();
}
function updateSoundToggle() {
  soundToggle.textContent = soundEnabled ? "Sound On" : "Sound Off";
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  soundToggle.setAttribute("aria-label", soundEnabled ? "Disable sound feedback" : "Enable sound feedback");
  soundToggle.classList.toggle("is-off", !soundEnabled);
  soundToggle.title = soundEnabled ? "Disable sound feedback" : "Enable sound feedback";
}
function openLevelModal() {
  levelModal.classList.remove("hidden");
  locked = true;
  const currentTab = tabs.find((tab) => tab.dataset.level === level) ?? tabs[0];
  currentTab?.focus();
}
function closeLevelModal() {
  levelModal.classList.add("hidden");
  board.focus();
}
function isLevelModalOpen() {
  return !levelModal.classList.contains("hidden");
}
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
function isGameKey(key) {
  const normalizedKey = key.toUpperCase();
  return normalizedKey === "ENTER" || normalizedKey === "BACKSPACE" || /^[A-Z]$/.test(normalizedKey);
}
function startGame(nextLevel) {
  clearPendingFeedbackSounds();
  level = nextLevel;
  target = chooseWord(words[level]);
  row = 0;
  col = 0;
  locked = false;
  guesses = Array.from({ length: ROWS }, () => []);
  keyboardStates = new Map();
  board.querySelectorAll(".tile").forEach((tile) => {
    tile.textContent = "";
    tile.className = "tile";
    tile.style.animationDelay = "";
  });
  keyboard.querySelectorAll(".key").forEach((key) => {
    key.classList.remove("correct", "present", "absent");
  });
  tabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.level === level);
  });
  levelLabel.textContent = capitalize(level);
  attemptCount.textContent = "0";
  //hintCopy.textContent = getLevelHint(level);
  setMessage(getOpeningMessage(level), "");
}
function chooseWord(pool) {
  const safePool = pool.length ? pool : fallbackWords[level];
  const word = safePool[Math.floor(Math.random() * safePool.length)] ?? fallbackWords.easy[0];
  return word.toUpperCase();
}
function handleKey(rawKey) {
  if (locked || isHelpModalOpen()) {
    return;
  }
  const key = rawKey.toUpperCase();
  if (key === "BACKSPACE") {
    eraseLetter();
    return;
  }
  if (key === "ENTER") {
    submitGuess();
    return;
  }
  if (/^[A-Z]$/.test(key)) {
    addLetter(key);
  }
}
function addLetter(letter) {
  if (col >= COLS || row >= ROWS) {
    return;
  }
  guesses[row][col] = letter;
  const tile = getTile(row, col);
  tile.textContent = letter;
  tile.classList.remove("shake");
  tile.style.animationDelay = "";
  tile.classList.add("filled");
  col += 1;
}
function eraseLetter() {
  if (col === 0) {
    return;
  }
  col -= 1;
  guesses[row][col] = "";
  const tile = getTile(row, col);
  tile.textContent = "";
  tile.className = "tile";
  tile.style.animationDelay = "";
}
function submitGuess() {
  if (col < COLS) {
    rejectRow("Five letters first.");
    return;
  }
  const guess = guesses[row].join("");
  if (!validGuesses.has(guess)) {
    rejectRow("That word is not in the dictionary.");
    return;
  }
  const scores = scoreGuess(guess, target);
  revealRow(scores);
  updateKeyboard(scores);
  row += 1;
  col = 0;
  attemptCount.textContent = String(row);
  if (guess === target) {
    locked = true;
    streak += 1;
    localStorage.setItem("wordle-prism-streak", String(streak));
    streakCount.textContent = String(streak);
    setMessage(`Solved in ${row}. The word was ${target}.`, "win");
    fireConfetti();
    return;
  }
  if (row === ROWS) {
    locked = true;
    streak = 0;
    localStorage.setItem("wordle-prism-streak", "0");
    streakCount.textContent = "0";
    setMessage(`Out of tries. The word was ${target}.`, "loss");
    return;
  }
  setMessage(`${ROWS - row} ${ROWS - row === 1 ? "try" : "tries"} left.`, "");
}
function scoreGuess(guess, answer) {
  const result = guess.split("").map((letter) => ({ letter, state: "absent" }));
  const remaining = new Map();
  for (let index = 0; index < COLS; index += 1) {
    const guessLetter = guess[index];
    const answerLetter = answer[index];
    if (guessLetter === answerLetter) {
      result[index].state = "correct";
    } else {
      remaining.set(answerLetter, (remaining.get(answerLetter) || 0) + 1);
    }
  }
  for (let index = 0; index < COLS; index += 1) {
    const score = result[index];
    if (score.state === "correct") {
      continue;
    }
    const letter = guess[index];
    const count = remaining.get(letter) || 0;
    if (count > 0) {
      score.state = "present";
      remaining.set(letter, count - 1);
    }
  }
  return result;
}
function revealRow(scores) {
  scores.forEach((score, index) => {
    const tile = getTile(row, index);
    const revealDelay = index * TILE_REVEAL_DELAY_MS;
    tile.classList.remove("filled", "shake", "correct", "present", "absent");
    tile.style.animationDelay = `${revealDelay}ms`;
    tile.classList.add(score.state);
    queueFeedbackSound(score.state, revealDelay);
  });
}
function createFeedbackSound(path) {
  const sound = new Audio(new URL(path, import.meta.url));
  sound.preload = "auto";
  return sound;
}
function queueFeedbackSound(state, revealDelay) {
  if (!soundEnabled) {
    return;
  }
  const sound = feedbackSounds[state];
  if (!sound) {
    return;
  }
  const now = performance.now();
  const preferredTime = now + revealDelay;
  const playAt = Math.max(preferredTime, nextFeedbackSoundAt);
  nextFeedbackSoundAt = playAt + MATCH_SOUND_SPACING_MS;
  const timer = window.setTimeout(() => {
    pendingFeedbackSoundTimers = pendingFeedbackSoundTimers.filter((pendingTimer) => pendingTimer !== timer);
    playFeedbackSound(sound);
  }, Math.max(0, playAt - now));
  pendingFeedbackSoundTimers.push(timer);
}
function playFeedbackSound(sound) {
  if (activeFeedbackSound) {
    activeFeedbackSound.pause();
    activeFeedbackSound.currentTime = 0;
  }
  activeFeedbackSound = sound;
  sound.currentTime = 0;
  const playPromise = sound.play();
  if (playPromise) {
    playPromise.catch(() => {});
  }
}
function clearPendingFeedbackSounds() {
  pendingFeedbackSoundTimers.forEach((timer) => window.clearTimeout(timer));
  pendingFeedbackSoundTimers = [];
  nextFeedbackSoundAt = 0;
  if (activeFeedbackSound) {
    activeFeedbackSound.pause();
    activeFeedbackSound.currentTime = 0;
    activeFeedbackSound = null;
  }
}
function updateKeyboard(scores) {
  scores.forEach(({ letter, state }) => {
    const previous = keyboardStates.get(letter);
    if (!previous || STATE_WEIGHT[state] > STATE_WEIGHT[previous]) {
      keyboardStates.set(letter, state);
    }
  });
  keyboardStates.forEach((state, letter) => {
    const key = keyboard.querySelector(`[data-key="${letter}"]`);
    if (!key) {
      return;
    }
    key.classList.remove("correct", "present", "absent");
    key.classList.add(state);
  });
}
function rejectRow(message) {
  setMessage(message, "loss");
  for (let index = 0; index < COLS; index += 1) {
    const tile = getTile(row, index);
    tile.classList.remove("shake");
    window.setTimeout(() => tile.classList.add("shake"), 0);
  }
}
function fireConfetti() {
  const colors = ["#ff6f61", "#ffe899", "#73d79c", "#2f8cff", "#ff9f7a", "#ffffff"];
  const pieces = 72;
  confettiLayer.textContent = "";
  for (let index = 0; index < pieces; index += 1) {
    const piece = document.createElement("span");
    const angle = Math.random() * Math.PI * 2;
    const distance = 110 + Math.random() * 300;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - 120 - Math.random() * 80;
    const rotation = (Math.random() * 720 - 360).toFixed(0);
    piece.className = "confetti-piece";
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty("--x", `${x.toFixed(0)}px`);
    piece.style.setProperty("--y", `${y.toFixed(0)}px`);
    piece.style.setProperty("--rotation", `${rotation}deg`);
    piece.style.animationDelay = `${Math.random() * 120}ms`;
    confettiLayer.append(piece);
  }
  window.setTimeout(() => {
    confettiLayer.textContent = "";
  }, 1400);
}
function setMessage(message, tone) {
  statusLine.textContent = message;
  statusLine.classList.remove("win", "loss");
  if (tone) {
    statusLine.classList.add(tone);
  }
}
function getTile(rowIndex, colIndex) {
  return getElement(`.tile[data-row="${rowIndex}"][data-col="${colIndex}"]`);
}
function getElement(selectorOrId) {
  const selector = selectorOrId.startsWith(".") || selectorOrId.startsWith("[") ? selectorOrId : `#${selectorOrId}`;
  const element = document.querySelector(selector);
  if (!element) {
    throw new Error(`Missing element: ${selectorOrId}`);
  }
  return element;
}
function getOpeningMessage(wordLevel) {
  if (wordLevel === "easy") {
    return "Easy mode: the answer has five unique letters.";
  }
  if (wordLevel === "hard") {
    return "Hard mode: the answer contains at least one repeated letter.";
  }
  return "Medium mode: repeated letters may appear.";
}
// function getLevelHint(wordLevel) {
//   if (wordLevel === "easy") {
//     return "Every target letter is unique, so duplicate guesses are costly.";
//   }
//   if (wordLevel === "hard") {
//     return "At least one letter repeats. Scoring uses exact remaining letter counts.";
//   }
//   return "Letters may repeat. A yellow tile only appears while the answer still has an unmatched copy.";
// }
function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
