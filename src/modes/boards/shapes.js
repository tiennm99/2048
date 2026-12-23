import { DIAGONAL_WAYS, gridBoard, rectBoard, rememberBoard, squareStep, torusBoard } from '../core/boards.js';
import { isPowerOfTwo } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { equalTiles } from '../core/recipes.js';
import { chance, pick, weighted } from '../core/rng.js';
import { goalText, newTilesText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE } from '../core/turn.js';
import { pairMode } from './pair-mode.js';

/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */

const COMPENDIUM = 'https://github.com/mathcookie17/The-2048-Power-Compendium';

const STONES_SIZE = 6;
const STONE_CELLS = rectBoard(STONES_SIZE, STONES_SIZE).open;
const stonesBoard = rememberBoard((/** @type {string[]} */ blocked) => rectBoard(STONES_SIZE, STONES_SIZE, { blocked }));

const TUNNEL_START = Object.freeze(['0,0', '1,0', '0,1', '1,1']);
const tunnelBoard = rememberBoard((/** @type {string[]} */ cells) =>
  gridBoard(cells.map((cell) => /** @type {[number, number]} */ (cell.split(',').map(Number)))),
);
const chargesOf = (/** @type {Tile} */ tile) => tile.charge ?? 0;

/** @type {(row: number) => number} For a row of the wrap-around board, the column just left of its wall. */
const rowSeam = (row) => (row < 2 ? 0 : 2);
/** @type {(column: number) => number} For a column of it, the row just above its wall. */
const columnSeam = (column) => (column < 2 ? 2 : 0);
const TORUS_SIZE = 4;
const TORUS_WALLS = Array.from({ length: TORUS_SIZE }, (_, line) => {
  const [x, y] = [rowSeam(line) + 1, columnSeam(line) + 1];
  return [
    { x1: x, y1: line, x2: x, y2: line + 1 },
    { x1: line, y1: y, x2: line + 1, y2: y },
  ];
}).flat();

/**
 * Makes the content of a new tile of the growing board. A number seen for the first time brings a charge.
 * @param {Turn} turn Turn; remembers the number.
 * @param {number} value Number.
 * @param {number} kept Charges left over from the merged tiles.
 * @returns {import('../core/recipes.js').Made} Content.
 */
function chargedTile(turn, value, kept) {
  const isNew = !turn.state.seen.includes(value);
  if (isNew) turn.state.seen = [...turn.state.seen, value];
  const charge = kept + Number(isNew);
  return charge > 0 ? { value, charge } : value;
}

/**
 * Puts cells in reading order.
 * @param {readonly string[]} cells Cell ids 'x,y'.
 * @returns {string[]} New list.
 */
function inReadingOrder(cells) {
  return cells
    .map((cell) => cell.split(',').map(Number))
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .map(String);
}

/**
 * Slides on the growing board. Every run of cells is handled alone, the one nearest the wall end first:
 * its leading tile spends a charge to dig one cell beyond the end, and then the run slides.
 * @param {Turn} turn Turn.
 * @returns {boolean} Whether the swipe is legal.
 */
function digAndSlide(turn) {
  const dir = /** @type {string} */ (turn.dir);
  const lines = turn.board.lines[dir];
  // Lines come in reading order of their wall ends, which is far to near for these two directions.
  const runs = dir === 'right' || dir === 'down' ? lines.toReversed() : lines;
  const dug = runs.map((run) => {
    const leader = run.map((cell) => turn.tileAt(cell)).find((tile) => tile !== undefined);
    if (!leader || chargesOf(leader) === 0) return run;
    const cell = squareStep(run[0], dir);
    const left = chargesOf(leader) - 1;
    turn.state.cells = inReadingOrder([...turn.state.cells, cell]);
    turn.move(turn.change(leader, left > 0 ? { value: leader.value, charge: left } : leader.value), cell);
    return [cell, ...run];
  });
  turn.board = tunnelBoard(turn.state.cells);
  return turn.slide(dug);
}

/**
 * Checks the cells of the growing board: every charge ever given is either still on a tile or was spent
 * on exactly one cell.
 * @param {any} cells Data from storage.
 * @param {SlideState} state State it belongs to.
 * @returns {boolean} Whether it is possible.
 */
function areTunnelCells(cells, state) {
  const unspent = state.tiles.reduce((sum, tile) => sum + chargesOf(tile), 0);
  return (
    Array.isArray(cells) &&
    cells.length === TUNNEL_START.length + state.seen.length - unspent &&
    TUNNEL_START.every((cell) => cells.includes(cell)) &&
    cells.every((cell) => typeof cell === 'string' && /^-?\d{1,2},-?\d{1,2}$/.test(cell)) &&
    new Set(cells).size === cells.length &&
    String(inReadingOrder(cells)) === String(cells)
  );
}

/** @type {import('../contract.js').Mode[]} Boards of square cells in other shapes. */
export default [
  makeSlideMode({
    id: 'round-24',
    group: 'shape',
    name: 'Bàn tròn 24 ô',
    tagline: 'Bàn 6×6 gọt bốn góc cho tròn.',
    rules: [
      'Bàn là hình vuông 6×6 bỏ 3 ô ở mỗi góc, còn các hàng 2, 4, 6, 6, 4 và 2 ô. Khối trong mỗi hàng, mỗi cột dồn về đầu của chính hàng, cột đó.',
      PAIRS_TEXT,
      'Ván mới có sẵn 1 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, một khối mới hiện ở ô trống ngẫu nhiên, và 10% số lượt có thêm khối thứ hai. Hai phần ba số khối mới là 2, còn lại là 4.',
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://github.com/i8sumPi/2048-circle/blob/master/move.js'],
    board: rectBoard(6, 6, { has: (x, y) => Math.abs(x - 2.5) + Math.abs(y - 2.5) <= 3 }),
    table: [
      [2, 2],
      [4, 1],
    ],
    start: 1,
    spawn: (turn) => 1 + Number(chance(turn.state, 0.1)),
    target: 2048,
  }),
  pairMode({
    id: 'diamond-13',
    group: 'shape',
    name: 'Bàn kim cương',
    tagline: '13 ô hình thoi, mục tiêu 512.',
    about: ['Bàn hình thoi có năm hàng 1, 3, 5, 3 và 1 ô.'],
    sources: [COMPENDIUM],
    board: rectBoard(5, 5, { has: (x, y) => Math.abs(x - 2) + Math.abs(y - 2) <= 2 }),
    target: 512,
  }),
  pairMode({
    id: 'checkerboard-13',
    group: 'shape',
    name: 'Bàn cờ đi chéo',
    tagline: 'Chỉ có các ô cùng màu, khối chỉ trượt chéo.',
    about: ['Bàn 5×5 chỉ giữ 13 ô cùng màu như trên bàn cờ. Khối chỉ trượt theo bốn hướng chéo và không bao giờ vào các chỗ khuyết.'],
    sources: [COMPENDIUM],
    board: rectBoard(5, 5, { has: (x, y) => (x + y) % 2 === 0, directions: DIAGONAL_WAYS }),
    target: 512,
  }),
  pairMode({
    id: 'center-block-24',
    group: 'shape',
    name: 'Chốt giữa 5×5',
    tagline: 'Một khối đá cố định chắn ngay giữa bàn 5×5.',
    about: ['Bàn 5×5 có ô chính giữa là đá cố định. Khối dừng ở đó, không đi xuyên hay gộp qua được.'],
    sources: ['https://ar5iv.labs.arxiv.org/html/1505.04274'],
    board: rectBoard(5, 5, { blocked: ['2,2'] }),
    target: 1024,
  }),
  pairMode({
    id: 'stones-6x6',
    group: 'shape',
    name: 'Đá ngẫu nhiên 6×6',
    tagline: 'Mỗi ván có hai tảng đá nằm ở chỗ khác nhau.',
    about: [
      'Bàn 6×6 có hai ô ngẫu nhiên là đá cố định suốt ván. Khối dừng ở đá, không đi xuyên hay gộp qua được; khối mới không hiện ở ô đá.',
    ],
    sources: [
      'https://github.com/marekciupak/game2048/blob/HEAD/lib/game2048/grid/row.ex',
      'https://github.com/MajoDurco/2048/blob/HEAD/server/src/game/board.ts',
    ],
    board: (state) => stonesBoard(state.stones),
    directions: rectBoard(STONES_SIZE, STONES_SIZE).directions,
    fields: {
      stones: {
        start(holder) {
          const first = pick(holder, STONE_CELLS);
          return [first, pick(holder, STONE_CELLS.filter((cell) => cell !== first))];
        },
        check: (stones) =>
          Array.isArray(stones) &&
          stones.length === 2 &&
          stones[0] !== stones[1] &&
          stones.every((cell) => STONE_CELLS.includes(cell)),
      },
    },
    target: 2048,
  }),
  pairMode({
    id: 'torus-4x4',
    group: 'shape',
    name: 'Bàn nối mép',
    tagline: 'Ra khỏi mép này thì vào lại từ mép đối diện.',
    about: [
      'Bàn 4×4 có mép trái nối với mép phải, mép trên nối với mép dưới. Khối đi xuyên qua mép, chỉ bị chặn bởi khối khác hoặc bởi vách, là các vạch vẽ trên bàn; hai khối không gộp qua vách. Mỗi hàng và mỗi cột có đúng một vách.',
      'Vách của hàng 1 và 2 nằm giữa cột 1 và cột 2; của hàng 3 và 4 nằm giữa cột 3 và cột 4. Vách của cột 1 và 2 nằm giữa hàng 3 và hàng 4; của cột 3 và 4 nằm giữa hàng 1 và hàng 2. Khi vuốt, khối dồn về phía vách, nên vách chính là mép đích.',
    ],
    sources: ['https://github.com/byost/torus2048/blob/master/js/game_manager.js'],
    board: torusBoard(TORUS_SIZE, rowSeam, columnSeam),
    walls: () => TORUS_WALLS,
    target: 2048,
  }),
  makeSlideMode({
    id: 'tunnels',
    group: 'shape',
    name: 'Bàn tự đào rộng',
    tagline: 'Bắt đầu 2×2, khối đào thêm ô ở mép bàn.',
    rules: [
      'Bàn bắt đầu với 2×2 ô. Mỗi khi một số xuất hiện lần đầu trong ván, dù là khối mới hay khối vừa gộp, khối đó nhận 1 lượt đào, ghi bằng số nhỏ ở góc. Khi gộp, lượt đào chưa dùng được cộng dồn vào khối mới.',
      'Khi vuốt, xét từng dãy ô liền nhau. Nếu khối gần mép đích nhất của dãy còn lượt đào, nó đào thêm một ô ngay ngoài đầu dãy, bước vào đó và mất 1 lượt đào. Ô mới ở lại vĩnh viễn. Mỗi dãy đào nhiều nhất một ô mỗi lượt.',
      `Đào xong, các khối trong dãy trượt và gộp như thường. Hai dãy riêng không chạm tới nhau trong lượt đó, dù ô mới đã nối chúng lại. ${PAIRS_TEXT}`,
      `${newTilesText(1, 1, CLASSIC_TABLE)} Lượt chỉ đào thêm ô cũng được tính.`,
      SCORE_TEXT,
      'Gộp được khối 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi không hướng nào còn trượt, gộp hay đào được. Bàn luôn chật nên mục tiêu này rất khó đạt.',
    ],
    goal: '2048',
    sources: ['https://www.cesoid.com/2048/tunneling'],
    board: (state) => tunnelBoard(state.cells),
    directions: rectBoard(2, 2).directions,
    recipes: [equalTiles(2, (value, [near, far], turn) => chargedTile(turn, value * 2, chargesOf(near) + chargesOf(far)))],
    value: (turn) => chargedTile(turn, weighted(turn.state, CLASSIC_TABLE), 0),
    start: 1,
    slide: digAndSlide,
    target: 2048,
    fields: {
      seen: {
        start: () => [],
        check: (seen, state) =>
          Array.isArray(seen) &&
          seen.every(isPowerOfTwo) &&
          new Set(seen).size === seen.length &&
          state.tiles.every((tile) => seen.includes(tile.value)),
      },
      cells: { start: () => [...TUNNEL_START], check: areTunnelCells },
    },
    tags: { charge: (charge) => charge === undefined || (Number.isSafeInteger(charge) && charge > 0) },
    face: (tile) => ({
      ...numberFace(tile.value),
      ...(tile.charge && { note: String(tile.charge), label: `${tile.value}, còn ${tile.charge} lượt đào` }),
    }),
  }),
];
