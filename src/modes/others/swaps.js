/** Modes in which two neighbouring tiles of a full board change places to line up three or more. */
import { rectBoard } from '../core/boards.js';
import { pick } from '../core/rng.js';
import { makeSlideMode } from '../core/slide.js';
import { fall, isFull, refill, tilesByCell } from './cells.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */
/** @typedef {(cell: CellId, x: number, y: number) => CellId} Step Cell some columns to the right and rows down, on the board or not. */
/** @typedef {(cell: CellId) => number | undefined} ValueAt */

const SIZE = 9;
const BOARD = rectBoard(SIZE, SIZE);
const RUN = 3;
const NEW_VALUES = Object.freeze([2, 4, 8, 16]);
const AXES = Object.freeze([
  /** @type {const} */ ([1, 0]),
  /** @type {const} */ ([0, 1]),
]);

/** Places in reading order: the topmost cell comes first, then the leftmost. */
const ORDER = new Map(BOARD.open.map((cell, index) => [cell, index]));
/** @type {(cells: CellId[]) => CellId} */
const topmost = (cells) =>
  cells.reduce((best, cell) => (Number(ORDER.get(cell)) < Number(ORDER.get(best)) ? cell : best));

/**
 * Finds the run of equal tiles through a cell.
 * @param {ValueAt} valueAt Values on the board.
 * @param {Step} step How to walk.
 * @param {CellId} cell The cell.
 * @param {readonly [number, number]} axis Step along the run.
 * @returns {CellId[]} Its cells; all of a row that is a closed ring of equal tiles.
 */
function runThrough(valueAt, step, cell, [x, y]) {
  const run = [cell];
  const value = valueAt(cell);
  for (const sign of [1, -1]) {
    for (let next = step(cell, x * sign, y * sign); valueAt(next) === value && !run.includes(next); next = step(next, x * sign, y * sign)) {
      run.push(next);
    }
  }
  return run;
}

/**
 * Finds the runs through a cell that are long enough to match.
 * @param {ValueAt} valueAt Values on the board.
 * @param {Step} step How to walk.
 * @param {CellId} cell The cell.
 * @returns {CellId[][]} None, one or two runs.
 */
const matchesThrough = (valueAt, step, cell) =>
  AXES.map((axis) => runThrough(valueAt, step, cell, axis)).filter((run) => run.length >= RUN);

/**
 * Finds every match; runs that share a cell are one.
 * @param {ValueAt} valueAt Values on the board.
 * @param {Step} step How to walk.
 * @returns {{ cells: CellId[], crossings: CellId[] }[]} Cells of each match, and those where two runs cross.
 */
function matchesIn(valueAt, step) {
  const seen = new Set();
  return BOARD.open.flatMap((start) => {
    if (seen.has(start) || matchesThrough(valueAt, step, start).length === 0) return [];
    const cells = new Set([start]);
    const crossings = [];
    // A set also visits what is added to it on the way.
    for (const cell of cells) {
      const runs = matchesThrough(valueAt, step, cell);
      if (runs.length > 1) crossings.push(cell);
      for (const other of runs.flat()) cells.add(other);
      seen.add(cell);
    }
    return [{ cells: [...cells], crossings }];
  });
}

/**
 * Lists the swaps that make a match, each in both orders.
 * @param {SlideState} state State.
 * @param {Step} step How to walk.
 * @returns {[CellId, CellId][]} Pairs of cells.
 */
function swapsIn(state, step) {
  const at = tilesByCell(state);
  const valueAt = (/** @type {CellId} */ cell) => at.get(cell)?.value;
  return BOARD.open.flatMap((cell) =>
    AXES.flatMap(([x, y]) => {
      const other = step(cell, x, y);
      if (!at.has(cell) || !at.has(other) || valueAt(cell) === valueAt(other)) return [];
      /** @type {ValueAt} */
      const swapped = (place) => valueAt(place === cell ? other : place === other ? cell : place);
      const matches = [cell, other].some((place) => matchesThrough(swapped, step, place).length > 0);
      return matches ? /** @type {[CellId, CellId][]} */ ([[cell, other], [other, cell]]) : [];
    }),
  );
}

/**
 * Fills the board of a new game without any match and with a legal swap.
 * @param {Turn} turn Turn of a new game.
 * @param {Step} step How to walk.
 */
function deal(turn, step) {
  do {
    turn.state.tiles = [];
    /** @type {Map<CellId, number>} */
    const values = new Map();
    for (const cell of BOARD.open) {
      // At most three values would make a match here: one along the column and two along the row.
      const fitting = NEW_VALUES.filter((value) => {
        const valueAt = (/** @type {CellId} */ place) => (place === cell ? value : values.get(place));
        return matchesThrough(valueAt, step, cell).length === 0;
      });
      values.set(cell, pick(turn.state, fitting));
      turn.add(cell, /** @type {number} */ (values.get(cell)));
    }
  } while (swapsIn(turn.state, step).length === 0);
}

/**
 * Turns every match into one tile, lets the rest fall and goes on until nothing matches.
 * @param {Turn} turn Turn after the swap.
 * @param {Step} step How to walk.
 * @param {CellId[]} swapped The two cells that were swapped.
 */
function resolve(turn, step, swapped) {
  for (let hints = swapped; ; hints = []) {
    const at = tilesByCell(turn.state);
    const matches = matchesIn((cell) => at.get(cell)?.value, step);
    if (matches.length === 0) return;
    for (const { cells, crossings } of matches) {
      const moved = hints.filter((cell) => cells.includes(cell));
      const target = topmost([crossings, moved, cells].find((some) => some.length > 0) ?? cells);
      const parts = [target, ...cells.filter((cell) => cell !== target)].map((cell) => /** @type {Tile} */ (at.get(cell)));
      turn.merge(parts, [target], parts[0].value * 2 ** (parts.length - 2));
    }
    turn.snap();
    fall(turn);
    refill(turn, () => pick(turn.state, NEW_VALUES));
    turn.snap();
  }
}

/**
 * Makes a mode of swaps.
 * @param {Pick<Mode, 'id' | 'name' | 'tagline' | 'rules' | 'sources'> & { step: Step }} definition Description, and how
 * cells follow each other.
 * @returns {Mode} The mode.
 */
const swapMode = ({ step, ...description }) =>
  makeSlideMode({
    ...description,
    group: 'other',
    goal: 'Không giới hạn',
    input: 'pair',
    board: BOARD,
    start: (turn) => deal(turn, step),
    isSettled(state) {
      const at = tilesByCell(state);
      return isFull(BOARD)(state) && matchesIn((cell) => at.get(cell)?.value, step).length === 0;
    },
    cells: {
      targets: (state) => swapsIn(state, step),
      use(turn, [first, second]) {
        const [a, b] = [first, second].map((cell) => /** @type {Tile} */ (turn.tileAt(cell)));
        turn.state.moves += 1;
        turn.move(a, second);
        turn.move(b, first);
        turn.snap();
        resolve(turn, step, [first, second]);
      },
    },
  });

/** @type {Step} */
const flat = (cell, x, y) => {
  const [column, row] = cell.split(',').map(Number);
  return `${column + x},${row + y}`;
};

/** @type {Step} The same with the left and right edges joined. */
const round = (cell, x, y) => {
  const [column, row] = cell.split(',').map(Number);
  return `${(column + x + SIZE) % SIZE},${row + y}`;
};

const MERGES =
  'Cả hàng khối trùng số gộp thành một: 3 khối cho số gấp 2, 4 khối gấp 4, 5 khối gấp 8, cứ thêm một khối thì gấp đôi nữa. Hàng ngang và hàng dọc cắt nhau được tính chung. Khối mới nằm ở chỗ cắt nhau; nếu không có chỗ cắt thì ở ô vừa đổi chỗ; nếu cũng không có ô đó thì ở ô cao nhất, ngang nhau thì ô bên trái nhất. Mỗi khối mới cho điểm bằng số của nó.';
const CASCADE =
  'Sau đó các khối rơi xuống, khối mới 2, 4, 8 hoặc 16 với khả năng như nhau lấp đầy bàn từ trên. Nếu lại có hàng từ 3 khối cùng số thì gộp tiếp. Hết ván khi không còn cách đổi chỗ nào tạo được hàng 3 khối.';

/** @type {Mode} Swap and match on a flat board. */
export const swapThree = swapMode({
  id: 'swap-three',
  name: 'Đổi chỗ, ghép ba',
  tagline: 'Đổi chỗ hai khối cạnh nhau để xếp 3 khối cùng số thẳng hàng.',
  rules: [
    'Bàn 9×9 luôn đầy khối. Đổi chỗ hai khối nằm sát trên dưới hoặc trái phải. Chỉ được đổi khi sau đó có ít nhất 3 khối cùng số liền nhau trên một hàng ngang hoặc hàng dọc.',
    MERGES,
    CASCADE,
  ],
  sources: ['https://github.com/MikeBellika/tile-game'],
  step: flat,
});

/** @type {Mode} Swap and match with the left and right edges joined. */
export const swapThreeCylinder = swapMode({
  id: 'swap-three-cylinder',
  name: 'Đổi chỗ trên mặt trụ',
  tagline: 'Như đổi chỗ ghép ba, nhưng mép trái và mép phải nối liền nhau.',
  rules: [
    'Bàn 9×9 luôn đầy khối và cuộn tròn như mặt trụ: cột đầu và cột cuối nằm sát nhau, còn mép trên và mép dưới thì không. Đổi chỗ hai khối sát nhau, qua mép cũng được: hãy chạm lần lượt hai ô ở hai đầu hàng.',
    'Chỉ được đổi khi sau đó có ít nhất 3 khối cùng số liền nhau trên một hàng ngang hoặc hàng dọc. Hàng ngang có thể vắt qua mép.',
    MERGES,
    CASCADE,
  ],
  sources: ['https://github.com/HarryR/ExponenTorus/blob/HEAD/src/sim.js'],
  step: round,
});
