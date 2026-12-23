import { rectBoard } from '../core/boards.js';
import { numberFace, numberText } from '../core/face.js';
import { chance, pick, weighted } from '../core/rng.js';
import { goalText, LOSS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE } from '../core/turn.js';
import { COMPENDIUM, HARD_TEXT, isWhole, SLIDE_TEXT, wholeFace } from './common.js';

/** @typedef {import('../core/recipes.js').Placement} Placement */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */

const isUnset = (/** @type {unknown} */ tag) => tag === undefined;
const isMark = (/** @type {unknown} */ tag) => tag === undefined || tag === true;

/** Signs of the calculating mode with their texts and names. */
const SIGNS = {
  '+': { text: '+', label: 'dấu cộng' },
  '-': { text: '−', label: 'dấu trừ' },
  '*': { text: '×', label: 'dấu nhân' },
  '/': { text: '÷', label: 'dấu chia' },
};
/** @type {(keyof typeof SIGNS)[]} Signs drawn with equal chances. */
const SIGN_BAG = ['+', '+', '-', '*', '*', '/'];
const MANY_SIGNS = 3;
const CALCULATION_GOAL = 2048;
/** Calculations with larger results are not made, so that the sum of a full board stays exact. */
const MAX_RESULT = 2 ** 48;

/**
 * Calculates with two numbers, rounding down.
 * @param {number} first Number before the sign, the one farther from the wall.
 * @param {string} sign Sign.
 * @param {number} second Number after it.
 * @returns {import('../core/recipes.js').Made | null} The result, a broken tile for a division by 0, or null
 * when the result is too large.
 */
function calculate(first, sign, second) {
  if (sign === '/' && second === 0) return { value: 0, broken: true };
  const results = { '+': first + second, '-': first - second, '*': first * second, '/': Math.floor(first / second) };
  // Adding 0 turns -0, which a saved game would not keep, into 0.
  const result = results[/** @type {keyof typeof SIGNS} */ (sign)] + 0;
  return Math.abs(result) <= MAX_RESULT ? result : null;
}

/**
 * Resolves a line in which numbers and signs form calculations.
 * @type {import('../core/recipes.js').Resolver}
 */
function resolveCalculations(slots) {
  /** @type {{ parts: Tile[], make?: import('../core/recipes.js').Made }[]} */
  const kept = [];
  for (const tile of slots) {
    if (!tile) continue;
    // Only tiles not made in this slide can still merge.
    const [far, near] = [kept.at(-2), kept.at(-1)].map((one) => (one && one.make === undefined ? one.parts[0] : null));
    if (near && near.op === tile.op && near.value === tile.value) {
      kept.splice(-1, 1, { parts: [near, tile], make: near.op ? { value: 0, op: near.op } : near.value });
      continue;
    }
    const result = near?.op && far && !far.op && !tile.op ? calculate(tile.value, near.op, far.value) : null;
    if (result === null || !far || !near) kept.push({ parts: [tile] });
    else kept.splice(-2, 2, { parts: [far, near, tile], make: result });
  }
  return kept.map((placement, at) => ({ at, ...placement }));
}

/**
 * Makes the score the sum of the numbers on the board.
 * @param {Turn} turn Turn.
 */
function sumBoard(turn) {
  turn.state.score = turn.state.tiles.reduce((sum, { value }) => sum + value, 0);
}

/**
 * Finds whether a number is twice a power of three.
 * @param {number} value Whole number from 1 up.
 * @returns {boolean} True for 2, 6, 18...
 */
function isDoubledPower(value) {
  let rest = value / 2;
  while (rest % 3 === 0) rest /= 3;
  return rest === 1;
}

/**
 * Resolves a line in which signs multiply the numbers on both sides.
 * @type {import('../core/recipes.js').Resolver}
 */
function resolveProducts(slots) {
  /** @type {Tile[][]} Runs of signs, and single numbers. */
  const groups = [];
  for (const tile of slots) {
    if (!tile) continue;
    if (tile.times && groups.at(-1)?.[0].times) groups.at(-1)?.push(tile);
    else groups.push([tile]);
  }
  /** @type {Placement[]} */
  const placements = [];
  for (let index = 0; index < groups.length; ) {
    const [[a], [b] = [], [c] = []] = groups.slice(index);
    const at = placements.length;
    if (b?.times && c && [a, c].every(({ value }) => isDoubledPower(value)) && a.value * c.value <= Number.MAX_SAFE_INTEGER) {
      placements.push({ at, parts: groups.slice(index, index + 3).flat(), make: a.value * c.value, points: 0 });
      index += 3;
    } else if (b && isDoubledPower(Math.min(a.value, b.value)) && Math.max(a.value, b.value) === 2 * Math.min(a.value, b.value)) {
      placements.push({ at, parts: [a, b], make: a.value + b.value });
      index += 2;
    } else {
      const parts = groups[index];
      placements.push(parts.length > 1 ? { at, parts, make: TIMES, points: 0 } : { at, parts });
      index += 1;
    }
  }
  return placements;
}

/** A multiply sign; its value 1 never takes part in a merge of numbers. */
const TIMES = Object.freeze({ value: 1, times: true });
const HALVER = Object.freeze({ value: 1, halves: true });

/** @type {import('../contract.js').Mode[]} Modes with tiles that act on numbers. */
export default [
  makeSlideMode({
    id: 'operators',
    group: 'effect',
    name: 'Cộng trừ nhân chia',
    tagline: 'Khối số và khối dấu ghép thành phép tính.',
    rules: [
      SLIDE_TEXT,
      'Ba khối liền nhau gồm số, dấu, số được tính thành một khối. Số ở xa mép đích đứng trước dấu: vuốt trái hàng 4, −, 2 cho 2 − 4 = −2. Kết quả lẻ được làm tròn xuống, nên 2 ÷ 4 = 0.',
      'Hai khối giống hệt nhau, cùng số hoặc cùng dấu, chỉ còn lại một khối và không tăng số. Khối vừa gộp phải đợi lượt sau mới tính tiếp. Phép tính cho số lớn hơn 256T, tức 2 mũ 48, thì không được thực hiện.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: nửa số lần là số 2 (90%) hoặc 4 (10%), nửa còn lại là dấu, trong đó + và × ra nhiều gấp đôi − và ÷. Khi bàn có từ 4 dấu trở lên thì chỉ ra số.',
      'Điểm luôn bằng tổng các số đang có trên bàn.',
      `Tính ra 2048 trở lên là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván ngay khi một phép tính ra −2048 trở xuống hoặc chia cho 0. ${LOSS_TEXT}`,
    ],
    goal: 'Từ 2048 trở lên',
    sources: ['https://frankh.github.io/2048/js/game_manager.js'],
    board: rectBoard(4, 4),
    resolve: resolveCalculations,
    points: () => 0,
    start(turn) {
      turn.spawn(2);
      sumBoard(turn);
    },
    value({ state }) {
      const isFull = state.tiles.filter(({ op }) => op).length > MANY_SIGNS;
      if (isFull || chance(state, 0.5)) return weighted(state, CLASSIC_TABLE);
      return { value: 0, op: pick(state, SIGN_BAG) };
    },
    afterSpawn: sumBoard,
    wins: (_, turn) => turn.made.some(({ tiles }) => tiles[0].value >= CALCULATION_GOAL),
    ends: (state) => state.tiles.some(({ value, broken }) => broken || value <= -CALCULATION_GOAL),
    tags: {
      op: (op, { value }) => op === undefined || (Object.hasOwn(SIGNS, op) && value === 0),
      broken: isMark,
    },
    isValue: (value) => Number.isInteger(value) && Math.abs(value) <= MAX_RESULT,
    face({ value, op, broken }) {
      if (broken) return { text: '÷0', look: 0, tone: 'red', label: 'chia cho 0' };
      if (op) return { look: 0, tone: 'tool', ...SIGNS[/** @type {keyof typeof SIGNS} */ (op)] };
      return { ...numberFace(value), ...(value <= 0 && { tone: 'stone' }) };
    },
  }),
  makeSlideMode({
    id: 'times-tiles',
    group: 'effect',
    name: 'Khối nhân',
    tagline: 'Khối ×2 và ×4 nhân số của khối chạm vào nó.',
    rules: [
      SLIDE_TEXT,
      'Hai khối cùng số gộp thành một khối gấp đôi. Khối nhân chạm khối số thì nhân số đó lên. Hai khối nhân chạm nhau thành một khối nhân mạnh hơn: ×2 và ×4 thành ×8.',
      'Ván mới có sẵn một khối 2 và một khối ×2. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: 80% là số, gồm 2 (90%) hoặc 4 (10%); 20% là khối nhân, gồm ×2 (80%) hoặc ×4 (20%).',
      `${SCORE_TEXT} Tạo khối nhân mạnh hơn cũng được điểm như vậy.`,
      `Gộp được khối số từ 32K (32768) trở lên là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: 'Từ 32K trở lên',
    sources: ['https://github.com/Baiqiang/2048-advanced/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [
      ([a, b]) => {
        if (!b || (!a.times && !b.times && a.value !== b.value)) return null;
        if (!a.times && !b.times) return { take: 2, make: a.value * 2 };
        return { take: 2, make: { value: a.value * b.value, ...(a.times && b.times && { times: true }) } };
      },
    ],
    table: [
      [2, 72],
      [4, 8],
      [{ value: 2, times: true }, 16],
      [{ value: 4, times: true }, 4],
    ],
    start(turn) {
      turn.spawn(1, { value: () => 2 });
      turn.spawn(1, { value: () => ({ value: 2, times: true }) });
    },
    wins: (_, turn) => turn.made.some(({ tiles: [{ value, times }] }) => !times && value >= 32768),
    tags: { times: isMark },
    face: ({ value, times }) => ({
      ...numberFace(value),
      ...(times && { text: `×${numberText(value)}`, tone: 'tool', label: `nhân ${numberText(value)}` }),
    }),
  }),
  makeSlideMode({
    id: 'halving-tiles',
    group: 'effect',
    name: 'Khối chia đôi',
    tagline: 'Khối ÷2 làm số giảm một nửa, có khi xuống tới 1/2, 1/4.',
    rules: [
      SLIDE_TEXT,
      'Hai khối cùng số gộp thành một khối gấp đôi. Khối ÷2 chạm khối số thì số đó còn một nửa, có thể thành phân số như 1/2 hay 1/4. Hai khối ÷2 chạm nhau chỉ còn một khối ÷2.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: 2 (75%), 4 (12,5%) hoặc ÷2 (12,5%).',
      'Mỗi lần gộp được cộng điểm bằng số trên khối mới, kể cả khối vừa bị chia đôi. Gộp hai khối ÷2 không có điểm.',
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://github.com/hgentry/204div/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [
      ([a, b]) => {
        if (!b) return null;
        if (a.halves && b.halves) return { take: 2, make: HALVER, points: 0 };
        if (a.halves || b.halves) return { take: 2, make: (a.halves ? b : a).value / 2 };
        return a.value === b.value ? { take: 2, make: a.value * 2 } : null;
      },
    ],
    table: [
      [2, 75],
      [4, 12.5],
      [HALVER, 12.5],
    ],
    target: 2048,
    tags: { halves: isMark },
    isValue: (value) => value > 0 && Number.isInteger(Math.log2(value)),
    face({ value, halves }) {
      if (halves) return { text: '÷2', look: 0, tone: 'tool', label: 'chia đôi' };
      return { ...numberFace(value, Math.abs(Math.log2(value) - 1)), ...(value < 2 && { tone: 'stone' }) };
    },
  }),
  makeSlideMode({
    id: 'multiply-between',
    group: 'effect',
    name: 'Nhân qua dấu ×',
    tagline: 'Đặt dấu × giữa hai số để nhân chúng với nhau.',
    rules: [
      SLIDE_TEXT,
      'Các dấu × nằm liền nhau dồn thành một dấu, và dấu đó vẫn dùng được ngay trong lượt.',
      'Hai số thuộc dãy 2, 6, 18, 54... (nhân 3 mỗi bậc) có dấu × nằm giữa thì gộp thành tích của chúng: 2 × 6 = 12. Ngoài ra hai khối mà số này gấp đôi số kia, số nhỏ thuộc dãy trên, gộp thành tổng: 12 và 6 thành 18. Các cặp khác không gộp, tích quá 9 triệu tỉ cũng không.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: số 2 hoặc dấu × với khả năng như nhau.',
      'Chỉ gộp thành tổng mới được điểm, bằng số trên khối mới.',
      goalText('3188646 (ghi tắt là 3.1M)'),
    ],
    goal: '3188646',
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    resolve: resolveProducts,
    table: [
      [2, 1],
      [TIMES, 1],
    ],
    target: 2 * 3 ** 13,
    tags: { times: (tag, { value }) => (value === 1 ? tag === true : isUnset(tag)) },
    isValue: (value) => value === 1 || (isWhole(value) && (isDoubledPower(value) || isDoubledPower(value / 2))),
    face({ value, times }) {
      if (times) return { text: '×', look: 0, tone: 'tool', label: 'dấu nhân' };
      return numberFace(value, isDoubledPower(value) ? 2 * Math.log(value / 2) / Math.log(3) : 2 * Math.log(value / 4) / Math.log(3) + 1);
    },
  }),
  makeSlideMode({
    id: 'plus-one-tiles',
    group: 'effect',
    name: 'Khối cộng thêm',
    tagline: 'Khối +1 giúp chỉnh số cho khớp, mục tiêu là đúng 1321.',
    rules: [
      SLIDE_TEXT,
      'Hai khối cùng số gộp thành một khối gấp đôi. Khối cộng chạm khối số thì cộng thêm vào số đó: 4 và +1 thành 5. Hai khối cộng chạm nhau gộp thành một: +1 và +1 thành +2.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: số 1 (70%) hoặc khối +1 (30%).',
      `${SCORE_TEXT} Gộp hai khối cộng cũng được điểm như vậy.`,
      `Gộp được khối số đúng 1321 là thắng, sau đó bạn vẫn có thể chơi tiếp. ${HARD_TEXT} ${LOSS_TEXT}`,
    ],
    goal: '1321',
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    recipes: [
      ([a, b]) => {
        if (!b || (!a.plus && !b.plus && a.value !== b.value)) return null;
        return { take: 2, make: { value: a.value + b.value, ...(a.plus && b.plus && { plus: true }) } };
      },
    ],
    table: [
      [1, 70],
      [{ value: 1, plus: true }, 30],
    ],
    wins: (_, turn) => turn.made.some(({ tiles: [{ value, plus }] }) => !plus && value === 1321),
    tags: { plus: isMark },
    isValue: isWhole,
    face: ({ value, plus }) => ({
      ...wholeFace({ value }),
      ...(plus && { text: `+${numberText(value)}`, tone: 'tool', label: `cộng ${numberText(value)}` }),
    }),
  }),
];
