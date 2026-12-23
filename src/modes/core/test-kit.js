/** Helpers for tests of sliding modes, so that worked examples read like the rules. Not part of the app. */

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('./recipes.js').Made} Made */
/** @typedef {import('./turn.js').SlideState} SlideState */

/**
 * Makes a state with chosen tiles, keyed in the order given.
 * @param {Mode} mode Mode.
 * @param {Record<CellId, Made>} contents Value, or value and tags, by cell.
 * @param {Record<string, any>} [fields] Other fields to replace, such as `score` or a mode's own.
 * @returns {SlideState} The state; `over` is not worked out again.
 */
export function stateWith(mode, contents, fields = {}) {
  const tiles = Object.entries(contents).map(([cell, made], index) => ({
    key: index + 1,
    cell,
    ...(typeof made === 'number' ? { value: made } : made),
  }));
  const state = /** @type {SlideState} */ (mode.newGame(1));
  return { ...state, score: 0, nextId: tiles.length + 1, over: false, tiles, ...fields };
}

/**
 * Swipes and tells what the slide alone did, before effects and new tiles.
 * @param {Mode} mode Mode.
 * @param {SlideState} state State before.
 * @param {string} dir Direction id.
 * @returns {{ tiles: Record<CellId, number | string>, gained: number, state: SlideState } | null} Tiles after
 * the first animation step, as numbers where their text is one; the change of the score, and the
 * finished state. Null when the swipe is not legal.
 */
export function swipe(mode, state, dir) {
  const result = mode.play(state, { type: 'dir', dir });
  if (!result) return null;
  const next = /** @type {SlideState} */ (result.state);
  const shown = result.frames[0].tiles.map(({ cell, text }) => [cell, Number.isNaN(Number(text)) ? text : Number(text)]);
  return { tiles: Object.fromEntries(shown), gained: next.score - state.score, state: next };
}

/**
 * Swipes a board that is empty but for one line.
 * @param {Mode} mode Mode.
 * @param {readonly CellId[]} cells Cells of the line in the order of the example.
 * @param {readonly (Made | null)[]} line Contents, null for empty; cells past its end are empty.
 * @param {string} dir Direction id.
 * @returns {{ line: (number | string | null)[], gained: number } | null} The line after the slide, or null
 * when the swipe is not legal.
 */
export function swipeLine(mode, cells, line, dir) {
  const contents = cells.flatMap((cell, index) => (line[index] === null || line[index] === undefined ? [] : [[cell, line[index]]]));
  const result = swipe(mode, stateWith(mode, Object.fromEntries(contents)), dir);
  return result && { line: cells.map((cell) => result.tiles[cell] ?? null), gained: result.gained };
}

/**
 * Lists the cells of a row of a square board.
 * @param {number} y Row.
 * @param {number} width Columns.
 * @returns {CellId[]} Ids from the left.
 */
export function rowCells(y, width) {
  return Array.from({ length: width }, (_, x) => `${x},${y}`);
}
