/** What the generic screen keeps between visits: a game and a record for every mode, and the modes played. */

/** @typedef {import('../modes/contract.js').Mode} Mode */
/** @typedef {import('../modes/contract.js').ModeState} ModeState */
/**
 * @typedef {object} Site
 * @property {string[]} recent Modes played, the latest first.
 * @property {string[]} helped Modes whose rules were shown.
 */
/**
 * @typedef {object} Ending What a finished game does not tell itself.
 * @property {boolean} won Whether its last action reached the goal.
 * @property {boolean} record Whether it set a record.
 */

const SITE_KEY = '2048:settings';
/** Number of modes remembered as played recently. */
const RECENT = 7;

/** Values of this visit, for a browser whose storage is full or blocked. */
const memory = new Map();

const gameKey = (/** @type {Mode} */ mode) => `2048:${mode.id}:game`;
const bestKey = (/** @type {Mode} */ mode) => `2048:${mode.id}:best`;
const endingKey = (/** @type {Mode} */ mode) => `2048:${mode.id}:ending`;

/**
 * Reads a JSON value; missing and broken ones read as null.
 * @param {string} key Storage key.
 * @returns {any} Parsed value or null.
 */
function read(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * Writes a JSON value. When storage refuses it, it lasts for this visit only.
 * @param {string} key Storage key.
 * @param {unknown} value Value to store, null to remove it.
 */
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

/**
 * Loads the saved game of a mode.
 * @param {Mode} mode Mode.
 * @returns {ModeState | null} The game, or null when there is no playable one.
 */
export function loadModeGame(mode) {
  const data = read(gameKey(mode));
  try {
    return data !== null && mode.isState(data) ? data : null;
  } catch {
    // Data broken in a way the check does not expect is not a game either.
    return null;
  }
}

/**
 * Saves the game of a mode.
 * @param {Mode} mode Mode.
 * @param {ModeState | null} game Game after an action, or null to forget it.
 */
export function saveModeGame(mode, game) {
  write(gameKey(mode), game);
}

/**
 * Loads how the saved, finished game of a mode ended.
 * @param {Mode} mode Mode.
 * @returns {Ending | null} The ending, or null when it is not known.
 */
export function loadModeEnding(mode) {
  const data = read(endingKey(mode));
  return typeof data?.won === 'boolean' && typeof data.record === 'boolean' ? { won: data.won, record: data.record } : null;
}

/**
 * Saves how a game ended.
 * @param {Mode} mode Mode.
 * @param {Ending | null} ending The ending, or null when a new game starts.
 */
export function saveModeEnding(mode, ending) {
  write(endingKey(mode), ending);
}

/**
 * Tells whether a score beats another one.
 * @param {Mode} mode Mode.
 * @param {number} score New score.
 * @param {number | null} best Record so far, if any.
 * @returns {boolean} Whether the new score is a better record.
 */
export function isBetter(mode, score, best) {
  if (best === null) return true;
  return mode.lowIsBest ? score < best : score > best;
}

/**
 * Loads the record of a mode.
 * @param {Mode} mode Mode.
 * @returns {number | null} The best score, or null when there is none.
 */
export function loadModeBest(mode) {
  const data = read(bestKey(mode));
  return Number.isFinite(data) ? data : null;
}

/**
 * Saves a score when it beats the record, one set in another tab included.
 * @param {Mode} mode Mode.
 * @param {number} score Score.
 * @returns {boolean} Whether it did.
 */
export function saveModeBest(mode, score) {
  const isRecord = isBetter(mode, score, loadModeBest(mode));
  if (isRecord) write(bestKey(mode), score);
  return isRecord;
}

/** @returns {Site} What is remembered about all modes. */
function loadSite() {
  const data = read(SITE_KEY);
  const ids = (/** @type {unknown} */ value) =>
    Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
  return { recent: ids(data?.recent), helped: ids(data?.helped) };
}

/** @returns {string[]} Ids of the modes played, the latest first. */
export function recentModes() {
  return loadSite().recent;
}

/** @param {string} id Mode that was opened. */
export function rememberMode(id) {
  const site = loadSite();
  write(SITE_KEY, { ...site, recent: [id, ...site.recent.filter((other) => other !== id)].slice(0, RECENT) });
}

/**
 * @param {string} id Mode id.
 * @returns {boolean} Whether its rules were shown before.
 */
export function isHelpSeen(id) {
  return loadSite().helped.includes(id);
}

/** @param {string} id Mode whose rules were shown. */
export function markHelpSeen(id) {
  const site = loadSite();
  if (!site.helped.includes(id)) write(SITE_KEY, { ...site, helped: [...site.helped, id] });
}
