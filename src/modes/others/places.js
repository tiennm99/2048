/** Modes in which the player puts single and double blocks on free cells and joins three or more. */
import { hexagonCells, hexBoard, neighbours, rectBoard } from '../core/boards.js';
import { isCount } from '../core/checks.js';
import { chance, pick } from '../core/rng.js';
import { makeSlideMode } from '../core/slide.js';
import { groupOf, tilesByCell } from './cells.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../core/boards.js').Board} Board */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */
/** @typedef {{ values: number[], side: number }} Piece One or two numbers, and the side on which the second one lies. */

/** The highest number. It is only made by joining, and explodes when joined. */
const TOP = 7;
/** The highest number that a piece can carry. */
const HIGHEST_NEW = 5;
const JOINED = 3;

/** Steps to the neighbours of a cell, clockwise from the right. */
const SQUARE_SIDES = Object.freeze([[1, 0], [0, 1], [-1, 0], [0, -1]]);
const HEX_SIDES = Object.freeze([[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]);

/**
 * Draws a piece: single or double equally often, with two different numbers in a double.
 * @param {{ rng: number, best: number }} holder Owner of the generator and of the highest number made.
 * @returns {Piece} The piece.
 */
function drawPiece(holder) {
  const highest = Math.min(HIGHEST_NEW, Math.max(2, holder.best - 1));
  const numbers = Array.from({ length: highest }, (_, index) => index + 1);
  const isDouble = chance(holder, 0.5);
  const first = pick(holder, numbers);
  return { values: isDouble ? [first, pick(holder, numbers.filter((number) => number !== first))] : [first], side: 0 };
}

/** @type {(cell: CellId, step: readonly number[]) => CellId} */
const stepFrom = (cell, step) => String(cell.split(',').map((value, axis) => Number(value) + step[axis]));

/**
 * Makes a mode of pieces.
 * @param {Pick<Mode, 'id' | 'name' | 'tagline' | 'rules' | 'sources'> & {
 *   board: Board,
 *   sides: ReadonlyArray<number[]>,
 *   offset: (step: number[]) => { dx: number, dy: number },
 *   blast: (cell: CellId) => CellId[],
 *   topText: string,
 * }} definition Description; the board, the steps to the neighbours clockwise, the same steps on screen in
 * tiles, the cells around a cell that an explosion clears, and the text of the highest number.
 * @returns {Mode} The mode.
 */
function placeMode({ board, sides, offset, blast, topText, ...description }) {
  const near = neighbours(board);
  const open = new Set(board.open);

  /** @type {(piece: Piece, cell: CellId) => CellId[]} Cells of a piece whose first part lies in a cell. */
  const cellsOf = ({ side }, cell) => [cell, stepFrom(cell, sides[side])];

  /** @type {(state: SlideState, piece: Piece) => CellId[][]} Every place for a piece the way it is turned. */
  const placesFor = (state, piece) => {
    const taken = tilesByCell(state);
    const isFree = (/** @type {CellId} */ cell) => open.has(cell) && !taken.has(cell);
    return board.open
      .filter((cell) => cellsOf(piece, cell).slice(0, piece.values.length).every(isFree))
      .map((cell) => [cell]);
  };

  /** @type {(state: SlideState) => boolean} Whether the piece has a place in any position. */
  const fitsTurned = (state) =>
    state.piece.values.length > 1 && sides.some((_, side) => placesFor(state, { ...state.piece, side }).length > 0);

  /**
   * Joins the group of a block, and what comes of it, until nothing joins.
   * @param {Turn} turn Turn.
   * @param {number} key Key of a block; one that has gone joins nothing.
   */
  function join(turn, key) {
    for (;;) {
      const block = turn.state.tiles.find((tile) => tile.key === key);
      const group = block ? groupOf(turn.state, near, block) : [];
      if (!block || group.length < JOINED) return;
      const { cell, value } = block;
      if (value === TOP) {
        const cleared = blast(cell);
        for (const tile of turn.state.tiles) if (group.includes(tile) || cleared.includes(tile.cell)) turn.remove(tile);
        turn.gain(cell, value * group.length);
      } else {
        turn.merge(group, [cell], value + 1, value * group.length);
        turn.state.best = Math.max(turn.state.best, value + 1);
      }
      turn.snap();
    }
  }

  return makeSlideMode({
    ...description,
    group: 'other',
    goal: 'Không giới hạn',
    input: 'place',
    board,
    start: 0,
    fields: {
      best: { start: () => 1, check: (value) => isCount(value) && value >= 1 && value <= TOP },
      piece: {
        start: (holder) => drawPiece(/** @type {any} */ (holder)),
        check: ({ values, side }) =>
          Array.isArray(values) &&
          (values.length === 1 || (values.length === 2 && values[0] !== values[1])) &&
          values.every((value) => isCount(value) && value >= 1 && value <= HIGHEST_NEW) &&
          isCount(side) &&
          side < sides.length,
      },
      trash: { start: () => 1, check: (value) => value === 0 || value === 1 },
    },
    isValue: (value) => isCount(value) && value >= 1 && value <= TOP,
    face: ({ value }) => ({ text: value === TOP ? topText : String(value), look: value - 1 }),
    cells: {
      targets: (state) => placesFor(state, state.piece),
      use(turn, [cell]) {
        const { piece } = turn.state;
        const cells = cellsOf(piece, cell);
        const blocks = piece.values.map((/** @type {number} */ value, /** @type {number} */ index) => turn.add(cells[index], value));
        turn.state.moves += 1;
        turn.snap();
        blocks.sort((/** @type {Tile} */ a, /** @type {Tile} */ b) => a.value - b.value);
        for (const { key } of blocks) join(turn, key);
        turn.state.piece = drawPiece(/** @type {any} */ (turn.state));
      },
    },
    tools: [
      {
        id: 'rotate',
        label: 'Xoay',
        key: 'r',
        targets: (state) => (fitsTurned(state) ? [[]] : []),
        use(turn) {
          const { piece } = turn.state;
          turn.state.piece = { ...piece, side: (piece.side + 1) % sides.length };
        },
      },
      {
        id: 'trash',
        label: 'Bỏ khối này',
        key: 'x',
        count: ({ trash }) => trash,
        targets: ({ trash }) => (trash > 0 ? [[]] : []),
        use(turn) {
          turn.state.trash -= 1;
          turn.state.piece = drawPiece(/** @type {any} */ (turn.state));
        },
      },
    ],
    pieces: ({ piece: { values, side } }) => [
      {
        label: 'Hiện tại',
        tiles: values.map((/** @type {number} */ value, /** @type {number} */ index) => ({
          text: String(value),
          look: value - 1,
          ...(index === 0 ? { dx: 0, dy: 0 } : offset(sides[side])),
        })),
      },
    ],
    note(state) {
      if (state.over || placesFor(state, state.piece).length > 0) return undefined;
      return fitsTurned(state) ? 'Khối này phải xoay mới vừa chỗ.' : 'Khối này không còn chỗ. Hãy bỏ nó.';
    },
  });
}

/** @type {(cellsText: string, topText: string, blastText: string, turnText: string) => string[]} Rules of both modes. */
const rulesFor = (cellsText, topText, blastText, turnText) => [
  `${cellsText} Đặt khối hiện tại vào ô trống; khối đã đặt đứng yên, không trượt cũng không rơi. Khối hiện tại là một khối đơn, hoặc hai khối mang số khác nhau dính liền nhau. Khối đôi xoay được, mỗi lần ${turnText}, và khối thứ nhất nằm ở ô bạn chọn.`,
  'Khi có từ 3 khối cùng số nối liền nhau qua các cạnh, cả nhóm gộp thành một khối của số tiếp theo, nằm ở ô vừa đặt. Nếu khối mới lại tạo thành nhóm từ 3 khối thì gộp tiếp. Với khối đôi, khối mang số nhỏ được xét trước, rồi đến khối kia nếu nó vẫn còn trên bàn.',
  `Các số đi từ 1 đến 6, rồi đến ${topText}, là số cao nhất và chỉ có được nhờ gộp. Từ 3 khối ${topText} nối liền nhau thì cả nhóm nổ, dọn sạch ${blastText}.`,
  `Mỗi lần gộp hoặc nổ được điểm bằng số cũ nhân với số khối trong nhóm${topText === '7' ? '' : `, ${topText} tính là 7`}. Các khối khác bị nổ lây không có điểm.`,
  'Khối đơn và khối đôi có khả năng ra như nhau. Lúc đầu chỉ có số 1 và 2; tạo được khối 4 thì có thêm số 3, tạo được 5 thêm số 4, tạo được 6 thêm số 5. Các số có khả năng ra như nhau.',
  'Mỗi ván có một lần Bỏ khối này để đổi lấy khối khác. Hết ván khi khối hiện tại không còn chỗ dù xoay thế nào và bạn đã dùng lần bỏ đó.',
];

/** @type {(reach: (dx: number, dy: number) => boolean) => (cell: CellId) => CellId[]} Cells near a cell, itself included. */
const around = (reach) => (cell) =>
  [-1, 0, 1].flatMap((dx) => [-1, 0, 1].filter((dy) => reach(dx, dy)).map((dy) => stepFrom(cell, [dx, dy])));

/** @type {Mode} Pieces on five by five square cells. */
export const placeThree = placeMode({
  id: 'place-three',
  name: 'Đặt khối, ghép ba',
  tagline: 'Đặt khối đơn và khối đôi lên bàn; 3 khối cùng số thành số tiếp theo.',
  rules: rulesFor('Bàn 5×5, lúc đầu trống.', 'M', 'vùng 3×3 quanh ô vừa đặt', 'một góc vuông'),
  sources: [
    'https://www.levelwinner.com/merged-tips-tricks-cheats-to-get-a-super-high-score/',
    'https://sirusgaming.com/merged-review',
  ],
  board: rectBoard(5, 5),
  sides: SQUARE_SIDES,
  offset: ([dx, dy]) => ({ dx, dy }),
  blast: around(() => true),
  topText: 'M',
});

/** @type {Mode} The same on nineteen hexagonal cells. */
export const placeThreeHex = placeMode({
  id: 'place-three-hex',
  name: 'Đặt khối lục giác, ghép ba',
  tagline: 'Ghép ba trên bàn 19 ô lục giác, khối đôi xoay được 6 hướng.',
  rules: rulesFor('Bàn lục giác 19 ô, mỗi cạnh 3 ô, lúc đầu trống.', '7', 'ô vừa đặt và 6 ô quanh nó', '60 độ'),
  sources: ['https://apps.apple.com/us/app/-/id1151098638', 'https://apps.apple.com/us/app/make7-hexa-puzzle/id1095539172'],
  board: hexBoard(hexagonCells(3)),
  sides: HEX_SIDES,
  offset: ([q, r]) => ({ dx: q + r / 2, dy: (r * Math.sqrt(3)) / 2 }),
  blast: around((q, r) => Math.abs(q + r) <= 1),
  topText: '7',
});
