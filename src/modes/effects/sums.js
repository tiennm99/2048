import { rectBoard } from '../core/boards.js';
import { ladderFace, numberFace } from '../core/face.js';
import { anyOrder, equalTiles } from '../core/recipes.js';
import { goalText, LOSS_TEXT, newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { COMPENDIUM, ENDLESS, HARD_TEXT, isWhole, SLIDE_TEXT, sumPair, wholeFace } from './common.js';

/** @typedef {import('../core/slide.js').SlideDefinition} SlideDefinition */

/** @type {[number, number][]} */
const ONES = [[1, 1]];

/**
 * Makes a mode whose tiles are whole numbers that merge into their sum under some condition.
 * @param {Omit<SlideDefinition, 'rules' | 'goal'> & { about: string[], table: [number, number][], ending?: string, goal?: string }} definition
 * Mode definition without its rules text; `about` says which tiles merge, `ending` replaces the usual last paragraph.
 * @returns {import('../contract.js').Mode} The mode.
 */
function sumMode({ about, table, target, ending = goalText(target ?? 0), goal = String(target), ...definition }) {
  return makeSlideMode({
    isValue: isWhole,
    face: wholeFace,
    ...definition,
    rules: [SLIDE_TEXT, ...about, newTilesText(2, 1, table), SCORE_TEXT, ending],
    goal,
    table,
    target,
  });
}

/** @type {(target: number) => string} */
const exactText = (target) =>
  `Gộp được khối đúng ${target} là thắng, sau đó bạn vẫn có thể chơi tiếp. Khối lớn hơn không tính. ${HARD_TEXT} ${LOSS_TEXT}`;

const greatestDivisor = (/** @type {number} */ a, /** @type {number} */ b) => {
  while (b > 0) [a, b] = [b, a % b];
  return a;
};

const HIGH_POWERS = 12;

/**
 * Finds whether a number is a perfect power.
 * @param {number} value Whole number from 2 up.
 * @param {number} from Smallest exponent that counts.
 * @returns {boolean} Whether it is x to the power y, with y at least `from`.
 */
function isPerfectPower(value, from) {
  for (let exponent = from; 2 ** exponent <= value; exponent += 1) {
    if (Math.round(value ** (1 / exponent)) ** exponent === value) return true;
  }
  return false;
}

const isHighPower = (/** @type {number} */ value) => isPerfectPower(value, 3);
/** @type {(count: number) => import('../core/recipes.js').Recipe} */
const perfectSum = (count) =>
  anyOrder(count, (values) => {
    const sum = values.reduce((total, value) => total + value, 0);
    return isPerfectPower(sum, 2) ? sum : null;
  });

const COINS = Object.freeze([1, 10, 100, 1000, 10000].flatMap((unit) => [unit, 2 * unit, 5 * unit]));
const TWO_STARTS = Object.freeze([0, 1, 75, ...Array.from({ length: 40 }, (_, step) => 105 + 30 * step)]);
/** @type {[number, number][]} */
const COIN_TABLE = [
  [1, 90],
  [5, 10],
];

/** @type {import('../contract.js').Mode[]} Modes with other conditions for a merge. */
export default [
  makeSlideMode({
    id: 'coins',
    group: 'number',
    name: 'Đổi tiền lẻ',
    tagline: 'Gộp xu thành tờ tiền lớn hơn, mục tiêu là 20€.',
    rules: [
      SLIDE_TEXT,
      'Khối là các mệnh giá 1, 2, 5, 10, 20, 50¢ rồi 1, 2, 5€ cho tới 500€; 1€ bằng 100¢. Tiền chỉ gộp khi có đúng mệnh giá bằng tổng của chúng, xét theo thứ tự sau.',
      'Ba khối 1–2–2 theo thứ tự bất kỳ thành 5. Ba khối 5–10–5 với 10 nằm giữa thành 20. Hai khối cùng mệnh giá thành khối gấp đôi, trừ các mệnh giá bắt đầu bằng 2 và tờ 500€. Các mệnh giá lớn hơn 10 lần, 100 lần... gộp y như vậy.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: 1¢ (90%) hoặc 5¢ (10%).',
      'Mỗi lần gộp được cộng điểm bằng giá trị khối mới tính theo xu.',
      goalText('20€'),
    ],
    goal: '20€',
    sources: ['https://github.com/jatekos101/20euros/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(5, 5),
    recipes: [
      anyOrder(3, ([one, ...twos]) => (twos.every((value) => value === 2 * one) && COINS.includes(5 * one) ? 5 * one : null)),
      ([a, b, c]) => {
        const isRow = c && a.value === c.value && b.value === 2 * a.value && COINS.includes(4 * a.value);
        return isRow ? { take: 3, make: 4 * a.value } : null;
      },
      equalTiles(2, (value) => (COINS.includes(2 * value) ? 2 * value : null)),
    ],
    table: COIN_TABLE,
    target: 2000,
    isValue: (value) => COINS.includes(value),
    face: ({ value }) => ({ text: value < 100 ? `${value}¢` : `${value / 100}€`, look: COINS.indexOf(value) }),
  }),
  makeSlideMode({
    id: 'two-starts-255',
    group: 'number',
    name: 'Hai lối vào một dãy',
    tagline: 'Số 0 và số 1 đi hai đường rồi gặp nhau ở 105.',
    rules: [
      SLIDE_TEXT,
      'Hai khối cùng số chạm nhau thì gộp: hai khối 0 thành 75, hai khối 1 thành 105, từ đó trở đi mỗi lần gộp tăng thêm 30. Dãy số là 75, 105, 135, 165, 195, 225, 255...',
      newTilesText(2, 1, [
        [0, 1],
        [1, 1],
      ]),
      SCORE_TEXT,
      goalText(255),
    ],
    goal: '255',
    sources: ['https://github.com/albogdano/2048/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [equalTiles(2, (value) => [75, 105][value] ?? value + 30)],
    table: [
      [0, 1],
      [1, 1],
    ],
    target: 255,
    isValue: (value) => TWO_STARTS.includes(value),
    face: ladderFace(TWO_STARTS),
  }),
  sumMode({
    id: 'no-carry',
    group: 'merge',
    name: 'Cộng không nhớ',
    tagline: 'Chỉ gộp hai số không trùng chữ số nhị phân nào.',
    about: [
      'Mỗi số là tổng của các lũy thừa của 2 khác nhau: 5 = 4 + 1, 6 = 4 + 2. Hai khối gộp thành tổng khi không có phần nào chung, như 5 và 2 hay 4 và 3; 5 và 6 thì không vì cùng có 4.',
      'Ngoài ra khối kém một lũy thừa của 2 đúng 1 (1, 3, 7, 15...) gộp được với khối 1: 1 và 1 thành 2, 7 và 1 thành 8. Các cặp cùng số khác không gộp.',
    ],
    sources: [COMPENDIUM],
    board: rectBoard(3, 3),
    recipes: [sumPair((a, b) => (a & b) === 0 || (a === 1 && (b & (b + 1)) === 0))],
    table: [
      [1, 95],
      [2, 5],
    ],
    target: 2048,
  }),
  sumMode({
    id: 'one-apart',
    group: 'merge',
    name: 'Bằng hoặc hơn kém 1',
    tagline: 'Gộp hai số bằng nhau hoặc liền kề, mục tiêu là đúng 1762.',
    about: ['Hai khối gộp thành tổng khi cùng số hoặc hơn kém nhau đúng 1, như 3 và 4 thành 7.'],
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    recipes: [sumPair((small, large) => large - small <= 1)],
    table: [
      [1, 90],
      [2, 10],
    ],
    target: 1762,
    ending: exactText(1762),
  }),
  sumMode({
    id: 'neighbour-ratios',
    group: 'merge',
    name: 'Tỉ lệ liền kề',
    tagline: 'Gộp hai số có tỉ lệ 1:1, 1:2, 2:3, 3:4..., mục tiêu là 1845.',
    about: [
      'Hai khối gộp thành tổng khi cùng số, hoặc khi rút gọn tỉ lệ của chúng được hai số liền nhau: 1:2, 2:3, 3:4... Ví dụ 4 và 6 rút gọn thành 2:3 nên gộp thành 10.',
    ],
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    recipes: [sumPair((small, large) => (large - small) % greatestDivisor(large, small) === 0 && large - small <= greatestDivisor(large, small))],
    table: ONES,
    target: 1845,
    ending: exactText(1845),
  }),
  sumMode({
    id: 'perfect-powers',
    group: 'goal',
    name: 'Sưu tầm lũy thừa',
    tagline: 'Gộp 2 đến 4 khối khi tổng là một lũy thừa.',
    about: [
      'Hai, ba hoặc bốn khối liền nhau gộp thành tổng khi tổng đó là bình phương, lập phương hoặc lũy thừa bậc cao hơn: 4, 8, 9, 16, 25, 27, 32... Nhóm bốn khối được xét trước, rồi đến ba, rồi đến hai.',
    ],
    goal: '12 lũy thừa bậc cao',
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    recipes: [perfectSum(4), perfectSum(3), perfectSum(2)],
    table: ONES,
    fields: {
      found: {
        start: () => [],
        check: (value) =>
          Array.isArray(value) &&
          value.every((number, index) => isWhole(number) && isHighPower(number) && (index === 0 || number > value[index - 1])),
      },
    },
    beforeSpawn({ state, made }) {
      const fresh = made.map(({ tiles: [{ value }] }) => value).filter(isHighPower);
      state.found = [...new Set([...state.found, ...fresh])].sort((a, b) => a - b);
    },
    wins: (state) => state.found.length >= HIGH_POWERS,
    ending: `Lập phương và lũy thừa bậc cao hơn (8, 16, 27, 32, 64, 81...) được ghi vào bộ sưu tầm, bình phương thường như 4 hay 9 thì không. Tạo đủ ${HIGH_POWERS} số khác nhau trong bộ là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    stats: ({ found }) => [{ label: 'Đã sưu tầm', value: `${found.length}/${HIGH_POWERS}` }],
    note: ({ found }) => (found.length > 0 ? `Đã có: ${found.join(', ')}.` : 'Chưa có số nào trong bộ sưu tầm.'),
  }),
  sumMode({
    id: 'square-ratio',
    group: 'merge',
    name: 'Bình phương chia hết',
    tagline: 'Bình phương số nhỏ chia hết cho số lớn thì gộp.',
    about: [
      'Hai khối gộp thành tổng khi cùng số, hoặc khi bình phương của số nhỏ chia hết cho số lớn. Ví dụ 6 và 9 gộp thành 15 vì 6 × 6 = 36 chia hết cho 9.',
    ],
    goal: ENDLESS,
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    recipes: [sumPair((small, large) => small ** 2 % large === 0)],
    table: ONES,
    ending: `Không có mục tiêu cố định: hãy chơi lâu nhất có thể. Nếu muốn thử sức, hãy tạo khối 1890, 2310 hoặc 2520. ${LOSS_TEXT}`,
  }),
  sumMode({
    id: 'double-or-triple',
    group: 'merge',
    name: 'Gấp đôi hoặc gấp ba',
    tagline: 'Chỉ gộp với khối gấp đôi hoặc gấp ba mình.',
    about: [
      'Một khối gộp với khối lớn gấp đôi hoặc gấp ba nó thành tổng: 2 và 4 thành 6, 2 và 6 thành 8. Hai khối cùng số không gộp, trừ hai khối 1 thành 2.',
    ],
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    recipes: [sumPair((small, large) => large === 2 * small || large === 3 * small || large === 1)],
    table: ONES,
    target: 3888,
  }),
  sumMode({
    id: 'catalyst-2047',
    group: 'merge',
    name: 'Hai khối và số 1',
    tagline: 'Hai khối cùng số cần thêm một khối 1 mới gộp được.',
    about: [
      'Ba khối liền nhau, theo thứ tự bất kỳ, gộp thành tổng khi có hai khối cùng số và một khối 1: ba khối 1 thành 3, rồi 3–3–1 thành 7, 7–7–1 thành 15... Không có cách gộp nào khác.',
    ],
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    recipes: [anyOrder(3, ([one, a, b]) => (one === 1 && a === b ? 2 * a + 1 : null))],
    table: [
      [1, 95],
      [3, 5],
    ],
    target: 2047,
    isValue: (value) => isWhole(value) && Number.isInteger(Math.log2(value + 1)),
    face: ({ value }) => numberFace(value, Math.log2(value + 1) - 1),
  }),
];
