import { rectBoard } from '../core/boards.js';
import { newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { CLASSIC_TABLE } from '../core/turn.js';

/** Addresses that several modes take their rules from. */
export const COMPENDIUM = 'https://github.com/mathcookie17/The-2048-Power-Compendium';
export const CYBERZHG = 'https://github.com/CyberZHG/2048/blob/master/js/application.js';
export const VARIANTS = 'https://thereal58.github.io/2048variants-and-more/';

/** The classic board. */
export const SQUARE = rectBoard(4, 4);

/** The classic new tiles, with what a merge scores. */
export const CLASSIC_TEXT = `${newTilesText(2, 1, CLASSIC_TABLE)} ${SCORE_TEXT}`;

/**
 * Names a direction.
 * @param {string} dir Id of a straight direction.
 * @returns {string} Its Vietnamese name, in lower case.
 */
export function wayText(dir) {
  return SQUARE.directions.find(({ id }) => id === dir)?.label.toLowerCase() ?? '';
}

/** @type {(value: unknown) => boolean} Checks a field that holds a direction, or null for none. */
export const isWay = (value) => value === null || SQUARE.directions.some(({ id }) => id === value);
