import { rectBoard } from '../core/boards.js';
import { ladderFace } from '../core/face.js';
import { anyOrder } from '../core/recipes.js';
import { goalText, newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';

/** @typedef {import('../core/slide.js').SlideDefinition} SlideDefinition */
/** @typedef {readonly number[]} Group Numbers that merge into their sum, in any order. */
/**
 * @typedef {object} SumOptions
 * @property {number} size Columns and rows of the square board.
 * @property {readonly Group[]} groups All groups that merge. Larger groups are tried before smaller ones.
 * @property {number} target Tile that wins.
 * @property {string[]} about Paragraphs on what merges, at most three.
 * @property {readonly (readonly [number, number])[]} table Values of new tiles and their weights.
 */

/** How tiles slide when more than equal pairs can merge. */
export const SLIDE_TEXT =
  'Vuốt để đẩy mọi khối về một phía cho tới khi chạm mép hoặc chạm khối khác. Các khối chạm nhau theo hướng vuốt sẽ gộp nếu đúng luật bên dưới, nhóm ở gần mép đích gộp trước. Khối vừa gộp không gộp thêm trong lượt đó.';

/** The order in modes where a triple and a pair can start at the same tile. */
export const TRIPLES_FIRST_TEXT =
  'Nếu cùng tính từ một khối mà cả nhóm ba lẫn nhóm hai đều gộp được thì nhóm ba được ưu tiên.';

const total = (/** @type {Group} */ group) => group.reduce((sum, value) => sum + value, 0);

/**
 * Repeats groups for every power of a base, as far as sums stay exact.
 * @param {number} base Base of the powers.
 * @param {readonly Group[]} groups Groups for the power 1.
 * @returns {Group[]} Groups for the powers 1, base, base * base and so on.
 */
export function atEveryPower(base, groups) {
  /** @type {Group[]} */
  const all = [];
  for (let power = 1; Number.isSafeInteger(power); power *= base) {
    all.push(...groups.map((group) => group.map((value) => value * power)));
  }
  return all.filter((group) => Number.isSafeInteger(total(group)));
}

/**
 * Makes recipes from a list of groups.
 * @param {readonly Group[]} groups Groups that merge into their sum.
 * @returns {import('../core/recipes.js').Recipe[]} One recipe for each size of group, the largest size first.
 */
function sumRecipes(groups) {
  const nameOf = (/** @type {Group} */ group) => group.join('+');
  const known = new Set(groups.map((group) => nameOf([...group].sort((a, b) => a - b))));
  const sizes = [...new Set(groups.map((group) => group.length))].sort((a, b) => b - a);
  return sizes.map((size) => anyOrder(size, (values) => (known.has(nameOf(values)) ? total(values) : null)));
}

/**
 * Makes a mode in which listed groups of tiles merge into their sum. The numbers of the groups and
 * their sums are all the tiles there are, coloured in rising order.
 * @param {Omit<SlideDefinition, 'board' | 'rules' | 'goal' | keyof SumOptions> & SumOptions} definition Mode definition
 * without its rules text, which is written from the numbers and `about`.
 * @returns {import('../contract.js').Mode} The mode.
 */
export function sumMode({ size, groups: allGroups, target, about, table, ...definition }) {
  // The last groups of a sequence can have a sum too large to stay exact; no such tile may exist.
  const groups = allGroups.filter((group) => Number.isSafeInteger(total(group)));
  const values = new Set(groups.flatMap((group) => [...group, total(group)]));
  return makeSlideMode({
    ...definition,
    rules: [SLIDE_TEXT, ...about, `${newTilesText(2, 1, table)} ${SCORE_TEXT}`, goalText(target)],
    goal: String(target),
    board: rectBoard(size, size),
    recipes: sumRecipes(groups),
    table,
    target,
    isValue: (value) => values.has(value),
    face: ladderFace([...values].sort((a, b) => a - b)),
  });
}
