import { rectBoard } from '../core/boards.js';
import { isCount } from '../core/checks.js';
import { equalTiles } from '../core/recipes.js';
import { makeSlideMode } from '../core/slide.js';
import { SQUARE } from './common.js';
import { LEVELS } from './puzzle-levels.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Turn} Turn */

/** Every level may take this many times its least number of moves. */
const PATIENCE = 3;
/** Moves above the least that still give two stars. */
const NEARLY = 3;
/** Largest number a level can reach is far below this. */
const MAX_VALUE = 15;

/** Every level with its board, its move limit and its tiles as pairs of cell and number. */
const STAGES = LEVELS.map(({ rows, best }) => {
  const places = rows.flatMap((row, y) => [...row].map((mark, x) => ({ cell: /** @type {CellId} */ (`${x},${y}`), mark })));
  return {
    best,
    limit: best * PATIENCE,
    board: rectBoard(4, 4, { blocked: places.filter(({ mark }) => mark === '#').map(({ cell }) => cell) }),
    tiles: places.filter(({ mark }) => mark !== '#' && mark !== '.').map(({ cell, mark }) => ({ cell, value: Number(mark) })),
  };
});

/** @type {(state: SlideState) => typeof STAGES[number]} */
const stageOf = ({ level }) => STAGES[level];
/** @type {(state: SlideState) => boolean} */
const isSolved = ({ tiles }) => tiles.length === 1;
/** @type {(state: SlideState) => boolean} */
const isSpent = (state) => state.moves >= stageOf(state).limit;

/**
 * Rates a solution.
 * @param {number} moves Moves it took, 0 for none.
 * @param {number} level Level index.
 * @returns {number} Stars, 0 to 3.
 */
function starsFor(moves, level) {
  if (moves === 0) return 0;
  const extra = moves - STAGES[level].best;
  if (extra <= 0) return 3;
  return extra <= NEARLY ? 2 : 1;
}

/**
 * Puts a level on the board from its start.
 * @param {Turn} turn Turn.
 * @param {number} level Level index.
 */
function load(turn, level) {
  const { state } = turn;
  const { board, tiles } = STAGES[level];
  for (const tile of state.tiles) turn.remove(tile);
  state.level = level;
  state.moves = 0;
  turn.board = board;
  for (const { cell, value } of tiles) turn.add(cell, value);
}

/** @type {(state: SlideState) => string} */
function noteOf(state) {
  if (isSolved(state)) return `Đã giải xong sau ${state.moves} lượt, được ${starsFor(state.moves, state.level)} sao.`;
  if (isSpent(state)) return 'Đã hết lượt. Bấm Làm lại để thử lần nữa.';
  return 'Gộp tất cả thành một khối.';
}

/** @type {import('../contract.js').Mode[]} Fixed levels in which nothing new appears. */
export default [
  makeSlideMode({
    id: 'one-tile-left',
    group: 'goal',
    name: 'Giải đố: còn một khối',
    tagline: `${LEVELS.length} màn cố định, gộp tất cả thành một khối duy nhất.`,
    rules: [
      'Mỗi màn là một bàn 4×4 có sẵn khối và không có khối mới nào hiện ra. Màn được giải khi trên bàn chỉ còn đúng một khối.',
      'Vuốt để đẩy mọi khối về một phía cho tới khi chạm mép, chạm khối khác hoặc chạm ô chặn. Hai khối cùng số chạm nhau theo hướng vuốt sẽ gộp thành một khối có số lớn hơn 1 đơn vị: 5 và 5 thành 6. Cặp ở gần mép đích gộp trước, khối vừa gộp không gộp thêm trong lượt đó.',
      'Ô chặn không bao giờ di chuyển. Khối ở hai bên ô chặn không gộp với nhau qua nó được.',
      'Mỗi màn có giới hạn lượt bằng ba lần số lượt ít nhất có thể. Giải ở đúng lượt cuối vẫn được tính. Hết lượt hoặc bị bí thì bấm Làm lại; dùng Màn trước và Màn sau để chọn màn tùy ý.',
      'Giải với số lượt ít nhất được 3 sao, thừa tối đa 3 lượt được 2 sao, còn lại được 1 sao. Kết quả là tổng số sao, mỗi màn lấy lần giải tốt nhất.',
      `Giải hết ${LEVELS.length} màn là thắng, sau đó bạn vẫn có thể quay lại kiếm thêm sao. Bắt đầu ván mới sẽ xóa các màn đã giải.`,
    ],
    goal: `Giải hết ${LEVELS.length} màn`,
    sources: ['https://github.com/MCSDWVL/to11/blob/gh-pages/js/game_manager.js'],
    board: (state) => stageOf(state).board,
    directions: SQUARE.directions,
    recipes: [equalTiles(2, (value) => value + 1)],
    scoreName: 'Số sao',
    points: () => 0,
    isValue: (value) => isCount(value) && value > 0 && value <= MAX_VALUE,
    face: ({ value }) => ({ text: String(value), look: value - 1 }),
    fields: {
      level: { start: () => 0, check: (value) => isCount(value) && value < STAGES.length },
      // Fewest moves used in each level, 0 while it is not solved.
      records: {
        start: () => STAGES.map(() => 0),
        check: (value) =>
          Array.isArray(value) &&
          value.length === STAGES.length &&
          value.every((moves, level) => moves === 0 || (isCount(moves) && moves >= STAGES[level].best && moves <= STAGES[level].limit)),
      },
    },
    start: (turn) => load(turn, 0),
    spawn: 0,
    slide: (turn) => !isSolved(turn.state) && !isSpent(turn.state) && turn.slide(),
    beforeSpawn({ state }) {
      const { level, moves, records } = state;
      if (!isSolved(state) || (records[level] > 0 && records[level] <= moves)) return;
      state.score += starsFor(moves, level) - starsFor(records[level], level);
      state.records = records.map((/** @type {number} */ old, /** @type {number} */ at) => (at === level ? moves : old));
    },
    wins: ({ records }) => records.every((/** @type {number} */ moves) => moves > 0),
    stats: (state) => [
      { label: 'Màn', value: `${state.level + 1}/${STAGES.length}` },
      { label: 'Lượt', value: `${state.moves}/${stageOf(state).limit}` },
      { label: 'Ít nhất', value: String(stageOf(state).best) },
      { label: 'Của bạn', value: state.records[state.level] > 0 ? String(state.records[state.level]) : '–' },
      { label: 'Đã giải', value: `${state.records.filter((/** @type {number} */ moves) => moves > 0).length}/${STAGES.length}` },
    ],
    note: noteOf,
    tools: [
      {
        id: 'previous',
        label: 'Màn trước',
        key: '1',
        targets: ({ level }) => (level > 0 ? [[]] : []),
        use: (turn) => load(turn, turn.state.level - 1),
      },
      {
        id: 'again',
        label: 'Làm lại',
        key: '2',
        targets: ({ moves }) => (moves > 0 ? [[]] : []),
        use: (turn) => load(turn, turn.state.level),
      },
      {
        id: 'next',
        label: 'Màn sau',
        key: '3',
        targets: ({ level }) => (level < STAGES.length - 1 ? [[]] : []),
        use: (turn) => load(turn, turn.state.level + 1),
      },
    ],
  }),
];
