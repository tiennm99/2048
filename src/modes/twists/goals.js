import { neighbours, rectBoard } from '../core/boards.js';
import { isCount, isPowerOfTwo } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { weighted } from '../core/rng.js';
import { goalText, LOSS_TEXT, oddsText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TEXT, SQUARE, VARIANTS } from './common.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Turn} Turn */

const NEAR = neighbours(SQUARE);

/** Tile that loses the game of avoiding it. */
const FORBIDDEN = 128;
/** @type {(state: SlideState) => boolean} */
const hasForbidden = ({ tiles }) => tiles.some(({ value }) => value >= FORBIDDEN);

const LOCK_SCORE = 512;

/** @type {readonly (readonly [number, number])[]} */
const CHAIN_TABLE = [
  [1, 90],
  [2, 10],
];
/** Tiles that have to be on the board together, one for every cell. */
const CHAIN_LENGTH = 9;

/**
 * Counts the different numbers on the board.
 * @param {SlideState} state State.
 * @returns {number} How many.
 */
const kindsOf = ({ tiles }) => new Set(tiles.map(({ value }) => value)).size;

/** @type {(state: SlideState) => boolean} Whether the board holds 1 to 256, each once. */
const isChain = (state) => kindsOf(state) === CHAIN_LENGTH && state.tiles.every(({ value }) => value < 2 ** CHAIN_LENGTH);

/**
 * Chooses a cell beside a 2: each empty cell counts once for every 2 next to it.
 * @param {Turn} turn Turn.
 * @param {CellId[]} empty Empty cells.
 * @returns {CellId} The cell; any empty one when none is beside a 2.
 */
function besideTwos(turn, empty) {
  const table = empty.map((cell) => /** @type {const} */ ([cell, (NEAR.get(cell) ?? []).filter((other) => turn.tileAt(other)?.value === 2).length]));
  return weighted(turn.state, table.some(([, weight]) => weight > 0) ? table : empty.map((cell) => /** @type {const} */ ([cell, 1])));
}

/** @type {import('../contract.js').Mode[]} Modes with another goal, another end or something to remember. */
export default [
  makeSlideMode({
    id: 'dead-tile',
    group: 'effect',
    name: 'Một khối chết',
    tagline: 'Một khối ✕ trượt theo nhưng không bao giờ gộp.',
    rules: [
      PAIRS_TEXT,
      'Ván mới có thêm một khối ✕ ở ô ngẫu nhiên. Nó trượt như mọi khối nhưng không bao giờ gộp hay biến mất, nên cả ván bạn chỉ còn 15 ô để dùng.',
      CLASSIC_TEXT,
      `${goalText(2048)} Thiếu một ô nên mục tiêu này rất khó.`,
    ],
    goal: '2048',
    sources: [
      'https://apps.apple.com/us/app/2048-super-plus/id885319274',
      'https://desktopmode.pages.dev/post/2048-for-ios-and-android-review-ru5cx',
    ],
    board: SQUARE,
    target: 2048,
    start(turn) {
      turn.spawn(1, { value: () => 0 });
      return 2;
    },
    isValue: (value) => value === 0 || isPowerOfTwo(value),
    face: ({ value }) => (value === 0 ? { text: '✕', look: 0, tone: 'stone', label: 'khối chết' } : numberFace(value)),
  }),
  makeSlideMode({
    id: 'avoid-128',
    group: 'goal',
    name: 'Đừng tạo khối 128',
    tagline: 'Gộp ra 128 là thua, làm kín bàn mới thắng.',
    rules: [
      PAIRS_TEXT,
      CLASSIC_TEXT,
      'Mục tiêu bị đảo ngược. Bạn thắng khi không còn hướng nào vuốt được, tức là bàn kín 16 ô và không có hai khối cùng số kề nhau. Gộp ra khối 128 là thua ngay.',
    ],
    goal: 'Kín bàn mà không có 128',
    sources: ['https://github.com/true65536/65536/blob/gh-pages/js/game_manager_dontmake128.js'],
    board: SQUARE,
    ends: hasForbidden,
    wins: (state) => state.over && !hasForbidden(state),
  }),
  makeSlideMode({
    id: 'lock-in',
    group: 'goal',
    name: 'Tự khóa mình lại',
    tagline: 'Mỗi lần gộp bị trừ điểm, hãy làm bàn kín thật nhanh.',
    rules: [
      PAIRS_TEXT,
      'Bạn có 512 điểm khi bắt đầu. Mỗi lần gộp bị trừ số điểm bằng số trên khối mới.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ra. Khối mới luôn mang số 2 và thích nằm cạnh khối 2 khác: ô trống kề hai khối 2 dễ được chọn gấp đôi ô kề một khối 2. Khi không ô trống nào kề khối 2, mọi ô trống đều như nhau.',
      'Bạn thắng khi không còn hướng nào vuốt được mà vẫn còn điểm. Số điểm còn lại là kết quả, càng cao càng tốt. Điểm về 0 hoặc âm là thua.',
    ],
    goal: 'Hết nước đi khi còn điểm',
    sources: ['https://github.com/darkstar112358/anti-2048/blob/gh-pages/js/game_manager.js'],
    board: SQUARE,
    table: [[2, 1]],
    place: besideTwos,
    points: ({ tiles }) => -tiles[0].value,
    start(turn) {
      turn.state.score = LOCK_SCORE;
      return 2;
    },
    ends: ({ score }) => score <= 0,
    wins: ({ over, score }) => over && score > 0,
  }),
  makeSlideMode({
    id: 'full-chain-3x3',
    group: 'goal',
    name: 'Đủ bộ chín số',
    tagline: 'Bàn 3×3 phải có đủ 1, 2, 4... tới 256 cùng lúc.',
    rules: [
      'Bàn có 3 cột và 3 hàng, các khối bắt đầu từ số 1.',
      PAIRS_TEXT,
      `Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, ${oddsText(CHAIN_TABLE)}. ${SCORE_TEXT}`,
      'Bạn thắng khi chín ô chứa đúng 1, 2, 4, 8, 16, 32, 64, 128 và 256, mỗi số một khối, nằm ở đâu cũng được. Ván kết thúc tại đó.',
      `${LOSS_TEXT} Thử thách này cực khó, nên hãy so với chính mình xem bàn cuối có bao nhiêu số khác nhau.`,
    ],
    goal: 'Đủ 1, 2, 4... tới 256',
    sources: ['https://phenomist.wordpress.com/2048-variants/'],
    board: rectBoard(3, 3),
    table: CHAIN_TABLE,
    isValue: (value) => value === 1 || isPowerOfTwo(value),
    face: ({ value }) => numberFace(value, Math.log2(value)),
    // Nine different tiles leave no move, so the full set is always the end of the game too.
    wins: isChain,
    stats: (state) => [{ label: 'Số khác nhau', value: `${kindsOf(state)}/${CHAIN_LENGTH}` }],
  }),
  makeSlideMode({
    id: 'hidden-numbers',
    group: 'other',
    name: 'Nhớ số',
    tagline: 'Chỉ khối vừa hiện hoặc vừa gộp mới lộ số.',
    rules: [
      PAIRS_TEXT,
      'Bạn thấy vị trí của mọi khối, nhưng chỉ khối vừa gộp và khối mới hiện của lượt gần nhất mới lộ số. Sang lượt sau chúng úp lại, bạn phải tự nhớ.',
      'Vuốt mà không khối nào nhúc nhích thì không tính là một lượt và không lộ thêm số nào. Hết ván, mọi khối đều lật ra.',
      CLASSIC_TEXT,
      goalText(512),
    ],
    goal: '512',
    sources: ['https://github.com/ehzhang/2048-hardcore', VARIANTS],
    board: SQUARE,
    target: 512,
    fields: { seen: { start: () => [], check: (value) => Array.isArray(value) && value.every(isCount) } },
    start(turn) {
      turn.state.seen = turn.spawn(2).map(({ key }) => key);
    },
    slide(turn) {
      const isLegal = turn.slide();
      turn.state.seen = turn.made.flatMap(({ tiles }) => tiles.map(({ key }) => key));
      return isLegal;
    },
    spawn(turn) {
      turn.state.seen = [...turn.state.seen, ...turn.spawn().map(({ key }) => key)];
    },
    face: (tile, { over, seen }) => ({ ...numberFace(tile.value), hidden: !over && !seen.includes(tile.key) }),
  }),
];
