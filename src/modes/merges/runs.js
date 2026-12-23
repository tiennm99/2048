import { rectBoard } from '../core/boards.js';
import { ladderFace } from '../core/face.js';
import { equalRun, equalTiles } from '../core/recipes.js';
import { goalText, newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE } from '../core/turn.js';
import { SLIDE_TEXT } from './sum-mode.js';

const COMPENDIUM = 'https://github.com/mathcookie17/The-2048-Power-Compendium';
/** Tiles above this all get the same colour. */
const LAST_COLOUR = 1e6;

/**
 * Makes the check for numbers that are products of given primes only.
 * @param {number[]} primes Primes.
 * @returns {(value: number) => boolean} Whether a value is 1 or such a product.
 */
function madeOf(primes) {
  return (value) => {
    if (!Number.isSafeInteger(value) || value < 1) return false;
    let rest = value;
    for (const prime of primes) while (rest % prime === 0) rest /= prime;
    return rest === 1;
  };
}

/**
 * Lists the products of given primes in rising order.
 * @param {number[]} primes Primes.
 * @returns {number[]} 1 and the products, up to the last colour.
 */
function productsOf(primes) {
  let products = [1];
  for (const prime of primes) {
    products = products.flatMap((product) => {
      const all = [];
      for (let next = product; next <= LAST_COLOUR; next *= prime) all.push(next);
      return all;
    });
  }
  return products.sort((a, b) => a - b);
}

/** @type {readonly (readonly [number, number])[]} */
const ONLY_ONES = [[1, 1]];
/** @type {readonly (readonly [number, number])[]} */
const ONES_AND_FEW = [
  [1, 90],
  [2, 5],
  [3, 5],
];
const LENGTHS = [2, 3, 5];

/** @type {import('../core/recipes.js').Resolver} Merges the runs of the right length and leaves the others whole. */
function exactRuns(slots) {
  const tiles = slots.filter((tile) => tile !== null);
  const placements = [];
  let at = 0;
  for (let index = 0; index < tiles.length; ) {
    const { value } = tiles[index];
    const end = tiles.findIndex((tile, place) => place > index && tile.value !== value);
    const run = tiles.slice(index, end < 0 ? tiles.length : end);
    const make = value * run.length;
    const placed =
      LENGTHS.includes(run.length) && Number.isSafeInteger(make)
        ? [{ at, parts: run, make }]
        : run.map((tile, place) => ({ at: at + place, parts: [tile] }));
    placements.push(...placed);
    at += placed.length;
    index += run.length;
  }
  return placements;
}

const isTripleTurn = (/** @type {{ moves: number }} */ { moves }) => moves % 2 === 1;

/** @type {import('../contract.js').Mode[]} The number of equal tiles that merge is not always two. */
export default [
  makeSlideMode({
    id: 'run-merge-144',
    group: 'merge',
    name: 'Gộp cả dãy',
    tagline: 'Bao nhiêu khối bằng nhau đứng liền cũng gộp hết một lần.',
    rules: [
      SLIDE_TEXT,
      'Từ hai khối cùng số trở lên chạm nhau thành dãy sẽ gộp hết thành một khối mang tổng của chúng: 2, 2 và 2 thành 6; bốn khối 2 thành 8. Dãy luôn gộp trọn, không để lại khối nào.',
      `Bàn có 5 cột và 5 hàng. ${newTilesText(2, 1, CLASSIC_TABLE)} ${SCORE_TEXT}`,
      `${goalText(144)} Có nhiều số dẫn tới 144, chẳng hạn ba khối 48 hoặc hai khối 72, nhưng khối 128 thì không.`,
    ],
    goal: '144',
    sources: ['https://www.cesoid.com/2048/supermerging'],
    board: rectBoard(5, 5),
    recipes: [equalRun((value, parts) => value * parts.length)],
    target: 144,
    isValue: (value) => value % 2 === 0 && madeOf(LENGTHS)(value),
    face: ladderFace(productsOf(LENGTHS).filter((value) => value % 2 === 0)),
  }),
  makeSlideMode({
    id: 'two-three-five',
    group: 'merge',
    name: 'Đúng 2, 3 hoặc 5 khối',
    tagline: 'Dãy 4, 6 hay 7 khối bằng nhau thì đứng yên. Bàn 7×7.',
    rules: [
      SLIDE_TEXT,
      'Một dãy khối cùng số chạm nhau chỉ gộp khi dài đúng 2, 3 hoặc 5 khối, và gộp trọn thành một khối mang tổng của chúng. Dãy dài 4, 6 hoặc 7 khối giữ nguyên, nên đừng để dãy dài thêm một khối thừa.',
      `Bàn có 7 cột và 7 hàng. ${newTilesText(2, 1, ONLY_ONES)} ${SCORE_TEXT}`,
      goalText(180),
    ],
    goal: '180',
    sources: [COMPENDIUM],
    board: rectBoard(7, 7),
    resolve: exactRuns,
    table: ONLY_ONES,
    target: 180,
    isValue: madeOf(LENGTHS),
    face: ladderFace(productsOf(LENGTHS)),
  }),
  makeSlideMode({
    id: 'pairs-then-triples',
    group: 'merge',
    name: 'Lượt đôi, lượt ba',
    tagline: 'Lượt này gộp hai khối, lượt sau phải đủ ba khối.',
    rules: [
      SLIDE_TEXT,
      'Luật gộp đổi sau mỗi lượt. Lượt đầu tiên, thứ ba, thứ năm...: hai khối cùng số gộp thành gấp đôi. Lượt thứ hai, thứ tư, thứ sáu...: phải ba khối cùng số mới gộp, thành gấp ba. Lượt chỉ đẩy khối mà không gộp cũng tính.',
      'Cạnh bàn luôn ghi lượt này gộp mấy khối; lượt sau thì ngược lại.',
      `Bàn có 6 cột và 6 hàng. ${newTilesText(2, 1, ONES_AND_FEW)} ${SCORE_TEXT}`,
      'Gộp được khối 2592 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi không còn hướng nào vuốt được theo luật của lượt hiện tại, dù lượt sau có thể gộp.',
    ],
    goal: '2592',
    sources: [COMPENDIUM],
    board: rectBoard(6, 6),
    recipes: [(rest, turn) => equalTiles(isTripleTurn(turn.before) ? 3 : 2)(rest, turn)],
    table: ONES_AND_FEW,
    target: 2592,
    isValue: madeOf([2, 3]),
    face: ladderFace(productsOf([2, 3])),
    stats: (state) => [{ label: 'Lượt này gộp', value: isTripleTurn(state) ? 'ba khối' : 'hai khối' }],
  }),
];
