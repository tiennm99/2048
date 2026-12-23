/** Helpers for the tests of this family. Not part of the app. */
import { rowCells, stateWith } from '../core/test-kit.js';

/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../core/recipes.js').Made} Made */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */

/**
 * Finds a mode of a list.
 * @param {Mode[]} modes Modes.
 * @param {string} id Id.
 * @returns {Mode} The mode.
 */
export function find(modes, id) {
  const mode = modes.find((one) => one.id === id);
  if (!mode) throw new Error(`No mode ${id}`);
  return mode;
}

/**
 * Writes a whole board as rows, `null` for an empty cell.
 * @param {(Made | null)[][]} rows Rows from the top.
 * @returns {Record<string, Made>} Contents by cell, for `stateWith`.
 */
export function board(rows) {
  return Object.fromEntries(rows.flatMap((row, y) => row.flatMap((made, x) => (made === null ? [] : [[`${x},${y}`, made]]))));
}

/** A full board on which nothing can move. */
export const STUCK = [
  [8, 16, 8, 16],
  [16, 8, 16, 8],
  [8, 16, 8, 16],
  [16, 8, 16, 8],
];

/**
 * Plays an action that has to be legal.
 * @param {Mode} mode Mode.
 * @param {SlideState} state State.
 * @param {string | import('../contract.js').Action} action Action, or the id of a direction.
 * @returns {SlideState} State after it.
 */
export function play(mode, state, action) {
  const result = mode.play(state, typeof action === 'string' ? { type: 'dir', dir: action } : action);
  if (!result) throw new Error(`${mode.id} refused ${JSON.stringify(action)}`);
  return /** @type {SlideState} */ (result.state);
}

/**
 * Reads the values of a state by cell.
 * @param {SlideState} state State.
 * @returns {Record<string, number>} Values.
 */
export const valuesOf = (state) => Object.fromEntries(state.tiles.map(({ cell, value }) => [cell, value]));

/**
 * Lists the tiles that an action added.
 * @param {SlideState} before State before.
 * @param {SlideState} after State after.
 * @returns {Tile[]} New tiles.
 */
export const added = (before, after) => after.tiles.filter(({ key }) => key >= before.nextId);

/**
 * Makes the same swipe with many generators and counts what the new tiles look like.
 * @param {Mode} mode Mode.
 * @param {SlideState} state State.
 * @param {string} dir Direction id.
 * @param {(tile: Tile) => string | number} name What to count.
 * @param {number} [runs] How many swipes.
 * @returns {Record<string, number>} Share of every name among the new tiles.
 */
export function shares(mode, state, dir, name, runs = 4000) {
  /** @type {Record<string, number>} */
  const counts = {};
  let total = 0;
  for (let rng = 0; rng < runs; rng += 1) {
    for (const tile of added(state, play(mode, { ...state, rng: rng * 7919 }, dir))) {
      counts[name(tile)] = (counts[name(tile)] ?? 0) + 1;
      total += 1;
    }
  }
  return Object.fromEntries(Object.entries(counts).map(([key, count]) => [key, count / total]));
}

/** Cells of the top row of a 4x4 board. */
export const ROW = rowCells(0, 4);

export { stateWith };
