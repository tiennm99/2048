import { triangleBoard } from '../core/boards.js';
import { weighted } from '../core/rng.js';
import { goalText, newTilesText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';

/** @typedef {import('../core/turn.js').Turn} Turn */

const HALAEI = 'https://github.com/halaei/2048/blob/master/js/have_fun.js';
const WAYS_TEXT =
  'Ô là các tam giác nhỏ, xen kẽ ngửa và úp. Khối trượt theo 6 hướng song song với ba cạnh bàn: trái, phải và bốn hướng chéo; đường đi luồn qua các ô chung cạnh, lúc ngửa lúc úp.';

/** @type {(count: number) => (turn: Turn) => void} Adds tiles that also score their own value. */
const scoredTiles = (count) => (turn) => {
  for (const tile of turn.spawn(count)) turn.gain(tile.cell, tile.value);
};

/** @type {import('../contract.js').Mode[]} Boards of triangular cells. */
export default [
  makeSlideMode({
    id: 'triangle-16',
    group: 'shape',
    name: 'Tam giác 16 ô',
    tagline: 'Ô tam giác thật, khối trượt ngoằn ngoèo theo 6 hướng.',
    rules: [
      `Bàn là một tam giác lớn có bốn hàng 1, 3, 5 và 7 ô. ${WAYS_TEXT}`,
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối, một ở ô ngửa và một ở ô úp, mỗi khối là 2 hoặc 4 với khả năng như nhau. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, mang số 2 (90%) hoặc 4 (10%).',
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://github.com/Caijiqwq/triangle-2048', 'https://github.com/halaei/2048'],
    board: triangleBoard(4),
    target: 2048,
    start(turn) {
      for (const shape of ['tri-up', 'tri-down']) {
        const cells = new Set(turn.board.cells.filter((cell) => cell.shape === shape).map((cell) => cell.id));
        turn.spawn(1, {
          where: (cell) => cells.has(cell),
          value: ({ state }) =>
            weighted(state, [
              [2, 1],
              [4, 1],
            ]),
        });
      }
    },
  }),
  makeSlideMode({
    id: 'triangle-9',
    group: 'shape',
    name: 'Tam giác 9 ô',
    tagline: 'Tam giác nhỏ, khối mới hiện ra cũng được điểm.',
    rules: [
      `Bàn là một tam giác lớn có ba hàng 1, 3 và 5 ô. ${WAYS_TEXT}`,
      PAIRS_TEXT,
      newTilesText(2, 1, [[2, 1]]),
      `${SCORE_TEXT} Mỗi khối mới hiện ra, kể cả hai khối đầu ván, cũng được cộng điểm bằng số của nó.`,
      goalText(128),
    ],
    goal: '128',
    sources: [HALAEI],
    board: triangleBoard(3),
    table: [[2, 1]],
    target: 128,
    start: scoredTiles(2),
    spawn: scoredTiles(1),
  }),
  makeSlideMode({
    id: 'triangle-25',
    group: 'shape',
    name: 'Tam giác 25 ô',
    tagline: 'Tam giác lớn, mỗi lượt thêm hai khối 4 hoặc 8.',
    rules: [
      `Bàn là một tam giác lớn có năm hàng 1, 3, 5, 7 và 9 ô. ${WAYS_TEXT}`,
      PAIRS_TEXT,
      newTilesText(3, 2, [
        [4, 90],
        [8, 10],
      ]),
      `${SCORE_TEXT} Mỗi khối mới hiện ra, kể cả ba khối đầu ván, cũng được cộng điểm bằng số của nó.`,
      goalText(2048),
    ],
    goal: '2048',
    sources: [HALAEI],
    board: triangleBoard(5),
    table: [
      [4, 90],
      [8, 10],
    ],
    target: 2048,
    start: scoredTiles(3),
    spawn: scoredTiles(2),
  }),
];
