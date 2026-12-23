import { gridBoard, isJammed, joinBoards, neighbours, rectBoard } from '../core/boards.js';
import { numberFace } from '../core/face.js';
import { chance } from '../core/rng.js';
import { PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Turn} Turn */
/** @typedef {{ name: string, near: Map<CellId, CellId[]> }} Part One board of a pair, with its cells and their neighbours. */

const SIZE = 4;
const SQUARE = rectBoard(SIZE, SIZE);
const ODDS_TEXT = 'mang số 2 (90%) hoặc 4 (10%)';

/**
 * Tells whether a part is stuck: full, with no two equal neighbours.
 * @param {Part} part Part.
 * @param {SlideState} state State.
 * @returns {boolean} True when none of its tiles can move or merge.
 */
const isStuck = (part, state) => isJammed(part.near, state.tiles);

/**
 * Tells whether a part has moved: a tile that stood on it slid or merged. A tile on a shared cell stood on
 * both parts, so its slide counts for both.
 * @param {Turn} turn Turn after the slide.
 * @param {Part} part Part.
 * @returns {boolean} True when it has.
 */
const hasMoved = (turn, part) => turn.shifts.some(({ from }) => part.near.has(from));

/**
 * Builds two square boards that share their touching corners.
 * @param {number} shared Side of the shared region.
 * @returns {{ board: import('../core/boards.js').Board, parts: Part[] }} The board and its two parts.
 */
function crossedBoards(shared) {
  const offset = SIZE - shared;
  /** @type {(shift: number) => [number, number][]} */
  const square = (shift) =>
    SQUARE.open.map((cell) => {
      const [x, y] = cell.split(',').map(Number);
      return [x + shift, y + shift];
    });
  const [a, b] = [gridBoard(square(0)), gridBoard(square(offset))];
  const isShared = (/** @type {CellId} */ cell) => a.open.includes(cell) && b.open.includes(cell);
  const own = b.open.filter((cell) => !isShared(cell));
  const whole = gridBoard([...square(0), ...own.map((cell) => /** @type {[number, number]} */ (cell.split(',').map(Number)))]);
  /** @type {(lines: CellId[][]) => CellId[][]} Lines without the shared cells. */
  const outside = (lines) => lines.map((line) => line.filter((cell) => !isShared(cell))).filter((line) => line.length > 0);
  // Shared cells belong to the lines of the board that pushes tiles into them: A to the right and
  // down, B to the left and up. The other board packs its own cells beside them.
  const lines = {
    right: [...a.lines.right, ...outside(b.lines.right)],
    down: [...a.lines.down, ...outside(b.lines.down)],
    left: [...outside(a.lines.left), ...b.lines.left],
    up: [...outside(a.lines.up), ...b.lines.up],
  };
  const panels = [
    { x: 0, y: 0, width: SIZE, height: SIZE },
    { x: offset, y: offset, width: SIZE, height: SIZE },
  ];
  return {
    board: { ...whole, lines, panels },
    parts: [
      { name: 'A', near: neighbours(a) },
      { name: 'B', near: neighbours(b) },
    ],
  };
}

/**
 * Makes a mode of two boards that share some cells.
 * @param {Pick<import('../contract.js').Mode, 'id' | 'name' | 'tagline' | 'sources'> & { shared: number, target: number, about: string[] }} options
 * Description, side of the shared region, goal, and the paragraphs on the board.
 * @returns {import('../contract.js').Mode} The mode.
 */
function crossedMode({ shared, target, about, ...description }) {
  const { board, parts } = crossedBoards(shared);
  return makeSlideMode({
    ...description,
    group: 'shape',
    rules: [
      ...about,
      PAIRS_TEXT,
      `Ván mới có sẵn 2 khối ở mỗi bàn. Sau mỗi lượt, bàn nào có khối của mình di chuyển hoặc gộp thì nhận một khối mới ở ô trống ngẫu nhiên, ${ODDS_TEXT}; bàn trên bên trái nhận trước. Ô chung thuộc về cả hai bàn.`,
      SCORE_TEXT,
      `Gộp được khối ${target} ở bất kỳ bàn nào là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván ngay khi một bàn kín cả 16 ô mà không còn hai khối cùng số kề nhau.`,
    ],
    goal: String(target),
    board,
    target,
    start(turn) {
      for (const { near } of parts) turn.spawn(2, { where: (cell) => near.has(cell) });
    },
    spawn(turn) {
      for (const { near } of parts.filter((part) => hasMoved(turn, part))) {
        turn.spawn(1, { where: (cell) => near.has(cell) });
      }
    },
    ends: (state) => parts.some((part) => isStuck(part, state)),
  });
}

const TWINS = joinBoards([
  { name: 'a', label: 'Bàn trái', board: SQUARE },
  { name: 'b', label: 'Bàn phải', board: SQUARE },
]);
const TWIN_GOAL = 2048;
const EXTRA_CHANCE = 0.15;
/** @type {Part[]} */
const TWIN_PARTS = ['a', 'b'].map((name) => ({
  name,
  near: new Map([...neighbours(TWINS)].filter(([cell]) => cell.startsWith(`${name}:`))),
}));

/**
 * Starts both twin boards.
 * @param {Turn} turn Turn.
 */
function startTwins(turn) {
  for (const { near } of TWIN_PARTS) turn.spawn(2, { where: (cell) => near.has(cell) });
}

/**
 * Adds a tile to some of the twin boards.
 * @param {Turn} turn Turn.
 * @param {(part: Part) => boolean} gets Whether a board gets one, asked from left to right.
 */
function spawnTwins(turn, gets) {
  for (const part of TWIN_PARTS) if (gets(part)) turn.spawn(1, { where: (cell) => part.near.has(cell) });
}

/** @type {(part: Part, state: SlideState) => boolean} A board of the casual rule rests once it has made the goal. */
const isRetired = (part, state) => state.tiles.some((tile) => tile.value === TWIN_GOAL && part.near.has(tile.cell));

const TWIN_TEXT = 'Hai bàn 4×4 tách rời nằm cạnh nhau. Một lần vuốt đẩy khối trên cả hai bàn cùng lúc, và lượt được tính khi ít nhất một bàn thay đổi.';
const TWIN_SPAWN_TEXT = `Ván mới có sẵn 2 khối ở mỗi bàn. Sau mỗi lượt, bàn nào thay đổi thì nhận một khối mới ở ô trống ngẫu nhiên, ${ODDS_TEXT}.`;

/** @type {import('../contract.js').Mode[]} Pairs of boards moved by one swipe. */
export default [
  crossedMode({
    id: 'crossed-boards-1',
    name: 'Hai bàn chung một ô',
    tagline: 'Hai bàn 4×4 chạm góc, có chung đúng một ô.',
    shared: 1,
    target: 2048,
    about: [
      'Hai bàn 4×4 chồng góc: ô dưới cùng bên phải của bàn trên cũng là ô trên cùng bên trái của bàn dưới. Một lần vuốt đẩy khối trên cả hai bàn.',
      'Khối đã vào ô chung thì không rời đi nữa, nhưng khối khác vẫn gộp vào được. Vuốt phải hoặc xuống thì bàn trên đẩy khối vào ô chung; vuốt trái hoặc lên thì bàn dưới đẩy vào. Bàn còn lại coi ô chung như bức tường.',
    ],
    sources: ['https://github.com/Baiqiang/2048-cross/blob/gh-pages/js/game_manager.js'],
  }),
  crossedMode({
    id: 'crossed-boards-4',
    name: 'Hai bàn chung bốn ô',
    tagline: 'Hai bàn 4×4 chồng lên nhau một góc 2×2.',
    shared: 2,
    target: 1024,
    about: [
      'Hai bàn 4×4 chồng góc và có chung một vùng 2×2. Một lần vuốt đẩy khối trên cả hai bàn.',
      'Khối trong vùng chung trượt và gộp được bên trong vùng nhưng không rời đi. Vuốt phải hoặc xuống thì bàn trên đẩy khối vào vùng chung; vuốt trái hoặc lên thì bàn dưới đẩy vào. Bàn còn lại chỉ dồn khối trên các ô riêng của mình. Khối trượt hoặc gộp trong vùng chung tính là cả hai bàn cùng di chuyển.',
    ],
    sources: ['https://github.com/Baiqiang/2048-cross2/blob/gh-pages/js/game_manager.js'],
  }),
  makeSlideMode({
    id: 'twin-boards',
    group: 'shape',
    name: 'Hai bàn song song',
    tagline: 'Một lần vuốt điều khiển cả hai bàn 4×4.',
    rules: [
      TWIN_TEXT,
      PAIRS_TEXT,
      `${TWIN_SPAWN_TEXT} Bàn không thay đổi vẫn có 15% khả năng nhận khối mới.`,
      `${SCORE_TEXT} Điểm của hai bàn cộng chung.`,
      'Gộp được khối 2048 ở bất kỳ bàn nào là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván ngay khi một trong hai bàn không còn nước đi, dù bàn kia vẫn đi được.',
    ],
    goal: String(TWIN_GOAL),
    sources: [
      'https://github.com/Baiqiang/2048-double/blob/gh-pages/js/game_manager.js',
      'https://github.com/felix-lius/Dual-2048',
    ],
    board: TWINS,
    target: TWIN_GOAL,
    start: startTwins,
    spawn: (turn) => spawnTwins(turn, (part) => hasMoved(turn, part) || chance(turn.state, EXTRA_CHANCE)),
    ends: (state) => TWIN_PARTS.some((part) => isStuck(part, state)),
  }),
  makeSlideMode({
    id: 'twin-boards-casual',
    group: 'shape',
    name: 'Hai bàn, luật thoải mái',
    tagline: 'Chỉ thua khi cả hai bàn cùng bí.',
    rules: [
      TWIN_TEXT,
      PAIRS_TEXT,
      TWIN_SPAWN_TEXT,
      `${SCORE_TEXT} Điểm của hai bàn cộng chung.`,
      'Gộp được khối 2048 ở bất kỳ bàn nào là thắng. Sau đó bàn ấy nghỉ: khối trên bàn chuyển màu xám, không trượt và không nhận khối mới, còn bạn chơi tiếp với bàn kia.',
      'Một bàn bí thì bàn kia vẫn chơi tiếp. Hết ván khi bàn nào cũng đã nghỉ hoặc không còn nước đi.',
    ],
    goal: String(TWIN_GOAL),
    sources: ['https://github.com/felix-lius/Dual-2048'],
    board: TWINS,
    target: TWIN_GOAL,
    start: startTwins,
    slide(turn) {
      const resting = TWIN_PARTS.filter((part) => isRetired(part, turn.state));
      return turn.slide(turn.board.lines[turn.dir ?? ''].filter(([wall]) => !resting.some(({ near }) => near.has(wall))));
    },
    spawn: (turn) => spawnTwins(turn, (part) => hasMoved(turn, part) && !isRetired(part, turn.state)),
    ends: (state) => TWIN_PARTS.every((part) => isRetired(part, state) || isStuck(part, state)),
    face: (tile, state) => ({
      ...numberFace(tile.value),
      ...(TWIN_PARTS.some((part) => part.near.has(tile.cell) && isRetired(part, state)) && { tone: 'stone' }),
    }),
  }),
];
