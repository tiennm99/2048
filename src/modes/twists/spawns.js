import { pairMode } from '../boards/pair-mode.js';
import { DIAGONAL_WAYS, neighbours, rectBoard } from '../core/boards.js';
import { isPowerOfTwo } from '../core/checks.js';
import { numberFace, numberText } from '../core/face.js';
import { chance, pick } from '../core/rng.js';
import { goalText, LOSS_TEXT, oddsText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE, fromTable } from '../core/turn.js';
import { COMPENDIUM, CYBERZHG, SQUARE } from './common.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../core/turn.js').Turn} Turn */

/** Length of the cycle of growing spawns: 1, 2, 4 and so on up to 65536. */
const CYCLE = 17;
/** @type {(moves: number) => number} New tile of a move of the growing cycle, by the number of moves before it. */
const cycleValue = (moves) => 2 ** (moves % CYCLE);

/** @type {readonly (readonly [number, number])[]} */
const ZERO_TABLE = [
  [0, 10],
  [2, 81],
  [4, 9],
];

/** Chance that a rising spawn doubles once more. */
const DOUBLING = 1 / 5;

/** @type {readonly (readonly [number, number])[]} */
const TWO_CHAINS_TABLE = [
  [2, 25],
  [4, 37.5],
  [6, 28.1],
  [3, 9.4],
];

/** The cells column by column, each from the top. */
const BY_COLUMNS = [...SQUARE.open].sort((a, b) => {
  const [[ax, ay], [bx, by]] = [a, b].map((cell) => cell.split(',').map(Number));
  return ax - bx || ay - by;
});

const BESIDE = neighbours(SQUARE);
const DIAGONAL = neighbours(rectBoard(4, 4, { directions: DIAGONAL_WAYS }));

/** With a largest tile below this, new tiles are the classic ones; from here on they stay 4 doublings behind. */
const FOLLOW_FROM = 32;
const FOLLOW_GAP = 16;

/** Moves for each new tile in the slow mode. */
const SLOW_STEP = 2;

/**
 * Finds the smaller of the two values that a tile of the following mode can have.
 * @param {readonly { value: number }[]} tiles Tiles on the board.
 * @returns {number} Value; the other one is its double.
 */
function followedValue(tiles) {
  const values = tiles.map(({ value }) => value);
  const largest = Math.max(0, ...values);
  // Smaller tiles left behind get partners first.
  return largest < FOLLOW_FROM ? 2 : Math.min(largest / FOLLOW_GAP, ...values);
}

/**
 * Lists the values around a cell: beside it, or at its corners when nothing is beside it.
 * @param {Turn} turn Turn.
 * @param {CellId} cell Cell.
 * @returns {number[]} Values.
 */
function valuesAround(turn, cell) {
  const [beside, diagonal] = [BESIDE, DIAGONAL].map((near) => near.get(cell)?.flatMap((other) => turn.tileAt(other)?.value ?? []) ?? []);
  return beside.length > 0 ? beside : diagonal;
}

/** @type {(value: number) => boolean} */
const isTriple = (value) => value % 3 === 0;

/** @type {import('../contract.js').Mode[]} Modes that change which new tiles come and where. */
export default [
  pairMode({
    id: 'always-two',
    group: 'spawn',
    name: 'Chỉ có số 2',
    tagline: 'Khối mới không bao giờ là 4, mục tiêu 4096.',
    sources: [CYBERZHG],
    board: SQUARE,
    table: [[2, 1]],
    target: 4096,
  }),
  makeSlideMode({
    id: 'growing-cycle',
    group: 'spawn',
    name: 'Khối mới cứ gấp đôi',
    tagline: 'Khối mới lần lượt là 1, 2, 4... tới 65536 rồi quay lại 1.',
    rules: [
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối số 1. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên. Số của nó không ngẫu nhiên: 1, 2, 4, 8... gấp đôi sau mỗi lượt cho tới 65536, rồi quay lại 1.',
      'Khối sắp tới luôn được báo trước. Hãy chừa chỗ để các khối lớn tới sau gộp được với nhau.',
      `${SCORE_TEXT} Số lớn được viết gọn: 1K là 1024, nên 65536 hiện là 64K.`,
      `${goalText('256K (262144)')} Mục tiêu này cực khó, ra được khối 128K đã là rất giỏi.`,
    ],
    goal: '256K (262144)',
    sources: ['https://charliew123-code.github.io/2048/variants/power2/main.js', CYBERZHG],
    board: SQUARE,
    target: 262144,
    isValue: (value) => value === 1 || isPowerOfTwo(value),
    face: ({ value }) => numberFace(value, Math.log2(value)),
    // The swipe is counted before its tile comes, so the first one brings the first number of the cycle.
    value: (turn) => (turn.dir ? cycleValue(turn.before.moves) : 1),
    pieces: ({ moves }) => [{ label: 'Tiếp theo', tiles: [numberFace(cycleValue(moves), Math.log2(cycleValue(moves)))] }],
  }),
  makeSlideMode({
    id: 'zero-tiles',
    group: 'spawn',
    name: 'Khối số 0',
    tagline: 'Thỉnh thoảng có khối 0, chỉ gộp được với khối 0 khác.',
    rules: [
      PAIRS_TEXT,
      'Khối 0 trượt như mọi khối nhưng chỉ gộp với khối 0 khác. Hai khối 0 gộp lại vẫn là một khối 0 và không được điểm.',
      `Ván mới có sẵn 2 khối, ${oddsText(CLASSIC_TABLE)}. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, ${oddsText(ZERO_TABLE)}.`,
      SCORE_TEXT,
      `${goalText(2048)} Khối 0 chiếm chỗ nên mục tiêu này rất khó.`,
    ],
    goal: '2048',
    sources: ['https://charliew123-code.github.io/2048/variants/tile0/main.js', 'https://github.com/dfmchfhf/2048'],
    board: SQUARE,
    target: 2048,
    table: ZERO_TABLE,
    start(turn) {
      turn.spawn(2, { value: fromTable(CLASSIC_TABLE) });
    },
    isValue: (value) => value === 0 || isPowerOfTwo(value),
    face: ({ value }) => (value === 0 ? { text: '0', look: 0, tone: 'stone' } : numberFace(value)),
  }),
  makeSlideMode({
    id: 'edge-spawn',
    group: 'spawn',
    name: 'Khối đến từ sau lưng',
    tagline: 'Khối mới luôn hiện ở mép đối diện hướng vuốt.',
    rules: [
      PAIRS_TEXT,
      `Ván mới có sẵn 2 khối ở ô ngẫu nhiên, ${oddsText(CLASSIC_TABLE)}. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở một ô trống trên mép đối diện hướng vuốt: vuốt trái thì khối mới nằm ở cột ngoài cùng bên phải, vuốt lên thì nằm ở hàng dưới cùng.`,
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: [COMPENDIUM],
    board: SQUARE,
    target: 2048,
    place(turn, empty) {
      if (!turn.dir) return pick(turn.state, empty);
      // A line that moved has a gap at its end, so this edge always has an empty cell.
      const edge = turn.board.lines[turn.dir].map((line) => line[line.length - 1]);
      return pick(
        turn.state,
        empty.filter((cell) => edge.includes(cell)),
      );
    },
  }),
  makeSlideMode({
    id: 'rising-pairs',
    group: 'spawn',
    name: 'Mỗi lượt hai khối lớn dần',
    tagline: 'Bàn 6×6, khối mới có thể lớn bằng khối lớn nhất từng gộp.',
    rules: [
      'Bàn có 6 cột và 6 hàng.',
      PAIRS_TEXT,
      'Ván mới có sẵn 4 khối số 2. Sau mỗi lượt có khối di chuyển hoặc gộp, 2 khối mới hiện ở ô trống ngẫu nhiên, hoặc 1 khối nếu bàn chỉ còn 1 ô trống.',
      'Mỗi khối mới khởi đầu là 2. Chừng nào nó còn nhỏ hơn khối lớn nhất bạn từng gộp được, nó có 20% khả năng gấp đôi, rồi lại thử tiếp. Ví dụ đã gộp được 8: khối mới là 2 (80%), 4 (16%) hoặc 8 (4%).',
      SCORE_TEXT,
      goalText(16384),
    ],
    goal: '16384',
    sources: ['https://github.com/MegaMissingno/2-2-4/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(6, 6),
    target: 16384,
    start: 4,
    spawn: 2,
    fields: { largest: { start: () => 0, check: (value) => value === 0 || isPowerOfTwo(value) } },
    beforeSpawn(turn) {
      turn.state.largest = Math.max(turn.state.largest, ...turn.made.flatMap(({ tiles }) => tiles.map(({ value }) => value)));
    },
    value({ state }) {
      let value = 2;
      while (value < state.largest && chance(state, DOUBLING)) value *= 2;
      return value;
    },
  }),
  makeSlideMode({
    id: 'two-chains-7x7',
    group: 'number',
    name: 'Hai dãy số 7×7',
    tagline: 'Dãy 2, 4, 8... và dãy 3, 6, 12... lớn lên trên cùng một bàn.',
    rules: [
      'Bàn có 7 cột và 7 hàng.',
      PAIRS_TEXT,
      'Vì chỉ khối cùng số mới gộp, có hai dãy không bao giờ trộn vào nhau: 2, 4, 8, 16... và 3, 6, 12, 24... Khối của dãy 3 có màu xám.',
      `Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên. Khối mới ${oddsText(TWO_CHAINS_TABLE)}.`,
      SCORE_TEXT,
      `Gộp được khối 2048 hoặc khối 3072 là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: '2048 hoặc 3072',
    sources: ['https://github.com/BCHS-HTML-Games/2048-Multitask/blob/HEAD/js/game_manager.js'],
    board: rectBoard(7, 7),
    table: TWO_CHAINS_TABLE,
    wins: (_, turn) => turn.made.some(({ tiles }) => tiles.some(({ value }) => value === 2048 || value === 3072)),
    isValue: (value) => isPowerOfTwo(value) || (isTriple(value) && (value === 3 || isPowerOfTwo(value / 3))),
    face: ({ value }) => (isTriple(value) ? { ...numberFace(value), tone: 'stone' } : numberFace(value)),
  }),
  makeSlideMode({
    id: 'no-luck',
    group: 'spawn',
    name: 'Không có may rủi',
    tagline: 'Khối mới luôn là 2 và luôn hiện ở chỗ biết trước.',
    rules: [
      PAIRS_TEXT,
      'Không có gì ngẫu nhiên. Ván nào cũng bắt đầu với một khối 2 ở góc trên bên trái, và cùng một chuỗi nước đi luôn cho cùng một kết quả.',
      'Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối 2 hiện ở ô trống đầu tiên: xét cột ngoài cùng bên trái từ trên xuống dưới, rồi tới cột kế bên.',
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://ar5iv.labs.arxiv.org/html/1505.04274', 'https://github.com/jmfork/2048/blob/HEAD/script.js'],
    board: SQUARE,
    target: 2048,
    start: 1,
    table: [[2, 1]],
    place: (_, empty) => BY_COLUMNS.find((cell) => empty.includes(cell)) ?? empty[0],
  }),
  makeSlideMode({
    id: 'kind-spawn',
    group: 'spawn',
    name: 'Khối mới thân thiện',
    tagline: 'Khối mới thường giống một khối ngay bên cạnh.',
    rules: [
      PAIRS_TEXT,
      `Ván mới có sẵn 2 khối, ${oddsText(CLASSIC_TABLE)}. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên và nhìn quanh để chọn số.`,
      'Nó lấy số của một khối kề bên, hoặc số 2, mỗi lựa chọn có khả năng như nhau. Ví dụ ô kề khối 64 và khối 8 sẽ cho 64, 8 hoặc 2. Nếu không có khối nào kề bên, nó nhìn các khối ở bốn góc chéo; nếu cũng không có, nó là 2.',
      `${SCORE_TEXT} Số lớn được viết gọn: 1K là 1024, 1M là 1024K.`,
      goalText('1M (1048576)'),
    ],
    goal: '1M (1048576)',
    sources: ['https://github.com/sbeyer/2048'],
    board: SQUARE,
    target: 2 ** 20,
    start(turn) {
      turn.spawn(2, { value: fromTable(CLASSIC_TABLE) });
    },
    value: (turn, cell) => pick(turn.state, [...valuesAround(turn, cell), 2]),
  }),
  makeSlideMode({
    id: 'giant-drops',
    group: 'spawn',
    name: 'Khối 4096 từ trên trời',
    tagline: 'Hiếm khi, khối mới là một khối 4096 khổng lồ.',
    rules: [
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên. Mỗi khối mới mang số 2 (99%) hoặc 4096 (1%).',
      'Khối 4096 rơi xuống không tính là thắng và thường chỉ chiếm chỗ. Có hai khối 4096 thì gộp được thành 8192.',
      SCORE_TEXT,
      `Bạn phải tự gộp được khối 2048 mới thắng, sau đó vẫn có thể chơi tiếp. ${LOSS_TEXT} Mục tiêu này rất khó, vì các khối khổng lồ dần chiếm hết chỗ.`,
    ],
    goal: '2048',
    sources: ['https://github.com/orangefreeze/random-4096-drops'],
    board: SQUARE,
    target: 2048,
    table: [
      [2, 99],
      [4096, 1],
    ],
  }),
  makeSlideMode({
    id: 'follow-largest',
    group: 'spawn',
    name: 'Khối mới bám khối lớn nhất',
    tagline: 'Khối lớn nhất càng lớn, khối mới càng lớn theo.',
    rules: [
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên. Số của nó tính theo bàn ngay sau khi trượt. Khi khối lớn nhất còn dưới 32, khối mới mang số 2 (90%) hoặc 4 (10%).',
      'Từ 32 trở lên, khối mới bằng khối lớn nhất chia 16 (90%) hoặc gấp đôi số đó (10%). Ví dụ khối lớn nhất là 256 thì khối mới là 16 hoặc 32.',
      'Nhưng nếu trên bàn còn khối nhỏ hơn mức ấy, khối mới sẽ theo khối nhỏ nhất: bằng nó (90%) hoặc gấp đôi nó (10%), để bạn có dịp dọn khối sót lại.',
      `${SCORE_TEXT} Số lớn được viết gọn: 1K là 1024, 1M là 1024K, 1G là 1024M.`,
      goalText('1G (1073741824)'),
    ],
    goal: '1G (1073741824)',
    sources: ['https://github.com/tk97v/2048presistent'],
    board: SQUARE,
    target: 2 ** 30,
    value: ({ state }) => followedValue(state.tiles) * (chance(state, 0.1) ? 2 : 1),
    stats({ tiles }) {
      const value = followedValue(tiles);
      return [{ label: 'Khối mới theo bàn này', value: `${numberText(value)} hoặc ${numberText(value * 2)}` }];
    },
  }),
  makeSlideMode({
    id: 'slow-spawns',
    group: 'spawn',
    name: 'Khối mới đến chậm',
    tagline: 'Cứ hai lượt mới có một khối mới, mục tiêu 4096.',
    rules: [
      PAIRS_TEXT,
      `Ván mới có sẵn 2 khối. Khối mới chỉ hiện sau lượt thứ hai, thứ tư, thứ sáu...: một khối ở ô trống ngẫu nhiên, ${oddsText(CLASSIC_TABLE)}. Chỉ lượt có khối di chuyển hoặc gộp mới được đếm.`,
      `Dòng dưới bàn cho biết lượt tới có khối mới hay không. ${SCORE_TEXT}`,
      goalText(4096),
    ],
    goal: '4096',
    sources: [COMPENDIUM],
    board: SQUARE,
    target: 4096,
    spawn: ({ state }) => (state.moves % SLOW_STEP === 0 ? 1 : 0),
    note: ({ moves }) => ((moves + 1) % SLOW_STEP === 0 ? 'Lượt tới có khối mới.' : 'Lượt tới không có khối mới.'),
  }),
];
