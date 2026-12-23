import { rectBoard } from '../core/boards.js';
import { isPowerOfTwo } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { anyOrder } from '../core/recipes.js';
import { newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE } from '../core/turn.js';
import { isWhole, SLIDE_TEXT, sumPair } from './common.js';

/** @typedef {import('../core/turn.js').SlideState} SlideState */

const TOTAL = 2048;
const TOTAL_START = 8;
const TOTAL_SPAWN = 3;
/** Products stop here, the largest power of two whose merges still score exactly. */
const MAX_PRODUCT = 2 ** 52;
/** @type {[number, number][]} */
const FACTORS = [
  [2, 90],
  [0, 5],
  [1, 5],
];

const moveCount = (/** @type {SlideState} */ state) => ({ label: 'Số lượt', value: String(state.moves) });

/** @type {import('../contract.js').Mode[]} Modes in which any two tiles merge, so that they cannot be lost. */
export default [
  makeSlideMode({
    id: 'merge-anything',
    group: 'merge',
    name: 'Gộp mọi cặp',
    tagline: 'Hai khối nào chạm nhau cũng gộp, nhưng phải ra đúng 2048.',
    rules: [
      SLIDE_TEXT,
      'Hai khối bất kỳ chạm nhau theo hướng vuốt đều gộp thành tổng của chúng, dù khác số.',
      newTilesText(2, 1, CLASSIC_TABLE),
      SCORE_TEXT,
      'Gộp được khối đúng 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. Khối lớn hơn 2048 không tính. Bàn đầy vẫn luôn có cặp để gộp nên không bao giờ hết ván: hãy thử thắng với ít lượt nhất.',
    ],
    goal: '2048',
    sources: ['https://charliew123-code.github.io/2048/variants/mergeAny/main.js'],
    board: rectBoard(4, 4),
    recipes: [sumPair(() => true)],
    target: 2048,
    isValue: (value) => isWhole(value) && value % 2 === 0,
    stats: (state) => [moveCount(state)],
  }),
  makeSlideMode({
    id: 'total-2048',
    group: 'goal',
    name: 'Gom đủ 2048',
    tagline: 'Thư giãn: gom mọi khối trên bàn thành một khối 2048.',
    rules: [
      SLIDE_TEXT,
      'Hai khối bất kỳ chạm nhau theo hướng vuốt đều gộp thành tổng của chúng, dù khác số.',
      'Ván mới có sẵn 8 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, tối đa 3 khối mới hiện ở ô trống ngẫu nhiên. Điểm là tổng các số trên mọi khối đã hiện từ đầu ván, gộp khối không thêm điểm.',
      'Khối mới mang số 2 lúc đầu, rồi thêm 1 mỗi khi điểm tăng 50. Khối cuối cùng chỉ mang phần còn thiếu để điểm tròn 2048, sau đó không còn khối mới.',
      'Khi đã đủ 2048 điểm, gộp tất cả thành một khối 2048 là thắng và kết thúc ván. Bàn đầy vẫn luôn có cặp để gộp nên bạn không thể thua.',
    ],
    goal: '2048',
    sources: ['https://github.com/adamharte/2048-zen/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [sumPair(() => true)],
    points: () => 0,
    start: TOTAL_START,
    value({ state }) {
      const number = Math.min(2 + Math.floor(state.score / 50), TOTAL - state.score);
      state.score += number;
      return number;
    },
    spawn(turn) {
      for (let count = 0; count < TOTAL_SPAWN && turn.state.score < TOTAL; count += 1) turn.spawn();
    },
    target: TOTAL,
    ends: ({ score, tiles }) => score === TOTAL && tiles.length === 1,
    isValue: isWhole,
    stats: (state) => [{ label: 'Còn thiếu', value: String(TOTAL - state.score) }, moveCount(state)],
  }),
  makeSlideMode({
    id: 'multiply-anything',
    group: 'merge',
    name: 'Nhân mọi cặp',
    tagline: 'Hai khối chạm nhau thì nhân với nhau; coi chừng số 0.',
    rules: [
      SLIDE_TEXT,
      'Hai khối bất kỳ chạm nhau theo hướng vuốt đều gộp thành tích của chúng. Khối 0 biến khối nó chạm thành 0, khối 1 giữ nguyên số của khối kia. Tích lớn nhất là 4P (2 mũ 52), nhân thêm cũng không tăng nữa.',
      newTilesText(2, 1, FACTORS),
      SCORE_TEXT,
      'Gộp được khối đúng 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. Khối lớn hơn 2048 không tính. Bàn đầy vẫn luôn có cặp để gộp nên không bao giờ hết ván: hãy thử thắng với ít lượt nhất.',
    ],
    goal: '2048',
    sources: ['https://github.com/Arthur-Milchior/2048-variants'],
    board: rectBoard(4, 4),
    recipes: [anyOrder(2, ([a, b]) => Math.min(a * b, MAX_PRODUCT))],
    table: FACTORS,
    target: 2048,
    isValue: (value) => value === 0 || value === 1 || (isPowerOfTwo(value) && value <= MAX_PRODUCT),
    face: ({ value }) => (value === 0 ? { text: '0', look: 0, tone: 'stone' } : numberFace(value, Math.log2(value))),
    stats: (state) => [moveCount(state)],
  }),
];
