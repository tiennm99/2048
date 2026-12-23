import { rectBoard } from '../core/boards.js';
import { isCount } from '../core/checks.js';
import { numberFace, numberText } from '../core/face.js';
import { random, weighted } from '../core/rng.js';
import { goalText, LOSS_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { COMPENDIUM, SLIDE_TEXT } from './common.js';

/** @typedef {import('../core/turn.js').Tile} Tile */

/** A tile holds a set of powers of two; its value is their sum, so that bits are the numbers it holds. */
const MAX_SET = 2 ** 31 - 1;
const GOAL = 2048;

/**
 * Lists the numbers in a set.
 * @param {number} set Sum of different powers of two.
 * @returns {number[]} The powers in rising order.
 */
function numbersIn(set) {
  const numbers = [];
  for (let number = 1; number <= set; number *= 2) if ((set & number) !== 0) numbers.push(number);
  return numbers;
}

/**
 * Shows a set: one number like any other tile, several on a light tile.
 * @param {{ value: number }} tile Tile.
 * @returns {{ text: string, look: number, tone?: 'tool', label?: string }} Face.
 */
function setFace({ value }) {
  const numbers = numbersIn(value);
  const look = Math.log2(numbers[numbers.length - 1]);
  if (numbers.length === 1) return numberFace(value, look);
  const texts = numbers.map(numberText);
  return { text: texts.join('·'), look, tone: 'tool', label: texts.join(' hoặc ') };
}

const isSet = (/** @type {number} */ value) => isCount(value) && value > 0 && value <= MAX_SET;

/** Sets of new tiles and their weights; null stands for a set that grows with the largest number made. */
const WILD_TABLE = Object.freeze(
  /** @type {[number | null, number][]} */ ([
    [1, 35],
    [2, 15],
    [4, 10],
    [1 + 2, 12],
    [1 + 4, 8],
    [2 + 4, 8],
    [1 + 2 + 4, 8],
    [null, 4],
  ]),
);

/**
 * Slides one row of plain numbers that already stand against the wall.
 * @param {number[]} numbers Numbers from the wall end.
 * @returns {{ size: number, number: number }[]} Tiles after the slide with how many they come from.
 */
function slideNumbers(numbers) {
  const tiles = [];
  for (let index = 0; index < numbers.length; index += tiles[tiles.length - 1].size) {
    const isPair = numbers[index] === numbers[index + 1];
    tiles.push(isPair ? { size: 2, number: numbers[index] * 2 } : { size: 1, number: numbers[index] });
  }
  return tiles;
}

/**
 * Slides a line of undecided tiles: every combination of their numbers slides on its own, those
 * without a merge are dropped when another has one, and a tile then holds what the rest left there.
 * @type {import('../core/recipes.js').Resolver}
 */
function slideCombinations(slots) {
  const tiles = slots.filter((tile) => tile !== null);
  /** @type {number[][]} */
  let combinations = [[]];
  for (const { value } of tiles) combinations = combinations.flatMap((before) => numbersIn(value).map((number) => [...before, number]));
  const results = combinations.map(slideNumbers);
  const merging = results.filter((result) => result.length < tiles.length);
  const kept = merging.length > 0 ? merging : results;
  // The combination with the fewest merges tells how many tiles are left and where each comes from.
  const longest = kept.reduce((best, result) => (result.length > best.length ? result : best));
  let next = 0;
  return longest.map(({ size }, at) => {
    const parts = tiles.slice(next, next + size);
    next += size;
    const here = kept.flatMap((result) => result[at] ?? []);
    const make = here.reduce((set, { number }) => set | number, 0);
    const points = here.reduce((sum, tile) => sum + (tile.size === 2 ? tile.number : 0), 0);
    return size === 1 && points === 0 && make === parts[0].value ? { at, parts } : { at, parts, make, points };
  });
}

/** @type {import('../contract.js').Mode[]} Modes whose tiles hold several numbers at once. */
export default [
  makeSlideMode({
    id: 'wildcards',
    group: 'effect',
    name: 'Khối nhiều số',
    tagline: 'Một khối mang nhiều số, có số chung là gộp được.',
    rules: [
      SLIDE_TEXT,
      'Một khối có thể mang nhiều số cùng lúc, ví dụ 1·2·4. Hai khối gộp được khi có ít nhất một số chung. Khối mới chỉ giữ các số chung, mỗi số nhân đôi: 1·2·4 và 2·4 thành 4·8.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: 1 (35%), 2 (15%), 4 (10%), 1·2 (12%), 1·4 (8%), 2·4 (8%), 1·2·4 (8%).',
      '4% còn lại là một nhóm số ngẫu nhiên nhỏ hơn số lớn nhất từng gộp được, thường là các số nhỏ; khi chưa gộp được số nào trên 2 thì đó là khối 1.',
      'Mỗi lần gộp được cộng điểm bằng tổng các số trên khối mới.',
      `Gộp được khối chỉ mang đúng một số 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: '2048',
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    recipes: [
      ([a, b]) => {
        const shared = b ? a.value & b.value : 0;
        return shared > 0 && shared * 2 <= MAX_SET ? { take: 2, make: shared * 2 } : null;
      },
    ],
    fields: { peak: { start: () => 1, check: (value) => isCount(value) && value >= 1 && value < 31 } },
    value: ({ state }) =>
      weighted(state, WILD_TABLE) ?? Math.max(1, Math.round(2 ** (1 + random(state) * (state.peak - 1))) - 1),
    beforeSpawn({ state, made }) {
      state.peak = Math.max(state.peak, ...made.map(({ tiles: [{ value }] }) => Math.floor(Math.log2(value))));
    },
    target: GOAL,
    isValue: isSet,
    face: setFace,
  }),
  makeSlideMode({
    id: 'quantum-sets',
    group: 'effect',
    name: 'Khối lượng tử',
    tagline: 'Khối chưa quyết mình là số nào cho tới khi gộp.',
    rules: [
      'Một khối có thể mang nhiều số, như 2·4: nó là một trong các số đó nhưng chưa rõ số nào. Vuốt để đẩy mọi khối về một phía cho tới khi chạm mép hoặc chạm khối khác.',
      'Mỗi hàng được thử với mọi tổ hợp số có thể. Trong từng tổ hợp, hai khối cùng số chạm nhau gộp thành khối gấp đôi như 2048 thường, cặp ở gần mép đích gộp trước, khối vừa gộp không gộp thêm.',
      'Nếu có tổ hợp gộp được thì mọi tổ hợp không gộp bị loại. Mỗi khối sau đó mang tất cả các số còn có thể ở ô của nó. Ví dụ 2·4 chạm 2 thì phải là 2, gộp thành 4; 2·4 chạm 2·4 thành 4·8.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: 2 (70%), 4 (12%), 2·4 (12%) hoặc 2·8 (6%).',
      'Mỗi lần gộp trong mỗi tổ hợp còn lại được cộng điểm bằng số vừa tạo ra, nên hàng càng nhiều khả năng càng nhiều điểm.',
      goalText('có thể mang số 2048'),
    ],
    goal: '2048',
    sources: ['https://uhyohyo.net/quantum2048/'],
    board: rectBoard(4, 4),
    resolve: slideCombinations,
    table: [
      [2, 70],
      [4, 12],
      [2 + 4, 12],
      [2 + 8, 6],
    ],
    wins: (state) => state.tiles.some(({ value }) => (value & GOAL) !== 0),
    isValue: isSet,
    face: setFace,
  }),
];
