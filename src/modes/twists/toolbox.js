import { neighbours } from '../core/boards.js';
import { isCount, isPowerOfTwo } from '../core/checks.js';
import { PAIRS_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TEXT, SQUARE } from './common.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */
/** @typedef {Record<string, number>} Uses Uses left of every tool. */
/** @typedef {{ score: number, rng: number, moves: number, tiles: Tile[], uses: Uses }} Past What undo brings back. */

const NEAR = neighbours(SQUARE);

/** Most uses that can be held of one tool. */
const MAX_USES = 2;
/** @type {Readonly<Uses>} */
const START_USES = Object.freeze({ undo: 2, swap: 1, teleport: 1, ring: 1, join: 0, sweep: 0, bomb: 0 });
/** Tools of which one is earned by merging a tile; the first of those with the fewest uses is taken. */
const EARNED = new Map([
  [128, ['undo']],
  [256, ['swap', 'join', 'teleport', 'ring']],
  [512, ['sweep', 'bomb']],
]);
/** Tiles that must be on the board after a bomb. */
const TILES_LEFT = 2;

/** The outer cells clockwise from the top left corner; a quarter turn moves a tile by 3 of them. */
const RING = ['0,0', '1,0', '2,0', '3,0', '3,1', '3,2', '3,3', '2,3', '1,3', '0,3', '0,2', '0,1'];
const QUARTER = 3;

/**
 * Lists the cells a bomb clears.
 * @param {CellId} centre Its cell.
 * @returns {CellId[]} The cell and all around it.
 */
function blastOf(centre) {
  const [x, y] = centre.split(',').map(Number);
  return SQUARE.open.filter((cell) => {
    const [otherX, otherY] = cell.split(',').map(Number);
    return Math.abs(otherX - x) <= 1 && Math.abs(otherY - y) <= 1;
  });
}
/** @type {ReadonlyMap<CellId, CellId[]>} */
const BLASTS = new Map(SQUARE.open.map((cell) => [cell, blastOf(cell)]));

/** @type {(state: SlideState) => CellId[]} */
const filledCells = ({ tiles }) => tiles.map(({ cell }) => cell);
/** @type {(state: SlideState) => CellId[]} */
const emptyCells = (state) => SQUARE.open.filter((cell) => !filledCells(state).includes(cell));
/** @type {(turn: Turn, cell: CellId) => Tile} Tile on a cell that the targets of a tool promise to be filled. */
const tileOn = (turn, cell) => /** @type {Tile} */ (turn.tileAt(cell));

/**
 * Keeps the state before an action for undo.
 * @param {Turn} turn Turn.
 */
function remember({ before, state }) {
  const { score, rng, moves, tiles, uses } = before;
  state.past = { score, rng, moves, tiles, uses };
}

/**
 * Gives a tool for every merge that earns one.
 * @param {Turn} turn Turn after the slide.
 */
function earn({ state, made }) {
  for (const { value } of made.flatMap(({ tiles }) => tiles)) {
    const open = (EARNED.get(value) ?? []).filter((tool) => state.uses[tool] < MAX_USES);
    if (open.length === 0) continue;
    const fewest = Math.min(...open.map((tool) => state.uses[tool]));
    const tool = /** @type {string} */ (open.find((one) => state.uses[one] === fewest));
    state.uses = { ...state.uses, [tool]: fewest + 1 };
  }
}

/**
 * Brings the state before the last action back. The keys of tiles never start over, so that a new tile
 * is never taken for an old one.
 * @param {Turn} turn Turn.
 */
function undo(turn) {
  const { past, uses } = turn.before;
  const { tiles, ...rest } = /** @type {Past} */ (past);
  for (const tile of turn.state.tiles) if (!tiles.some(({ key }) => key === tile.key)) turn.remove(tile);
  Object.assign(turn.state, { ...rest, tiles, past: null, uses: { ...rest.uses, undo: uses.undo - 1 } });
}

/**
 * Turns the outer ring by a quarter.
 * @param {number} step Cells to go clockwise, negative for the other way.
 * @returns {(turn: Turn) => void} Effect of the tool.
 */
const turnRing = (step) => (turn) => {
  for (const tile of turn.before.tiles) {
    const at = RING.indexOf(tile.cell);
    if (at >= 0) turn.move(tile, RING[(at + step + RING.length) % RING.length]);
  }
};

/**
 * Makes a tool of the box: it needs a use, spends it, and can be undone.
 * @param {string} id Tool id.
 * @param {string} kind Name in the uses; two buttons can share one.
 * @param {string} label Vietnamese name.
 * @param {string} key Shortcut.
 * @param {number} picks Cells to choose.
 * @param {(state: SlideState) => CellId[][]} targets Every choice when a use is left.
 * @param {(turn: Turn, cells: CellId[]) => void} use Effect.
 * @returns {import('../core/slide.js').Tool} The tool.
 */
function boxTool(id, kind, label, key, picks, targets, use) {
  return {
    id,
    label,
    key,
    picks,
    count: ({ uses }) => uses[kind],
    targets: (state) => (state.uses[kind] > 0 ? targets(state) : []),
    use(turn, cells) {
      remember(turn);
      use(turn, cells);
      turn.state.uses = { ...turn.state.uses, [kind]: turn.state.uses[kind] - 1 };
    },
  };
}

/** @type {(state: SlideState) => CellId[][]} */
const ringTargets = ({ tiles }) => (tiles.some(({ cell }) => RING.includes(cell)) ? [[]] : []);

/** @type {import('../core/slide.js').Tool[]} */
const BOX = [
  {
    id: 'undo',
    label: 'Hoàn tác',
    key: '1',
    count: ({ uses }) => uses.undo,
    targets: ({ uses, past }) => (uses.undo > 0 && past !== null ? [[]] : []),
    use: undo,
  },
  boxTool(
    'swap',
    'swap',
    'Đổi chỗ',
    '2',
    2,
    (state) => {
      const filled = filledCells(state);
      return filled.length > 2 ? filled.flatMap((a) => filled.filter((b) => b !== a).map((b) => [a, b])) : [];
    },
    (turn, [a, b]) => {
      const [first, second] = [tileOn(turn, a), tileOn(turn, b)];
      turn.move(first, b);
      turn.move(second, a);
    },
  ),
  boxTool(
    'teleport',
    'teleport',
    'Dịch chuyển',
    '3',
    2,
    (state) => (state.tiles.length >= 2 ? filledCells(state).flatMap((from) => emptyCells(state).map((to) => [from, to])) : []),
    (turn, [from, to]) => void turn.move(tileOn(turn, from), to),
  ),
  boxTool('ring-forward', 'ring', 'Xoay vòng ↻', '4', 0, ringTargets, turnRing(QUARTER)),
  boxTool('ring-back', 'ring', 'Xoay vòng ↺', '5', 0, ringTargets, turnRing(-QUARTER)),
  boxTool(
    'join',
    'join',
    'Ghép',
    '6',
    2,
    (state) => {
      const filled = filledCells(state);
      return filled.flatMap((from) => (NEAR.get(from) ?? []).filter((to) => filled.includes(to)).map((to) => [from, to]));
    },
    (turn, [from, to]) => {
      const [mover, goal] = [tileOn(turn, from), tileOn(turn, to)];
      turn.merge([goal, mover], [to], mover.value === goal.value ? goal.value * 2 : Math.max(goal.value, mover.value), 0);
    },
  ),
  boxTool(
    'sweep',
    'sweep',
    'Xóa số',
    '7',
    1,
    (state) => (new Set(state.tiles.map(({ value }) => value)).size > 1 ? filledCells(state).map((cell) => [cell]) : []),
    (turn, [cell]) => {
      const { value } = tileOn(turn, cell);
      for (const tile of turn.before.tiles) if (tile.value === value) turn.remove(tile);
    },
  ),
  boxTool(
    'bomb',
    'bomb',
    'Bom',
    '8',
    1,
    (state) => {
      const filled = filledCells(state);
      return filled.length > 2 ? [...BLASTS].filter(([, blast]) => filled.some((cell) => blast.includes(cell))).map(([cell]) => [cell]) : [];
    },
    (turn, [centre]) => {
      const blast = BLASTS.get(centre) ?? [];
      for (const tile of turn.before.tiles) if (blast.includes(tile.cell)) turn.remove(tile);
      turn.snap();
      turn.spawn(TILES_LEFT - turn.state.tiles.length, { where: (cell) => !blast.includes(cell) });
    },
  ),
];

/**
 * Checks the uses of the tools from storage.
 * @param {any} uses Anything.
 * @returns {boolean} Whether every tool has a possible number of uses.
 */
function isUses(uses) {
  return (
    Object.keys(uses).length === Object.keys(START_USES).length &&
    Object.keys(START_USES).every((tool) => isCount(uses[tool]) && uses[tool] <= MAX_USES)
  );
}

/**
 * Checks what undo would bring back.
 * @param {any} past Anything but undefined.
 * @param {SlideState} state State it belongs to.
 * @returns {boolean} Whether it is nothing or a state that can be played on.
 */
function isPast(past, state) {
  if (past === null) return true;
  /** @type {Tile[]} */
  const tiles = past.tiles;
  return (
    Object.keys(past).length === 5 &&
    [past.score, past.rng, past.moves].every(isCount) &&
    past.rng < 2 ** 32 &&
    isUses(past.uses) &&
    tiles.every(({ key, cell, value, ...rest }) => {
      const isKnown = isCount(key) && key < state.nextId && SQUARE.open.includes(cell);
      return isKnown && isPowerOfTwo(value) && Object.keys(rest).length === 0;
    }) &&
    new Set(tiles.map(({ key }) => key)).size === tiles.length &&
    new Set(tiles.map(({ cell }) => cell)).size === tiles.length
  );
}

/**
 * Makes a tool that can be used once in a game, on any tile.
 * @param {string} id Tool id, also its name in the uses.
 * @param {string} label Vietnamese name.
 * @param {string} key Shortcut.
 * @param {(turn: Turn, tile: Tile) => void} use Effect.
 * @param {(tile: Tile) => boolean} [fits] Tiles it works on, default all.
 * @returns {import('../core/slide.js').Tool} The tool.
 */
function singleTool(id, label, key, use, fits = () => true) {
  return {
    id,
    label,
    key,
    picks: 1,
    count: (state) => state[id],
    targets: (state) => (state[id] > 0 ? state.tiles.filter(fits).map(({ cell }) => [cell]) : []),
    use(turn, [cell]) {
      use(turn, tileOn(turn, cell));
      turn.state[id] -= 1;
    },
  };
}

/** @type {(value: unknown) => boolean} */
const isSingleUse = (value) => value === 0 || value === 1;

/** @type {import('../contract.js').Mode[]} Classic games with tools. */
export default [
  makeSlideMode({
    id: 'toolbox',
    group: 'other',
    name: 'Có đồ nghề',
    tagline: 'Bảy loại đồ nghề giúp gỡ bí, gộp khối lớn để có thêm.',
    rules: [
      PAIRS_TEXT,
      CLASSIC_TEXT,
      'Dùng đồ nghề không tính là một lượt, không được điểm và không làm hiện khối mới, trừ Bom. Mỗi loại giữ được nhiều nhất 2 lần dùng. Ban đầu có 2 Hoàn tác, 1 Đổi chỗ, 1 Dịch chuyển và 1 Xoay vòng. Vuốt gộp ra 128 được thêm 1 Hoàn tác; ra 256 được 1 Đổi chỗ, Ghép, Dịch chuyển hoặc Xoay vòng; ra 512 được 1 Xóa số hoặc Bom, luôn là loại đang còn ít nhất.',
      'Hoàn tác đưa bàn, điểm và số đồ nghề khác về trước lượt vuốt hoặc lần dùng đồ nghề gần nhất; không hoàn tác hai lần liền được. Đổi chỗ đổi vị trí hai khối, cần ít nhất 3 khối trên bàn. Dịch chuyển đưa một khối tới ô trống, cần ít nhất 2 khối. Xoay vòng quay 12 ô ngoài cùng một phần tư vòng, theo chiều kim đồng hồ hoặc ngược lại.',
      'Ghép đưa khối chọn trước vào khối kề bên chọn sau: cùng số thì gấp đôi, khác số thì còn khối lớn hơn. Xóa số bỏ mọi khối cùng số với khối đã chọn, cần ít nhất 2 số khác nhau. Bom xóa vùng 3×3 quanh ô đã chọn, cần ít nhất 3 khối trên bàn và 1 khối trong vùng; nếu còn chưa tới 2 khối thì khối mới hiện ngoài vùng nổ cho đủ 2.',
      'Tạo được khối 2048, kể cả nhờ Ghép, là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi không còn hướng nào vuốt được và không còn đồ nghề nào dùng được.',
    ],
    goal: '2048',
    sources: ['https://play2048.co/'],
    board: SQUARE,
    target: 2048,
    fields: {
      uses: { start: () => START_USES, check: isUses },
      past: { start: () => null, check: isPast },
    },
    beforeSpawn(turn) {
      remember(turn);
      earn(turn);
    },
    tools: BOX,
  }),
  makeSlideMode({
    id: 'two-bombs',
    group: 'other',
    name: 'Một nhân đôi, một tẩy',
    tagline: 'Hai món đồ, mỗi món chỉ dùng được một lần.',
    rules: [
      PAIRS_TEXT,
      CLASSIC_TEXT,
      'Bạn có hai món đồ, mỗi món dùng được đúng một lần trong ván. Nhân đôi làm một khối bất kỳ lớn gấp đôi. Tẩy bỏ một khối bất kỳ khỏi bàn.',
      'Dùng đồ không tính là một lượt, không được điểm và không làm hiện khối mới. Khối 2048 tạo bằng Nhân đôi cũng được tính là thắng.',
      'Tạo được khối 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi không còn hướng nào vuốt được và đã dùng hết cả hai món đồ.',
    ],
    goal: '2048',
    sources: ['https://rawg.io/games/2048-bombs'],
    board: SQUARE,
    target: 2048,
    fields: {
      double: { start: () => 1, check: isSingleUse },
      erase: { start: () => 1, check: isSingleUse },
    },
    tools: [
      singleTool(
        'double',
        'Nhân đôi',
        '1',
        (turn, tile) => void turn.merge([tile], [tile.cell], tile.value * 2, 0),
        ({ value }) => value * 2 <= Number.MAX_SAFE_INTEGER,
      ),
      singleTool('erase', 'Tẩy', '2', (turn, tile) => turn.remove(tile)),
    ],
  }),
];
