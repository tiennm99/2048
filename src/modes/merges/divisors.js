import { rectBoard } from '../core/boards.js';
import { isCount } from '../core/checks.js';
import { ladderFace, numberFace } from '../core/face.js';
import { anyOrder } from '../core/recipes.js';
import { pick, random } from '../core/rng.js';
import { LOSS_TEXT, newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { SLIDE_TEXT, TRIPLES_FIRST_TEXT } from './sum-mode.js';

/** @typedef {import('../core/turn.js').SlideState} SlideState */

const ENDLESS = 'Không giới hạn';
const DIVE = 'https://alexfink.github.io/dive/js/game_manager.js';

/**
 * @param {number} value A whole number from 2 up.
 * @returns {number} Its smallest divisor above 1.
 */
function smallestPrimeOf(value) {
  for (let divisor = 2; divisor * divisor <= value; divisor += 1) if (value % divisor === 0) return divisor;
  return value;
}

const isPrime = (/** @type {number} */ value) => isCount(value) && value >= 2 && smallestPrimeOf(value) === value;
/** Far above what a game can reach, and low enough to look for the next prime at once. */
const PRIME_LIMIT = 1e9;
const isPrimeTile = (/** @type {number} */ value) => value <= PRIME_LIMIT && isPrime(value);
/** Colours of prime tiles, in rising order. */
const PRIMES = Array.from({ length: 1000 }, (_, value) => value).filter(isPrime);
const highest = (/** @type {SlideState} */ state) => Math.max(...state.tiles.map((tile) => tile.value));

/**
 * @param {SlideState} state State before a swipe.
 * @returns {number} The largest sum that may be made: the smallest prime above the highest tile.
 */
function capOf(state) {
  let cap = highest(state) + 1;
  while (!isPrime(cap)) cap += 1;
  return cap;
}

/** @type {(values: number[], parts: unknown, turn: import('../core/turn.js').Turn) => number | null} */
function primeSum(values, _parts, turn) {
  const sum = values.reduce((total, value) => total + value, 0);
  return isPrimeTile(sum) && sum <= capOf(turn.before) ? sum : null;
}

/**
 * Divides a number by seeds, in the order that leaves the least.
 * @param {number} number Number.
 * @param {number[]} seeds Numbers from 2 up.
 * @returns {number} What is left; 1 when the seeds divide it fully.
 */
function leftOver(number, seeds) {
  const [seed, ...others] = seeds;
  if (seed === undefined) return number;
  let least = leftOver(number, others);
  for (let rest = number / seed; Number.isInteger(rest); rest /= seed) least = Math.min(least, leftOver(rest, others));
  return least;
}

const isSeedUsed = (/** @type {number} */ seed, /** @type {{ value: number }[]} */ tiles) =>
  tiles.some((tile) => tile.value % seed === 0);
const isDivisorTile = (/** @type {number} */ value) => isCount(value) && value >= 2;
const DIVISOR_TEXT =
  'Hai khối gộp khi số này chia hết cho số kia, và khối mới mang tổng của chúng: 2 với 6 thành 8, 3 với 3 thành 6. Còn 4 với 6 thì không gộp.';
/** Definition shared by the two modes with divisors. */
const DIVISORS = {
  group: /** @type {const} */ ('merge'),
  goal: ENDLESS,
  sources: [DIVE],
  board: rectBoard(4, 4),
  recipes: [anyOrder(2, ([small, large]) => (large % small === 0 ? small + large : null))],
  points: (/** @type {{ parts: { value: number }[] }} */ { parts }) => Math.min(...parts.map((part) => part.value)),
  isValue: isDivisorTile,
  // Neighbouring numbers behave differently here, so each gets a colour of its own.
  face: (/** @type {{ value: number }} */ { value }) => numberFace(value, value - 2),
};
const DIVISOR_POINTS_TEXT = 'Mỗi lần gộp được cộng điểm bằng số nhỏ hơn trong hai khối.';
/** @type {readonly (readonly [number, number])[]} */
const FOUR_PRIMES = [
  [2, 1],
  [3, 1],
  [5, 1],
  [7, 1],
];

const LARGEST = 49;
const COMPOSITES = Array.from({ length: LARGEST - 3 }, (_, index) => index + 4).filter((value) => !isPrime(value));
/** @type {(a: number, b: number) => number} */
const commonDivisor = (a, b) => (b === 0 ? a : commonDivisor(b, a % b));

/**
 * @param {number} value A whole number from 1 up.
 * @returns {number[]} Its prime divisors, each once, in rising order.
 */
function primesOf(value) {
  if (value === 1) return [];
  const prime = smallestPrimeOf(value);
  let rest = value;
  while (rest % prime === 0) rest /= prime;
  return [prime, ...primesOf(rest)];
}
const signOf = (/** @type {number} */ value) => primesOf(value).join('·');
/** Tiles with the same prime divisors share a colour; such tiles always merge. */
const SIGNS = [...new Set(Array.from({ length: LARGEST }, (_, index) => signOf(index + 1)))];

const GOAL_LIMIT = 2047;
/** @type {readonly (readonly [number, number])[]} Rounding a number between 0 and 10 gives the two ends half as often. */
const ZERO_TO_TEN = Array.from({ length: 11 }, (_, value) => /** @type {const} */ ([value, value % 10 === 0 ? 5 : 10]));

/** @type {import('../contract.js').Mode[]} Whether tiles merge depends on their divisors or their distance. */
export default [
  makeSlideMode({
    id: 'prime-sums',
    group: 'number',
    name: 'Tổng nguyên tố',
    tagline: 'Hai hoặc ba khối gộp khi tổng của chúng là số nguyên tố.',
    rules: [
      SLIDE_TEXT,
      `Mọi khối đều là số nguyên tố. Hai hoặc ba khối chạm nhau gộp thành tổng của chúng nếu tổng cũng là số nguyên tố: 2 với 3 thành 5; 2, 2 và 3 thành 7. ${TRIPLES_FIRST_TEXT}`,
      'Mỗi lượt có một mức trần: số nguyên tố kế tiếp sau khối lớn nhất lúc bạn vuốt. Tổng vượt trần thì không gộp, nên khối lớn nhất chỉ lên được từng số nguyên tố một.',
      `${newTilesText(2, 1, [
        [2, 70],
        [3, 30],
      ])} ${SCORE_TEXT}`,
      `Không có mục tiêu cố định: hãy tạo số nguyên tố lớn nhất có thể. ${LOSS_TEXT}`,
    ],
    goal: ENDLESS,
    sources: ['https://github.com/Guillhermm/primes'],
    board: rectBoard(4, 4),
    recipes: [anyOrder(3, primeSum), anyOrder(2, primeSum)],
    table: [
      [2, 70],
      [3, 30],
    ],
    isValue: isPrimeTile,
    face: ladderFace(PRIMES),
    stats: (state) => [
      { label: 'Khối lớn nhất', value: String(highest(state)) },
      { label: 'Trần lượt này', value: String(capOf(state)) },
    ],
  }),
  makeSlideMode({
    ...DIVISORS,
    id: 'divisors-evolving',
    name: 'Ước số biến hóa',
    tagline: 'Số chia hết cho nhau thì gộp, và khối mới đổi theo bàn chơi.',
    rules: [
      SLIDE_TEXT,
      DIVISOR_TEXT,
      'Khối mới lấy ngẫu nhiên từ các số mầm với khả năng như nhau, và bạn luôn thấy các số mầm ở cạnh bàn. Lúc đầu chỉ có mầm 2. Ván mới có sẵn 2 khối, sau mỗi lượt có khối di chuyển hoặc gộp thì thêm 1 khối ở ô trống ngẫu nhiên.',
      'Khi gộp ra một số, số đó được chia cho các mầm đang có tới khi không chia được nữa, theo cách còn lại ít nhất. Phần còn lại lớn hơn 1 trở thành mầm mới: tạo ra 6 khi chỉ có mầm 2 thì 3 thành mầm.',
      `${DIVISOR_POINTS_TEXT} Mầm nào không còn chia hết khối nào trên bàn sẽ bị loại, và bạn được cộng điểm bằng mầm đó.`,
      `Không có mục tiêu cố định: hãy giành nhiều điểm nhất có thể. ${LOSS_TEXT}`,
    ],
    value: ({ state }) => pick(state, state.seeds),
    fields: {
      seeds: {
        start: () => [2],
        check: (seeds) =>
          Array.isArray(seeds) && seeds.length > 0 && seeds.every(isDivisorTile) && new Set(seeds).size === seeds.length,
      },
    },
    // Every move drops the unused seeds. A board on which no seed is used would have nothing left to draw.
    isSettled: (state) => state.seeds.every((/** @type {number} */ seed) => isSeedUsed(seed, state.tiles)),
    beforeSpawn(turn) {
      const { seeds, tiles } = turn.state;
      const grown = turn.made.map((merge) => leftOver(merge.tiles[0].value, seeds)).filter((rest) => rest > 1);
      const all = [...new Set([...seeds, ...grown])];
      turn.state.seeds = all.filter((seed) => isSeedUsed(seed, tiles));
      const lost = all.filter((seed) => !isSeedUsed(seed, tiles)).reduce((sum, seed) => sum + seed, 0);
      turn.gain(tiles[0].cell, lost);
    },
    stats: (state) => [{ label: 'Mầm', value: state.seeds.join(', ') }],
  }),
  makeSlideMode({
    ...DIVISORS,
    id: 'divisors-fixed',
    name: 'Ước số 2, 3, 5, 7',
    tagline: 'Số chia hết cho nhau thì gộp, khối mới là 2, 3, 5 hoặc 7.',
    rules: [
      SLIDE_TEXT,
      DIVISOR_TEXT,
      `${newTilesText(2, 1, FOUR_PRIMES)} ${DIVISOR_POINTS_TEXT}`,
      `Không có mục tiêu cố định: hãy giành nhiều điểm nhất có thể. ${LOSS_TEXT}`,
    ],
    table: FOUR_PRIMES,
  }),
  makeSlideMode({
    id: 'common-factor',
    group: 'merge',
    name: 'Ước chung lớn nhất',
    tagline: 'Gộp xong số nhỏ đi, vì chỉ còn lại ước chung.',
    rules: [
      SLIDE_TEXT,
      'Hai khối gộp khi bằng nhau hoặc có ước chung lớn hơn 1. Khối mới mang ước chung lớn nhất, nên số thường nhỏ đi: 12 với 18 thành 6, 25 với 35 thành 5, 9 với 9 vẫn là 9. Khối 1 chỉ gộp với khối 1.',
      'Góc khối ghi các ước nguyên tố của nó. Hai khối gộp được khi có chung ít nhất một ước nguyên tố. Các khối cùng màu và hoa văn có cùng các ước nguyên tố nên luôn gộp được.',
      `Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, một khối mới hiện ở ô trống ngẫu nhiên: 2% là số 1, còn lại là một hợp số từ 4 tới ${LARGEST} với khả năng như nhau.`,
      `${SCORE_TEXT} Không có mục tiêu cố định: hãy giành nhiều điểm nhất có thể. ${LOSS_TEXT}`,
    ],
    goal: ENDLESS,
    sources: ['https://github.com/dweymouth/divideit/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [
      anyOrder(2, ([small, large]) => {
        const divisor = commonDivisor(large, small);
        return divisor > 1 || small === large ? divisor : null;
      }),
    ],
    table: [[1, 2], ...COMPOSITES.map((value) => /** @type {const} */ ([value, 98 / COMPOSITES.length]))],
    isValue: (value) => isCount(value) && value >= 1 && value <= LARGEST,
    face: ({ value }) => ({ ...numberFace(value, SIGNS.indexOf(signOf(value))), note: signOf(value) }),
  }),
  makeSlideMode({
    id: 'near-miss',
    group: 'merge',
    name: 'Gần bằng là được',
    tagline: 'Hai số xấp xỉ nhau cũng gộp, nhưng số đích phải trúng tuyệt đối.',
    rules: [
      SLIDE_TEXT,
      'Hai khối gộp thành tổng của chúng khi chênh nhau ít hơn một nửa số lớn: 3 với 4 thành 7, 9 với 5 thành 14, còn 2 với 4 thì không. Hai số chênh nhau 1 hoặc bằng nhau luôn gộp được, kể cả 0 với 1.',
      `Mỗi ván bốc thăm một số đích từ 0 tới ${GOAL_LIMIT}, ghi ở cạnh bàn. Hai khối có tổng đúng bằng số đích luôn gộp được, dù chênh nhau bao nhiêu.`,
      `Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, mang một số từ 0 tới 10; số 0 và số 10 hiếm gấp đôi các số khác. ${SCORE_TEXT}`,
      `Gộp ra đúng số đích là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: 'Số bốc thăm mỗi ván',
    sources: ['https://github.com/catbert/2047/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [
      anyOrder(2, ([small, large], _parts, { state }) =>
        large - small < Math.max(1.1, large / 2) || small + large === state.goal ? small + large : null,
      ),
    ],
    table: ZERO_TO_TEN,
    fields: {
      goal: {
        start: (holder) => Math.round(random(holder) * GOAL_LIMIT),
        check: (goal) => isCount(goal) && goal <= GOAL_LIMIT,
      },
    },
    wins: (state, turn) => turn.made.some(({ tiles }) => tiles[0].value === state.goal),
    isValue: isCount,
    // Two steps for each doubling: tiles of near colours are the ones close enough to merge.
    face: ({ value }) => numberFace(value, 2 * Math.log2(Math.max(1, value))),
    stats: (state) => [{ label: 'Số đích', value: String(state.goal) }],
  }),
];
