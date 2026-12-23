import { goalText, newTilesText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE } from '../core/turn.js';

/** @typedef {import('../core/slide.js').SlideDefinition} SlideDefinition */
/**
 * @typedef {object} PairOptions
 * @property {number} target Tile that wins.
 * @property {string[]} [about] Paragraphs on the board, before the common ones.
 * @property {number} [start] Tiles at the start.
 * @property {number} [spawn] New tiles after each move.
 * @property {readonly (readonly [number, number])[]} [table] Values of new tiles and their weights.
 */

/**
 * Makes a mode with the classic rules on another board: equal pairs double and one tile is the goal.
 * @param {Omit<SlideDefinition, 'rules' | 'goal' | keyof PairOptions> & PairOptions} definition Mode definition
 * without its rules text, which is written from the numbers.
 * @returns {import('../contract.js').Mode} The mode.
 */
export function pairMode({ about = [], target, start = 2, spawn = 1, table = CLASSIC_TABLE, ...definition }) {
  return makeSlideMode({
    ...definition,
    rules: [...about, PAIRS_TEXT, newTilesText(start, spawn, table), SCORE_TEXT, goalText(target)],
    goal: String(target),
    target,
    start,
    spawn,
    table,
  });
}
