import { rectBoard } from '../core/boards.js';
import { isCount } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { anyOrder, equalRun } from '../core/recipes.js';
import { LOSS_TEXT, newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { COMPENDIUM, ENDLESS, HARD_TEXT, isWhole, SLIDE_TEXT, sumPair, wholeFace } from './common.js';

/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Turn} Turn */

/** @type {[number, number][]} */
const ONES = [[1, 1]];

/** How each ratio reads in the rules. */
const RATIO_TEXTS = {
  '1:1': 'hai khối cùng số',
  '1:2': 'hai khối mà số này gấp đôi số kia (1:2)',
  '1:3': 'hai khối mà số này gấp ba số kia (1:3)',
  '1:4': 'hai khối mà số này gấp bốn số kia (1:4)',
  '2:3': 'hai khối có tỉ lệ 2:3, như 4 và 6',
  '3:4': 'hai khối có tỉ lệ 3:4, như 6 và 8',
};

/**
 * Makes a mode in which the swipe decides which tiles merge.
 * @param {Pick<import('../contract.js').Mode, 'id' | 'name' | 'tagline'> & { target: number, isHard?: boolean,
 *   ratios: Record<'right' | 'down' | 'left' | 'up', keyof typeof RATIO_TEXTS> }} options
 * Description, goal, whether the rules warn that it is hard, and the ratio of the tiles that merge in each direction.
 * @returns {import('../contract.js').Mode} The mode.
 */
function directionMode({ ratios, target, isHard = false, ...description }) {
  const parts = Object.fromEntries(Object.entries(ratios).map(([dir, ratio]) => [dir, ratio.split(':').map(Number)]));
  return makeSlideMode({
    ...description,
    group: 'merge',
    rules: [
      SLIDE_TEXT,
      `Cặp nào gộp được là do hướng vuốt quyết định. Vuốt phải gộp ${RATIO_TEXTS[ratios.right]}. Vuốt xuống gộp ${RATIO_TEXTS[ratios.down]}. Vuốt trái gộp ${RATIO_TEXTS[ratios.left]}. Vuốt lên gộp ${RATIO_TEXTS[ratios.up]}. Khối mới là tổng của hai khối, thứ tự trước sau không quan trọng.`,
      newTilesText(2, 1, ONES),
      SCORE_TEXT,
      `Gộp được khối đúng ${target} là thắng, sau đó bạn vẫn có thể chơi tiếp. ${isHard ? `${HARD_TEXT} ` : ''}${LOSS_TEXT}`,
    ],
    goal: String(target),
    sources: [COMPENDIUM],
    board: rectBoard(6, 6),
    recipes: [
      anyOrder(2, ([small, large], _, { dir }) => {
        const [low, high] = parts[dir ?? ''];
        return small * high === large * low ? small + large : null;
      }),
    ],
    table: ONES,
    target,
    isValue: isWhole,
    face: wholeFace,
    stats: () => [
      { label: 'Phải', value: ratios.right },
      { label: 'Xuống', value: ratios.down },
      { label: 'Trái', value: ratios.left },
      { label: 'Lên', value: ratios.up },
    ],
  });
}

const RATIO_STEP = 4;
const FIRST_GOAL = 6;
const LAST_GOAL = 378;
const FIRST_MODULUS = 3;
const LAST_MODULUS = 27;
/** @type {[number, number][]} */
const TRIANGLE_TABLE = [
  [1, 90],
  [3, 10],
];

/** @type {(state: SlideState) => number} The ratio number grows after every few moves. */
const mergeNumber = ({ moves }) => 1 + Math.floor(moves / RATIO_STEP);

/** @type {(place: number) => number} The sum of the whole numbers from 1 to this one. */
const triangular = (place) => (place * (place + 1)) / 2;
/** @type {(value: number) => number} Which triangular number this is; not whole for others. */
const trianglePlace = (value) => (Math.sqrt(8 * value + 1) - 1) / 2;
const isTriangular = (/** @type {number} */ value) => Number.isInteger(trianglePlace(value));
/** @type {(count: number) => import('../core/recipes.js').Recipe} */
const triangularSum = (count) =>
  anyOrder(count, (values) => {
    const sum = values.reduce((total, value) => total + value, 0);
    return isTriangular(sum) ? sum : null;
  });
const hasOvershot = (/** @type {SlideState} */ { goal, tiles }) => tiles.some(({ value }) => value > goal);

/** @type {import('../contract.js').Mode[]} Modes whose rules change with the swipe or during the game. */
export default [
  directionMode({
    id: 'direction-rules',
    name: 'Mỗi hướng một luật',
    tagline: 'Phải, xuống gộp số bằng nhau; trái, lên gộp số gấp đôi.',
    ratios: { right: '1:1', down: '1:1', left: '1:2', up: '1:2' },
    target: 1944,
  }),
  directionMode({
    id: 'direction-rules-medium',
    name: 'Mỗi hướng một luật, vừa',
    tagline: 'Bốn hướng vuốt gộp bốn tỉ lệ khác nhau.',
    ratios: { right: '1:1', down: '1:2', left: '1:3', up: '2:3' },
    target: 2160,
  }),
  directionMode({
    id: 'direction-rules-hard',
    name: 'Mỗi hướng một luật, khó',
    tagline: 'Bốn hướng, bốn tỉ lệ, có cả 1:4 và 3:4.',
    ratios: { right: '1:1', down: '1:2', left: '1:4', up: '3:4' },
    target: 2100,
    isHard: true,
  }),
  makeSlideMode({
    id: 'changing-ratio',
    group: 'merge',
    name: 'Tỉ lệ đổi dần',
    tagline: 'Cứ 4 lượt, các cặp được phép gộp lại thay đổi.',
    rules: [
      SLIDE_TEXT,
      'Bàn có số gộp N, bắt đầu từ 1 và tăng thêm 1 sau mỗi 4 lượt. Hai khối gộp thành tổng khi số lớn gấp số nhỏ một số nguyên lần và N chia hết cho số lần đó. N = 1 chỉ gộp hai khối cùng số; N = 6 gộp được các cặp gấp 1, 2, 3 hoặc 6 lần.',
      newTilesText(2, 1, ONES),
      'Mỗi lần gộp được cộng điểm bằng số lần gấp nhau của hai khối: gộp hai khối bằng nhau được 1 điểm, gấp ba được 3 điểm.',
      `Không có mục tiêu cố định: hãy chơi lâu nhất có thể. ${LOSS_TEXT} Việc này được xét với N của lượt sắp tới.`,
    ],
    goal: ENDLESS,
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    recipes: [
      (rest, turn) => sumPair((small, large) => large % small === 0 && mergeNumber(turn.before) % (large / small) === 0)(rest, turn),
    ],
    points: ({ parts: [a, b] }) => Math.max(a.value, b.value) / Math.min(a.value, b.value),
    table: ONES,
    isValue: isWhole,
    face: wholeFace,
    stats: (state) => [
      { label: 'Số gộp N', value: String(mergeNumber(state)) },
      { label: 'Tăng sau', value: `${RATIO_STEP - (state.moves % RATIO_STEP)} lượt` },
    ],
  }),
  makeSlideMode({
    id: 'triangular-goals',
    group: 'goal',
    name: 'Đích tam giác',
    tagline: 'Làm đúng số đích rồi sang đích mới; vượt đích là thua.',
    rules: [
      SLIDE_TEXT,
      'Số tam giác là tổng 1 + 2 + 3 + ...: 1, 3, 6, 10, 15, 21, 28... Ba khối liền nhau, hoặc nếu không được thì hai khối liền nhau, gộp thành tổng khi tổng đó là số tam giác.',
      'Đích đầu tiên là 6. Khối vừa gộp đúng bằng đích sẽ biến mất, ô của nó bỏ trống, và đích chuyển sang số tam giác kế tiếp. Gộp ra khối lớn hơn đích là hết ván ngay.',
      newTilesText(2, 1, TRIANGLE_TABLE),
      SCORE_TEXT,
      `Gộp được khối ${LAST_GOAL} khi đích là ${LAST_GOAL} là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: String(LAST_GOAL),
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    recipes: [triangularSum(3), triangularSum(2)],
    table: TRIANGLE_TABLE,
    fields: { goal: { start: () => FIRST_GOAL, check: (value) => isCount(value) && value >= FIRST_GOAL && isTriangular(value) } },
    beforeSpawn(turn) {
      for (const tile of turn.state.tiles) if (tile.value === turn.state.goal) turn.remove(tile);
    },
    spawn: ({ state }) => (hasOvershot(state) ? 0 : 1),
    afterSpawn({ state, made }) {
      const isReached = made.some(({ tiles: [{ value }] }) => value === state.goal);
      if (isReached && !hasOvershot(state)) state.goal = triangular(trianglePlace(state.goal) + 1);
    },
    ends: hasOvershot,
    // Making the last goal too early is an overshoot, not a win.
    wins: (state, { made }) => !hasOvershot(state) && made.some(({ tiles: [{ value }] }) => value === LAST_GOAL),
    isValue: (value) => isWhole(value) && isTriangular(value),
    face: ({ value }) => numberFace(value, trianglePlace(value) - 1),
    stats: ({ goal }) => [{ label: 'Đích', value: String(goal) }],
  }),
  makeSlideMode({
    id: 'modular-27',
    group: 'number',
    name: 'Gộp lấy số dư',
    tagline: 'Cộng cả dãy khối cùng số rồi lấy số dư; dư 1 là ăn điểm.',
    rules: [
      SLIDE_TEXT,
      'Bàn có số chia M, bắt đầu từ 3. Cả dãy từ hai khối cùng số trở lên, dài bao nhiêu cũng được, cộng lại rồi chia cho M và gộp thành số dư. Ví dụ M = 5: ba khối 2 là 6, dư 1; hai khối 4 là 8, dư 3.',
      'Sau khi trượt, mọi khối 1 biến mất và ô của chúng bỏ trống. Lượt nào tạo được khối 1 thì M tăng thêm 2.',
      newTilesText(2, 1, [[2, 1]]),
      'Mỗi khối 1 tạo được cộng 1 điểm, các lần gộp khác không có điểm.',
      `Đưa số chia M lên ${LAST_MODULUS} là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: `M = ${LAST_MODULUS}`,
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    recipes: [equalRun((value, parts, { state }) => (value * parts.length) % state.modulus)],
    points: ({ tiles: [{ value }] }) => (value === 1 ? 1 : 0),
    table: [[2, 1]],
    fields: {
      modulus: { start: () => FIRST_MODULUS, check: (value) => isCount(value) && value >= FIRST_MODULUS && value % 2 === 1 },
    },
    beforeSpawn(turn) {
      const ones = turn.state.tiles.filter(({ value }) => value === 1);
      for (const tile of ones) turn.remove(tile);
      if (ones.length > 0) turn.state.modulus += 2;
    },
    wins: (state) => state.modulus >= LAST_MODULUS,
    isValue: isCount,
    face: ({ value }) => (value === 0 ? { text: '0', look: 0, tone: 'stone' } : { text: String(value), look: value - 1 }),
    stats: ({ modulus }) => [{ label: 'Số chia M', value: String(modulus) }],
  }),
];
