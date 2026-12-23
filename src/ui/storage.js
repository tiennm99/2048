import { isGameState } from '../game/engine.js';

/** @typedef {import('../game/engine.js').GameState} GameState */
/** @typedef {{ sound: boolean, seenHelp: boolean }} Settings */

const GAME_KEY = '2048-shooter:game';
const BEST_KEY = '2048-shooter:best';
const SETTINGS_KEY = '2048-shooter:settings';

/**
 * Reads a JSON value; missing, broken or blocked storage all read as null.
 * @param {string} key Storage key.
 * @returns {any} Parsed value or null.
 */
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * Writes a JSON value. The game stays playable when storage is full or blocked.
 * @param {string} key Storage key.
 * @param {unknown} value Value to store.
 */
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Progress is then kept for this visit only.
  }
}

/**
 * Loads the saved game.
 * @returns {GameState | null} Saved game, or null when there is no valid one.
 */
export function loadGame() {
  const data = read(GAME_KEY);
  return isGameState(data) ? data : null;
}

/**
 * Saves a settled game.
 * @param {GameState} game Game to save.
 */
export function saveGame(game) {
  write(GAME_KEY, game);
}

/**
 * Loads the best score.
 * @returns {number} Best score, 0 when unknown.
 */
export function loadBest() {
  const data = read(BEST_KEY);
  return Number.isSafeInteger(data) && data > 0 ? data : 0;
}

/**
 * Saves the best score, never lowering one saved by another tab.
 * @param {number} best Best score.
 */
export function saveBest(best) {
  if (best > loadBest()) write(BEST_KEY, best);
}

/**
 * Loads the settings.
 * @returns {Settings} Settings, with defaults for anything missing.
 */
export function loadSettings() {
  const data = read(SETTINGS_KEY);
  return { sound: data?.sound !== false, seenHelp: data?.seenHelp === true };
}

/**
 * Saves the settings.
 * @param {Settings} settings Settings to save.
 */
export function saveSettings(settings) {
  write(SETTINGS_KEY, settings);
}
