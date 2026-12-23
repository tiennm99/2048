/** Parts shared by the modes of this folder. */

import { isCount } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { anyOrder } from '../core/recipes.js';

/** @typedef {import('../contract.js').ViewTile} ViewTile */

/** Source of the rules of many modes here. */
export const COMPENDIUM = 'https://github.com/mathcookie17/The-2048-Power-Compendium';

/** How tiles slide, for modes that say elsewhere which tiles merge. */
export const SLIDE_TEXT =
  'Vuốt để đẩy mọi khối về một phía cho tới khi chạm mép hoặc chạm khối khác. Khối ở gần mép đích gộp trước, khối vừa gộp không gộp thêm trong lượt đó.';

/** Warning for goals of a source that even careful play seldom reaches. */
export const HARD_TEXT = 'Mục tiêu này rất khó đạt.';

/** Goal of modes that only end when the board is stuck. */
export const ENDLESS = 'Không giới hạn';

/**
 * Makes a recipe that adds two tiles, in any order, when a test allows it.
 * @param {(small: number, large: number) => boolean} fits Whether two values merge.
 * @returns {import('../core/recipes.js').Recipe} The recipe.
 */
export const sumPair = (fits) => anyOrder(2, ([small, large]) => (fits(small, large) ? small + large : null));

/**
 * @param {unknown} value Anything.
 * @returns {boolean} Whether it is a whole number from 1 up.
 */
export const isWhole = (value) => isCount(value) && value > 0;

/**
 * Shows any whole number from 1 up; unlike the classic colours, 1 and 2 differ.
 * @param {{ value: number }} tile Tile.
 * @returns {{ text: string, look: number }} Face.
 */
export const wholeFace = ({ value }) => numberFace(value, Math.log2(value));

/**
 * Shows positive tiles in red, negative ones in blue and 0 in grey.
 * @param {{ value: number }} tile Tile.
 * @param {number} [look] Colour step, which here only changes the pattern.
 * @returns {{ text: string, look: number, tone: ViewTile['tone'] }} Face.
 */
export const signedFace = ({ value }, look) => ({
  ...numberFace(value, look),
  tone: value === 0 ? 'stone' : value > 0 ? 'red' : 'blue',
});
