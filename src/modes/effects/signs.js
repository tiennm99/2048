import { rectBoard } from '../core/boards.js';
import { isCount } from '../core/checks.js';
import { anyOrder } from '../core/recipes.js';
import { goalText, LOSS_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { chance, pick } from '../core/rng.js';
import { COMPENDIUM, HARD_TEXT, signedFace, SLIDE_TEXT } from './common.js';

/** @typedef {import('../core/turn.js').SlideState} SlideState */

const COLOUR_TEXT = 'Khối dương màu đỏ, khối âm màu xanh.';
const GOALS = Object.freeze([64, -64]);
/** Chance that a new tile pulls the sum of the board away from 0, or up from exactly 0. */
const AWAY = 0.45;

const isSignedPower = (/** @type {number} */ value) => value !== 0 && Number.isInteger(Math.log2(Math.abs(value)));
const sumOf = (/** @type {SlideState} */ state) => state.tiles.reduce((sum, { value }) => sum + value, 0);
const absolute = (/** @type {{ tiles: { value: number }[] }} */ { tiles }) =>
  tiles.reduce((sum, { value }) => sum + Math.abs(value), 0);

/** @type {import('../contract.js').Mode[]} Modes with positive and negative tiles. */
export default [
  makeSlideMode({
    id: 'plus-minus-64',
    group: 'number',
    name: 'Âm và dương',
    tagline: 'Khối trái dấu triệt tiêu thành số 0 chắn đường.',
    rules: [
      SLIDE_TEXT,
      `Hai khối bằng nhau khi bỏ dấu thì gộp thành tổng của chúng: cùng dấu cho khối gấp đôi, trái dấu cho khối 0. Khối 0 ở lại trên bàn và chỉ gộp với khối 0 khác, thành một khối 0. ${COLOUR_TEXT}`,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, mang số 2 hoặc −2 với khả năng như nhau.',
      'Mỗi lần gộp được cộng điểm bằng số trên khối mới, bỏ dấu.',
      `Tạo được cả khối 64 lẫn khối −64 là thắng, không cần có cả hai cùng lúc. Sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: '64 và −64',
    sources: ['https://github.com/cuviper/pm64/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [anyOrder(2, ([a, b]) => (Math.abs(a) === Math.abs(b) ? a + b : null))],
    points: absolute,
    table: [
      [2, 1],
      [-2, 1],
    ],
    fields: {
      reached: {
        start: () => [],
        check: (value) => Array.isArray(value) && value.length === GOALS.filter((goal) => value.includes(goal)).length,
      },
    },
    beforeSpawn({ state, made }) {
      const values = made.flatMap(({ tiles }) => tiles.map(({ value }) => value));
      state.reached = GOALS.filter((goal) => state.reached.includes(goal) || values.includes(goal));
    },
    wins: (state) => state.reached.length === GOALS.length,
    isValue: (value) => value === 0 || (isSignedPower(value) && Math.abs(value) >= 2),
    face: (tile) => signedFace(tile),
    stats: ({ reached }) => [
      { label: 'Khối 64', value: reached.includes(64) ? 'đã có' : 'chưa' },
      { label: 'Khối −64', value: reached.includes(-64) ? 'đã có' : 'chưa' },
    ],
  }),
  makeSlideMode({
    id: 'two-worlds',
    group: 'number',
    name: 'Hai phe trái dấu',
    tagline: 'Hai phe chung bàn 6×6, thắng bằng khối −512.',
    rules: [
      SLIDE_TEXT,
      `Hai khối cùng số và cùng dấu gộp thành một khối gấp đôi. Khối trái dấu không bao giờ gộp, chỉ chắn đường nhau. ${COLOUR_TEXT}`,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: nửa số khối là dương, nửa là âm, mang số 2 (90%) hoặc 4 (10%).',
      'Gộp khối dương được cộng điểm bằng số trên khối mới, gộp khối âm bị trừ chừng đó. Điểm có thể xuống dưới 0.',
      goalText('−512'),
    ],
    goal: '−512',
    sources: ['https://github.com/hgentry/-512/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(6, 6),
    table: [
      [2, 45],
      [-2, 45],
      [4, 5],
      [-4, 5],
    ],
    target: -512,
    isValue: (value) => isSignedPower(value) && Math.abs(value) >= 2,
    face: (tile) => signedFace(tile),
  }),
  makeSlideMode({
    id: 'cancel-to-zero',
    group: 'goal',
    name: 'Dọn sạch bàn',
    tagline: 'Cho khối trái dấu triệt tiêu tới khi bàn không còn gì.',
    rules: [
      SLIDE_TEXT,
      `Hai khối cùng số và cùng dấu gộp thành một khối gấp đôi. Hai khối đối nhau, như 2 và −2, cùng biến mất; các khối còn lại dồn sát nhau, nhưng những khối vừa chạm nhau nhờ vậy phải đợi lượt sau mới gộp. ${COLOUR_TEXT}`,
      'Ván mới có sẵn 3 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới mang số 1 hoặc −1 hiện ở ô trống ngẫu nhiên. Nếu tổng các số trên bàn lớn hơn 0 thì −1 dễ ra hơn (55%), nếu không thì 1 dễ ra hơn (55%).',
      'Điểm là tổng các số trên bàn khi bỏ dấu: mỗi khối mới cộng 1, mỗi cặp triệt tiêu trừ đi số của cả hai khối. Điểm càng thấp càng gần chiến thắng.',
      `Bàn trống trơn, tức 0 điểm, là thắng và kết thúc ván. ${LOSS_TEXT}`,
    ],
    goal: 'Bàn trống',
    lowIsBest: true,
    sources: ['https://github.com/glyphobet/zero/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [anyOrder(2, ([a, b]) => (a === b ? a * 2 : a === -b ? [] : null))],
    points: ({ parts, tiles }) => (tiles.length === 0 ? -absolute({ tiles: parts }) : 0),
    start: 3,
    value({ state }) {
      const away = sumOf(state) > 0 ? 1 : -1;
      state.score += 1;
      return chance(state, AWAY) ? away : -away;
    },
    spawn: ({ state }) => (state.tiles.length === 0 ? 0 : 1),
    wins: (state) => state.tiles.length === 0,
    isValue: isSignedPower,
    face: (tile) => signedFace(tile, Math.log2(Math.abs(tile.value))),
    stats: (state) => [{ label: 'Tổng trên bàn', value: signedFace({ value: sumOf(state) }).text }],
  }),
  makeSlideMode({
    id: 'signed-count-10',
    group: 'number',
    name: 'Đếm hai phe tới 10',
    tagline: 'Hai khối bằng nhau cần thêm một khối trái dấu mới lên số.',
    rules: [
      SLIDE_TEXT,
      `Hai khối 1 gộp thành 2, hai khối −1 gộp thành −2. Từ số 2 trở lên, cần ba khối đứng liền nhau theo thứ tự bất kỳ: hai khối cùng số và một khối trái dấu có độ lớn kém 1. Tổng của chúng lên đúng một bậc: 2, 2, −1 thành 3; −3, −3, 2 thành −4. Nhóm ba được xét trước cặp. ${COLOUR_TEXT}`,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, mang số 1 hoặc −1 với khả năng như nhau.',
      'Mỗi lần gộp được cộng điểm bằng số trên khối mới, bỏ dấu.',
      `${goalText('10 hoặc −10')} ${HARD_TEXT}`,
    ],
    goal: '10 hoặc −10',
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    recipes: [
      anyOrder(3, (values) => {
        const [low, middle, high] = values;
        const [twin, other] = low === middle ? [low, high] : [high, low];
        return middle === twin && other === Math.sign(twin) - twin && other !== 0 ? twin * 2 + other : null;
      }),
      anyOrder(2, ([a, b]) => (a === b && Math.abs(a) === 1 ? a * 2 : null)),
    ],
    points: absolute,
    value: (turn) => pick(turn.state, [1, -1]),
    wins: (_, turn) => turn.made.some(({ tiles }) => Math.abs(tiles[0].value) === 10),
    isValue: (value) => value !== 0 && isCount(Math.abs(value)),
    face: (tile) => signedFace(tile, Math.abs(tile.value) - 1),
  }),
];
