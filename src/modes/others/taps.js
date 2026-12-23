/** Modes in which a tap turns a whole group of equal tiles into one tile. */
import { neighbours, rectBoard } from '../core/boards.js';
import { isCount } from '../core/checks.js';
import { chance, randomInt, weighted } from '../core/rng.js';
import { makeSlideMode } from '../core/slide.js';
import { deal, equalPairs, fall, groupOf, isFull, refill } from './cells.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */

const BOARD = rectBoard(5, 5);
const NEAR = neighbours(BOARD);
/** Value of a bomb; numbers begin at 1. */
const BOMB = 0;
const MOST_BOMBS = 2;
const BOMB_ODDS = 0.03;

const GROUPS =
  'Bàn 5×5 luôn đầy khối. Chạm vào một khối có ít nhất một khối cùng số sát trên, dưới, trái hoặc phải: cả nhóm khối cùng số nối liền nhau gộp thành một khối ở ô vừa chạm, với số lớn hơn 1 đơn vị, dù nhóm có bao nhiêu khối.';
const REFILL =
  'Sau đó các khối phía trên rơi xuống và khối mới lấp đầy bàn từ trên. Các khối vừa rơi không tự gộp với nhau.';
const POINTS = 'Mỗi lần gộp được điểm bằng số cũ nhân với số khối trong nhóm, ví dụ ba khối 2 được 6 điểm.';

/** @type {(cell: CellId) => number[]} */
const place = (cell) => cell.split(',').map(Number);

/**
 * Lists the cells that can be tapped: bombs, and tiles with an equal neighbour.
 * @param {SlideState} state State.
 * @returns {CellId[][]} Cells, one by one.
 */
const tappable = (state) => {
  const numbers = state.tiles.filter(({ value }) => value !== BOMB);
  const grouped = equalPairs({ tiles: numbers }, NEAR).map(([cell]) => cell);
  const bombs = state.tiles.filter(({ value }) => value === BOMB).map(({ cell }) => cell);
  return [...new Set([...bombs, ...grouped])].map((cell) => [cell]);
};

/**
 * Removes a bomb and everything around it.
 * @param {Turn} turn Turn.
 * @param {Tile} bomb The bomb.
 */
function explode(turn, bomb) {
  const [x, y] = place(bomb.cell);
  for (const tile of turn.state.tiles) {
    const [column, row] = place(tile.cell);
    if (Math.abs(column - x) <= 1 && Math.abs(row - y) <= 1) turn.remove(tile);
  }
}

/**
 * Makes a mode of groups on five by five cells.
 * @param {Omit<import('../core/slide.js').SlideDefinition, 'board' | 'group' | 'goal'> & { draw: (turn: Turn) => number }} definition The
 * usual definition, and how the value of a new tile is drawn.
 * @returns {Mode} The mode.
 */
const tapMode = ({ draw, ...definition }) =>
  makeSlideMode({
    ...definition,
    group: 'other',
    goal: '10',
    target: 10,
    input: 'tap',
    board: BOARD,
    isValue: isCount,
    isSettled: isFull(BOARD),
    start: (turn) => deal(turn, () => draw(turn), (state) => tappable(state).length > 0),
    face: ({ value }) =>
      value === BOMB ? { text: '💣', look: 0, tone: 'tool', label: 'bom' } : { text: String(value), look: value - 1 },
    cells: {
      targets: tappable,
      use(turn, [cell]) {
        const tapped = /** @type {Tile} */ (turn.tileAt(cell));
        turn.state.moves += 1;
        if (tapped.value === BOMB) explode(turn, tapped);
        else {
          const group = groupOf(turn.state, NEAR, tapped);
          turn.merge(group, [cell], tapped.value + 1, tapped.value * group.length);
        }
        turn.snap();
        fall(turn);
        refill(turn, () => draw(turn));
      },
    },
  });

/** @type {Mode} Groups of equal numbers count up to 10. */
export const tapToTen = tapMode({
  id: 'tap-to-ten',
  name: 'Chạm nhóm lên 10',
  tagline: 'Chạm một nhóm cùng số để gộp thành một khối lớn hơn 1 đơn vị.',
  rules: [
    GROUPS,
    REFILL,
    `${POINTS} Khối đầu ván và khối mới là 1 (38%), 2 (38%), 3 (19%) hoặc 4 (5%).`,
    'Tạo được khối 10 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi không còn hai khối cùng số nào nằm sát cạnh nhau.',
  ],
  sources: ['https://github.com/ccx01/get10/blob/HEAD/index-done.html', 'https://apps.apple.com/app/id933122979'],
  draw: (turn) => weighted(turn.state, [[1, 38], [2, 38], [3, 19], [4, 5]]),
});

/** @type {Mode} The same with rare bombs that make room. */
export const tapWithBombs = tapMode({
  id: 'tap-with-bombs',
  name: 'Chạm nhóm có bom',
  tagline: 'Gộp nhóm cùng số lên 10; thỉnh thoảng có bom dọn chỗ giúp bạn.',
  rules: [
    GROUPS,
    REFILL,
    `${POINTS} Các số 1, 2, 3 và 4 có khả năng ra như nhau.`,
    'Khi trên bàn có ít hơn 2 quả bom, mỗi khối mới, kể cả khối đầu ván, có 3% khả năng là bom. Chạm vào bom thì nó biến mất cùng tối đa 8 ô quanh nó, kể cả ô chéo và quả bom khác; bom không cho điểm và không làm nổ dây chuyền.',
    'Tạo được khối 10 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi bàn không có bom và không còn hai khối cùng số nào nằm sát cạnh nhau.',
  ],
  sources: ['https://github.com/rhulha/Get10Pro/blob/HEAD/js/main.js'],
  draw({ state }) {
    const bombs = state.tiles.filter(({ value }) => value === BOMB).length;
    return bombs < MOST_BOMBS && chance(state, BOMB_ODDS) ? BOMB : randomInt(state, 1, 4);
  },
});
