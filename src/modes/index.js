import boards from './boards/index.js';
import effects from './effects/index.js';
import merges from './merges/index.js';
import others from './others/index.js';
import shooters from './shooters/index.js';
import twists from './twists/index.js';

/** @typedef {import('./contract.js').Mode} Mode */

/** Sections of the mode picker, in order. */
export const GROUPS = Object.freeze([
  { id: 'classic', name: 'Cổ điển' },
  { id: 'hex', name: 'Lục giác' },
  { id: 'shape', name: 'Bàn hình lạ' },
  { id: 'space', name: 'Nhiều chiều' },
  { id: 'merge', name: 'Luật gộp khác' },
  { id: 'number', name: 'Dãy số khác' },
  { id: 'effect', name: 'Ô đặc biệt' },
  { id: 'motion', name: 'Cách trượt khác' },
  { id: 'spawn', name: 'Cách sinh ô khác' },
  { id: 'goal', name: 'Mục tiêu khác' },
  { id: 'time', name: 'Đua thời gian' },
  { id: 'other', name: 'Kiểu chơi khác' },
]);

/** @type {readonly Mode[]} Every mode of the generic screen; the shooter has a screen of its own. */
export const MODES = Object.freeze([...boards, ...merges, ...effects, ...twists, ...others, ...shooters]);

/**
 * Finds a mode.
 * @param {string} id Mode id.
 * @returns {Mode | undefined} The mode.
 */
export function modeById(id) {
  return MODES.find((mode) => mode.id === id);
}
