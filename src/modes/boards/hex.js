import { isCount } from '../core/checks.js';
import { CORNER_WAYS, hexagonCells, hexBoard, SIX_WAYS } from '../core/boards.js';
import { ladderFace, numberFace } from '../core/face.js';
import { anyOrder, equalTiles } from '../core/recipes.js';
import { chance, weighted } from '../core/rng.js';
import { FULL_TEXT, goalText, LOSS_TEXT, newTilesText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { pairMode } from './pair-mode.js';

/** @typedef {import('../core/turn.js').Turn} Turn */

const BAIQIANG = 'https://github.com/Baiqiang/2048-hexagon';
const HOEKRI = 'https://github.com/Hoekri/Hexagonal-2048';
const TORCOSTE = 'https://github.com/torcoste/hex2048-svelte';
const FERALON = 'https://github.com/feralonsomaccari/2048-hexagon';
const COMPENDIUM = 'https://github.com/mathcookie17/The-2048-Power-Compendium';

const SIDE_3 = hexBoard(hexagonCells(3));
const SIX_WAYS_TEXT = 'Khối trượt theo 6 hướng: trái, phải và bốn hướng chéo.';
const BIG_TEXT = `Bàn là hình lục giác mỗi cạnh 3 ô, tổng cộng 19 ô. ${SIX_WAYS_TEXT}`;

/** @type {(count: number, value: number) => (turn: Turn) => void} Starts with some tiles of one value. */
const startWith = (count, value) => (turn) => {
  turn.spawn(count, { value: () => value });
};

/** @type {(side: number, holeSide: number) => import('../core/boards.js').Board} Hexagon with a hexagonal wall inside. */
const ringBoard = (side, holeSide) =>
  hexBoard(hexagonCells(side), { blocked: hexagonCells(holeSide).map((point) => String(point)) });

/**
 * Makes a hexagon ring whose new tiles come in batches of one value.
 * @param {Pick<import('../contract.js').Mode, 'id' | 'name' | 'tagline'> & {
 *   side: number, holeSide: number, about: string, counts: import('../core/rng.js').Weighted<number>, countsText: string, fours: number,
 * }} options Description, board, odds of the size of a batch and the percentage of batches of 4s.
 * @returns {import('../contract.js').Mode} The mode.
 */
function ringMode({ side, holeSide, about, counts, countsText, fours, ...description }) {
  return makeSlideMode({
    ...description,
    group: 'hex',
    rules: [
      `${about} Khối dừng ở bức tường giữa bàn, không đi xuyên hay gộp qua được. ${SIX_WAYS_TEXT}`,
      PAIRS_TEXT,
      `Ván mới có sẵn 3 khối 2. Sau mỗi lượt có khối di chuyển hoặc gộp, ${countsText} hiện ở ô trống ngẫu nhiên. Các khối ra cùng lượt mang cùng một số: đều là 2 (${100 - fours}%) hoặc đều là 4 (${fours}%). ${FULL_TEXT}`,
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: [
      `${FERALON}/blob/HEAD/src/config/gameConfig.ts`,
      `${FERALON}/blob/HEAD/src/utils/generateTiles.ts`,
    ],
    board: ringBoard(side, holeSide),
    target: 2048,
    start: startWith(3, 2),
    spawn(turn) {
      const count = weighted(turn.state, counts);
      const value = chance(turn.state, fours / 100) ? 4 : 2;
      turn.spawn(count, { value: () => value });
    },
  });
}

/** Fibonacci numbers from 1, 2 up to the last one that is still exact. */
const FIBONACCI = [1, 2];
while (FIBONACCI[FIBONACCI.length - 1] + FIBONACCI[FIBONACCI.length - 2] <= Number.MAX_SAFE_INTEGER) {
  FIBONACCI.push(FIBONACCI[FIBONACCI.length - 1] + FIBONACCI[FIBONACCI.length - 2]);
}

/** 1, 3, 9... within the exact numbers. */
const POWERS_OF_THREE = Array.from({ length: 34 }, (_, power) => 3 ** power);

/** @type {(value: number) => boolean} 1, 2, 4... */
const isPowerFromOne = (value) => isCount(value) && Number.isInteger(Math.log2(value));

/** @type {import('../contract.js').Mode[]} Boards of hexagonal cells. */
export default [
  pairMode({
    id: 'hex-19',
    group: 'hex',
    name: 'Lục giác 19 ô',
    tagline: 'Ô lục giác, vuốt được theo 6 hướng.',
    about: [BIG_TEXT],
    sources: ['https://github.com/Baiqiang/2048-hexagon2', 'https://github.com/games242526/2048-hexagon'],
    board: SIDE_3,
    target: 2048,
  }),
  pairMode({
    id: 'hex-19-double',
    group: 'hex',
    name: 'Lục giác, thêm 2 khối',
    tagline: 'Mỗi lượt bàn nhận hai khối mới thay vì một.',
    about: [BIG_TEXT],
    sources: ['https://github.com/xujustinj/hexagonal-2048', 'https://github.com/jeffhou/hex-2048'],
    board: SIDE_3,
    table: [
      [2, 80],
      [4, 20],
    ],
    start: 3,
    spawn: 2,
    target: 2048,
  }),
  makeSlideMode({
    id: 'hex-ring-18',
    group: 'hex',
    name: 'Lục giác bịt tâm',
    tagline: 'Ô chính giữa là bức tường chắn ngang các hàng.',
    rules: [
      `Bàn là hình lục giác mỗi cạnh 3 ô, ô chính giữa là tường nên còn 18 ô. Khối dừng ở tường, không đi xuyên hay gộp qua được. ${SIX_WAYS_TEXT}`,
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, một khối mới hiện ở ô trống ngẫu nhiên, và 75% số lượt có thêm khối thứ hai. Mỗi khối mang số 2 (90%) hoặc 4 (10%).',
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: [BAIQIANG],
    board: ringBoard(3, 1),
    target: 2048,
    spawn: (turn) => 1 + Number(chance(turn.state, 0.75)),
  }),
  makeSlideMode({
    id: 'hex-7',
    group: 'hex',
    name: 'Lục giác tí hon',
    tagline: 'Chỉ có 7 ô, mục tiêu 128.',
    rules: [
      `Bàn là hình lục giác mỗi cạnh 2 ô, tổng cộng 7 ô. ${SIX_WAYS_TEXT}`,
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối 2. Sau mỗi lượt có khối di chuyển hoặc gộp, một khối mới hiện ở ô trống ngẫu nhiên, mang số 2 (80%) hoặc 4 (20%).',
      SCORE_TEXT,
      goalText(128),
    ],
    goal: '128',
    sources: [FERALON, 'https://github.com/Jacob120/hexagon_game_v2'],
    board: hexBoard(hexagonCells(2)),
    table: [
      [2, 80],
      [4, 20],
    ],
    start: startWith(2, 2),
    target: 128,
  }),
  pairMode({
    id: 'hex-37',
    group: 'hex',
    name: 'Lục giác 37 ô',
    tagline: 'Bàn lớn, mỗi lượt thêm 3 khối, mục tiêu 8192.',
    about: [`Bàn là hình lục giác mỗi cạnh 4 ô, tổng cộng 37 ô. ${SIX_WAYS_TEXT}`],
    sources: [TORCOSTE, 'https://github.com/marianapatcosta/my-hex-2048-game'],
    board: hexBoard(hexagonCells(4)),
    start: 3,
    spawn: 3,
    target: 8192,
  }),
  pairMode({
    id: 'hex-61',
    group: 'hex',
    name: 'Lục giác 61 ô',
    tagline: 'Bàn khổng lồ, mỗi lượt thêm 5 khối.',
    about: [`Bàn là hình lục giác mỗi cạnh 5 ô, tổng cộng 61 ô. ${SIX_WAYS_TEXT}`],
    sources: [TORCOSTE],
    board: hexBoard(hexagonCells(5)),
    start: 5,
    spawn: 5,
    target: 16384,
  }),
  ringMode({
    id: 'hex-ring-30',
    name: 'Vành lục giác 30 ô',
    tagline: 'Lõi 7 ô là tường, khối mới ra theo cụm cùng số.',
    side: 4,
    holeSide: 2,
    about: 'Bàn là hình lục giác mỗi cạnh 4 ô, 7 ô ở giữa là tường nên còn 30 ô.',
    counts: [
      [1, 40],
      [2, 60],
    ],
    countsText: '1 khối mới (40%) hoặc 2 khối mới (60%)',
    fours: 20,
  }),
  ringMode({
    id: 'hex-ring-42',
    name: 'Vành lục giác 42 ô',
    tagline: 'Lõi 19 ô là tường, mỗi lượt thêm tới 3 khối.',
    side: 5,
    holeSide: 3,
    about: 'Bàn là hình lục giác mỗi cạnh 5 ô, 19 ô ở giữa là tường nên còn 42 ô.',
    counts: [
      [1, 15],
      [2, 75],
      [3, 10],
    ],
    countsText: '1 khối mới (15%), 2 khối mới (75%) hoặc 3 khối mới (10%)',
    fours: 25,
  }),
  pairMode({
    id: 'hex-lopsided-12',
    group: 'hex',
    name: 'Lục giác lệch 12 ô',
    tagline: 'Bàn méo với các hàng 3, 4, 3 và 2 ô.',
    about: [`Bàn có 12 ô lục giác xếp thành bốn hàng 3, 4, 3 và 2 ô. ${SIX_WAYS_TEXT}`],
    sources: [HOEKRI],
    board: hexBoard([
      [0, 0],
      [1, 0],
      [2, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [2, 1],
      [-1, 2],
      [0, 2],
      [1, 2],
      [-1, 3],
      [0, 3],
    ]),
    table: [[2, 1]],
    start: 1,
    target: 512,
  }),
  pairMode({
    id: 'hex-triangle-15',
    group: 'hex',
    name: 'Tam giác ô lục giác',
    tagline: '15 ô lục giác xếp thành hình tam giác chúc xuống.',
    about: [`Bàn có 15 ô lục giác xếp thành năm hàng 5, 4, 3, 2 và 1 ô. ${SIX_WAYS_TEXT}`],
    sources: [HOEKRI, COMPENDIUM],
    board: hexBoard(hexagonCells(5).filter(([q, r]) => q >= 0 && r >= 0)),
    target: 2048,
  }),
  pairMode({
    id: 'hex-19-ones',
    group: 'hex',
    name: 'Lục giác từ 1 đến 16384',
    tagline: 'Bắt đầu từ khối 1, đường tới 16384 dài hơn hẳn.',
    about: [`${BIG_TEXT} Mục tiêu 16384 rất khó đạt.`],
    sources: ['https://github.com/rudradevbasak/16384_hex/blob/gh-pages/js/game_manager.js'],
    board: SIDE_3,
    table: [
      [1, 75],
      [2, 18.75],
      [4, 6.25],
    ],
    target: 16384,
    isValue: isPowerFromOne,
    face: ({ value }) => numberFace(value, Math.log2(value)),
  }),
  makeSlideMode({
    id: 'hex-19-fibonacci',
    group: 'hex',
    name: 'Lục giác Fibonacci',
    tagline: 'Gộp hai số Fibonacci liền nhau: 2 với 3 ra 5.',
    rules: [
      BIG_TEXT,
      'Vuốt để đẩy mọi khối về một phía. Hai khối mang hai số liền nhau trong dãy 1, 2, 3, 5, 8, 13, 21... gộp thành tổng của chúng, theo thứ tự nào cũng được. Hai khối 1 gộp thành 2; các cặp cùng số khác không gộp.',
      'Các cặp ở gần mép đích gộp trước. Khối vừa gộp không gộp thêm trong lượt đó.',
      newTilesText(1, 1, [[1, 1]]),
      SCORE_TEXT,
      goalText(2584),
    ],
    goal: '2584',
    sources: [`${HOEKRI}/blob/main/main.py`],
    board: SIDE_3,
    recipes: [
      anyOrder(2, ([small, large]) => {
        const isPair = (small === 1 && large === 1) || FIBONACCI.indexOf(large) === FIBONACCI.indexOf(small) + 1;
        return isPair ? small + large : null;
      }),
    ],
    table: [[1, 1]],
    start: 1,
    target: 2584,
    isValue: (value) => FIBONACCI.includes(value),
    face: ladderFace(FIBONACCI),
  }),
  makeSlideMode({
    id: 'hex-19-triples',
    group: 'hex',
    name: 'Lục giác gộp ba',
    tagline: 'Phải có ba khối cùng số thẳng hàng mới gộp được.',
    rules: [
      BIG_TEXT,
      'Vuốt để đẩy mọi khối về một phía. Ba khối cùng số nằm liền nhau trên một hàng theo hướng vuốt gộp thành một khối gấp ba; hai khối cùng số thì không gộp.',
      'Bộ ba ở gần mép đích gộp trước. Khối vừa gộp không gộp thêm trong lượt đó.',
      newTilesText(1, 1, [[1, 1]]),
      SCORE_TEXT,
      goalText(243),
    ],
    goal: '243',
    sources: [`${HOEKRI}/blob/main/main.py`],
    board: SIDE_3,
    recipes: [equalTiles(3)],
    table: [[1, 1]],
    start: 1,
    target: 243,
    isValue: (value) => POWERS_OF_THREE.includes(value),
    face: ladderFace(POWERS_OF_THREE),
  }),
  makeSlideMode({
    id: 'hex-triples-pairs',
    group: 'hex',
    name: 'Lục giác, ba rồi hai',
    tagline: 'Ba khối 1 ra khối 3, từ 3 trở lên gộp theo cặp.',
    rules: [
      'Bàn là hình lục giác mỗi cạnh 3 ô, tổng cộng 19 ô, nhưng chỉ vuốt được 4 hướng: trái, phải, chéo lên phải và chéo xuống trái.',
      'Vuốt để đẩy mọi khối về một phía. Ba khối 1 liền nhau theo hướng vuốt gộp thành khối 3; hai khối 1 không gộp. Từ 3 trở lên, hai khối cùng số chạm nhau gộp thành khối gấp đôi: 6, 12, 24...',
      'Nhóm ở gần mép đích gộp trước. Khối vừa gộp không gộp thêm trong lượt đó.',
      newTilesText(2, 1, [
        [1, 90],
        [3, 10],
      ]),
      `${SCORE_TEXT} Không có mục tiêu cố định: hãy đi xa nhất có thể. ${LOSS_TEXT}`,
    ],
    goal: 'Không giới hạn',
    sources: [
      'https://github.com/Glukascewic1/yet-another-2048-variant/blob/HEAD/js/game_manager.js',
      'https://github.com/Glukascewic1/yet-another-2048-variant/blob/HEAD/js/grid.js',
    ],
    board: hexBoard(hexagonCells(3), { directions: ['left', 'right', 'up-right', 'down-left'] }),
    recipes: [
      equalTiles(3, (value) => (value === 1 ? 3 : null)),
      equalTiles(2, (value) => (value === 1 ? null : value * 2)),
    ],
    table: [
      [1, 90],
      [3, 10],
    ],
    isValue: (value) => value === 1 || isPowerFromOne(value / 3),
    face: ({ value }) => numberFace(value, value === 1 ? 0 : Math.log2(value / 3) + 1),
  }),
  pairMode({
    id: 'hex-twelve-ways',
    group: 'hex',
    name: 'Lục giác 12 hướng',
    tagline: 'Thêm 6 hướng đi qua góc ô, mục tiêu 4096.',
    about: [
      'Bàn là hình lục giác mỗi cạnh 3 ô, tổng cộng 19 ô. Ngoài 6 hướng qua cạnh ô còn có 6 hướng qua góc ô: lên, xuống và bốn hướng chếch.',
      'Khi đi qua góc, khối lách giữa hai ô kề để sang ô nằm ngay sau chúng. Hai khối cùng số thẳng hàng theo hướng đó cũng gộp được dù không có cạnh chung.',
    ],
    sources: [COMPENDIUM],
    board: hexBoard(hexagonCells(3), { directions: [...SIX_WAYS, ...CORNER_WAYS] }),
    target: 4096,
  }),
];
