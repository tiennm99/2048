import { rectBoard } from '../core/boards.js';
import { isBagOf, isCount } from '../core/checks.js';
import { ladderFace, numberFace } from '../core/face.js';
import { equalTiles } from '../core/recipes.js';
import { goalText, LOSS_TEXT, newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { atEveryPower, SLIDE_TEXT, sumMode, TRIPLES_FIRST_TEXT } from './sum-mode.js';

/** @typedef {import('../core/recipes.js').Recipe} Recipe */

const COMPENDIUM = 'https://github.com/mathcookie17/The-2048-Power-Compendium';
const TRIPLE_TEXT = 'Ba khối cùng số chạm nhau gộp thành một khối gấp ba. Hai khối cùng số thì chưa gộp.';

/**
 * Lists the powers of a base from 1, as far as they are exact.
 * @param {number} base Base.
 * @returns {number[]} Powers.
 */
const powersOf = (base) => atEveryPower(base, [[1]]).flat();

const POWERS_OF_THREE = powersOf(3);
const ONES_AND_THREES = /** @type {const} */ ([
  [1, 90],
  [3, 10],
]);

const BASES = [2, 3, 4, 5, 6];
const BIG = 1000;
const BIG_KINDS = 4;
const kindOf = (/** @type {{ value: number, base?: number }} */ { value, base }) => `${value}:${base}`;
/** Every tile of the mode with free bases but the 1, in rising order. */
const KINDS = BASES.flatMap((base) =>
  powersOf(base)
    .slice(1)
    .map((value) => ({ value, base })),
)
  .sort((a, b) => a.value - b.value || a.base - b.base)
  .map(kindOf);
const BIG_ONES = KINDS.filter((kind) => Number.parseInt(kind, 10) >= BIG);
const isListOfBig = isBagOf(BIG_ONES);

/** @type {Recipe} A run of 1s chooses its base; any other tile needs as many equal ones as its base. */
function inOwnBase(rest) {
  const [{ value, base }] = rest;
  const end = rest.findIndex((tile) => tile.value !== value || tile.base !== base);
  const run = end < 0 ? rest.length : end;
  if (value === 1) return run < 2 ? null : { take: run, make: { value: run, base: run } };
  return run < base ? null : { take: base, make: { value: value * base, base } };
}

/** @type {import('../contract.js').Mode[]} Tiles that triple, or that climb the powers of another base. */
export default [
  sumMode({
    id: 'triples-81',
    group: 'merge',
    name: 'Bộ ba 3×3',
    tagline: 'Phải kín cả hàng ba khối bằng nhau mới gộp được.',
    about: [
      `${TRIPLE_TEXT} Bàn chỉ có 3 cột và 3 hàng, nên muốn gộp phải có trọn một hàng hoặc một cột bằng nhau.`,
      'Trên bàn nhỏ thế này, 27 đã là khó. Khối 81 dành cho người thật kiên nhẫn và may mắn.',
    ],
    sources: ['https://github.com/Glukascewic1/3x3x3'],
    size: 3,
    groups: atEveryPower(3, [[1, 1, 1]]),
    table: ONES_AND_THREES,
    target: 27,
  }),
  sumMode({
    id: 'triples-243',
    group: 'merge',
    name: 'Bộ ba 5×5',
    tagline: 'Ba khối bằng nhau mới gộp, và gộp thành gấp ba.',
    about: [TRIPLE_TEXT],
    sources: ['https://github.com/mishop/243', 'https://github.com/gold5472/243'],
    size: 5,
    groups: atEveryPower(3, [[1, 1, 1]]),
    table: ONES_AND_THREES,
    target: 243,
  }),
  sumMode({
    id: 'triples-6561',
    group: 'merge',
    name: 'Bộ ba nối chuỗi 6×6',
    tagline: 'Gộp liền nhiều lượt để điểm thưởng tăng dần.',
    about: [
      TRIPLE_TEXT,
      'Các lượt gộp liên tiếp tạo thành chuỗi. Từ lượt thứ hai của chuỗi, bạn được thưởng thêm 10% điểm của lượt, lượt thứ ba 20%, lượt thứ tư 30%, cứ thế tăng, làm tròn xuống. Một lượt không gộp gì sẽ cắt chuỗi.',
    ],
    sources: ['https://github.com/ZeroMarker/6561'],
    size: 6,
    groups: atEveryPower(3, [[1, 1, 1]]),
    table: [[3, 1]],
    target: 6561,
    fields: { combo: { start: () => 0, check: isCount } },
    beforeSpawn(turn) {
      turn.state.combo = turn.made.length > 0 ? turn.state.combo + 1 : 0;
      if (turn.state.combo < 2) return;
      const points = turn.made.reduce((sum, merge) => sum + merge.points, 0);
      turn.gain(turn.made[0].tiles[0].cell, Math.floor((points * (turn.state.combo - 1)) / 10));
    },
    stats: (state) => [{ label: 'Chuỗi gộp', value: String(state.combo) }],
  }),
  makeSlideMode({
    id: 'pair-times-three',
    group: 'merge',
    name: 'Cặp đôi nhân ba',
    tagline: 'Hai khối bằng nhau gộp thành gấp ba chứ không gấp đôi.',
    rules: [
      SLIDE_TEXT,
      'Hai khối cùng số chạm nhau gộp thành một khối gấp ba: 1, 3, 9, 27, 81... Số tăng nhanh hơn nhưng nhịp chơi giống hệt bản cổ điển, 59049 ở đây khó ngang 2048.',
      `${newTilesText(2, 1, ONES_AND_THREES)} ${SCORE_TEXT}`,
      goalText(59049),
    ],
    goal: '59049',
    sources: ['https://github.com/LinInFal/2187-game'],
    board: rectBoard(4, 4),
    recipes: [equalTiles(2, (value) => value * 3)],
    table: ONES_AND_THREES,
    target: 59049,
    isValue: (value) => POWERS_OF_THREE.includes(value),
    face: ladderFace(POWERS_OF_THREE),
  }),
  sumMode({
    id: 'powers-of-three',
    group: 'number',
    name: 'Lũy thừa của 3',
    tagline: 'Muốn lên bậc phải đi hai bước: gấp đôi rồi gấp ba.',
    about: [
      'Khối là một lũy thừa của 3 (1, 3, 9, 27...) hoặc gấp đôi số đó (2, 6, 18, 54...). Hai khối lũy thừa bằng nhau gộp thành gấp đôi: 3 với 3 thành 6.',
      'Khối gấp đôi gộp với chính lũy thừa của nó để lên bậc, bên nào trước cũng được: 6 với 3 thành 9. Hai khối gấp đôi như 6 với 6 không gộp.',
    ],
    sources: [COMPENDIUM],
    size: 4,
    groups: atEveryPower(3, [
      [1, 1],
      [1, 2],
    ]),
    table: [
      [1, 85],
      [2, 10],
      [3, 5],
    ],
    target: 2187,
  }),
  sumMode({
    id: 'powers-of-four',
    group: 'number',
    name: 'Lũy thừa của 4',
    tagline: 'Gom ba khối, thêm một khối nữa là lên bậc. Bàn 5×5.',
    about: [
      'Khối là một lũy thừa của 4 (1, 4, 16, 64...) hoặc gấp ba số đó (3, 12, 48, 192...). Ba khối lũy thừa bằng nhau gộp thành gấp ba: 4, 4 và 4 thành 12. Chỉ hai khối bằng nhau thì không gộp.',
      'Khối gấp ba gộp với chính lũy thừa của nó để lên bậc, bên nào trước cũng được: 12 với 4 thành 16.',
    ],
    sources: [COMPENDIUM],
    size: 5,
    groups: atEveryPower(4, [
      [1, 1, 1],
      [1, 3],
    ]),
    table: [
      [1, 85],
      [3, 10],
      [4, 5],
    ],
    target: 1024,
  }),
  sumMode({
    id: 'powers-of-five',
    group: 'number',
    name: 'Lũy thừa của 5',
    tagline: 'Cộng dồn trong cùng một bậc, đủ 5 phần thì lên bậc.',
    about: [
      'Mỗi bậc là một lũy thừa của 5 (1, 5, 25, 125...). Khối của một bậc mang 1, 2, 3 hoặc 4 phần của lũy thừa đó: bậc 1 có 1, 2, 3, 4; bậc 5 có 5, 10, 15, 20.',
      'Hai khối cùng bậc gộp thành tổng nếu tổng không quá 5 phần, bên nào trước cũng được: 5 với 10 thành 15. Đủ 5 phần là khối đầu tiên của bậc trên: 2 với 3 thành 5. Hai khối khác bậc không gộp, và 4 với 4 cũng không vì quá 5 phần.',
    ],
    sources: [COMPENDIUM],
    size: 4,
    groups: atEveryPower(5, [
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 2],
      [2, 3],
    ]),
    table: [
      [1, 80],
      [2, 8],
      [3, 6],
      [4, 4],
      [5, 2],
    ],
    target: 3125,
  }),
  sumMode({
    id: 'powers-of-six',
    group: 'number',
    name: 'Lũy thừa của 6',
    tagline: 'Hai đường lên bậc: ba khối gấp đôi hoặc hai khối gấp ba.',
    about: [
      'Khối là một lũy thừa của 6 (1, 6, 36, 216...), gấp đôi (2, 12, 72...) hoặc gấp ba số đó (3, 18, 108...). Khối lũy thừa gộp hai thành gấp đôi, gộp ba thành gấp ba: 6 với 6 thành 12; 6, 6 và 6 thành 18.',
      `Để lên bậc cần ba khối gấp đôi hoặc hai khối gấp ba: 2, 2 và 2 thành 6; 3 với 3 thành 6. Hai khối gấp đôi thì không gộp. ${TRIPLES_FIRST_TEXT}`,
    ],
    sources: [COMPENDIUM],
    size: 5,
    groups: atEveryPower(6, [
      [1, 1, 1],
      [2, 2, 2],
      [1, 1],
      [3, 3],
    ]),
    table: [
      [1, 80],
      [2, 12],
      [3, 6],
      [6, 2],
    ],
    target: 1296,
  }),
  sumMode({
    id: 'powers-of-ten',
    group: 'number',
    name: 'Lũy thừa của 10',
    tagline: 'Như tiền lẻ: 1, 2, 5, 10, 20, 50, gom dần tới 1000.',
    about: [
      'Khối mang các số 1, 2, 5, 10, 20, 50, 100, 200, 500... Hai khối 1 thành 2, hai khối 5 thành 10, và cứ thế ở mỗi hàng chục, hàng trăm.',
      `Hai khối 2 cần thêm một khối 1 để thành 5, xếp thứ tự nào cũng được: 1, 2 và 2 thành 5; 10, 20 và 20 thành 50. Chỉ hai khối 2 hay hai khối 20 thì không gộp. Nhóm gần mép đích vẫn gộp trước: 1, 1, 2, 2 thành 2, 2, 2.`,
    ],
    sources: [COMPENDIUM],
    size: 5,
    groups: atEveryPower(10, [
      [1, 2, 2],
      [1, 1],
      [5, 5],
    ]),
    table: [
      [1, 85],
      [2, 12],
      [5, 3],
    ],
    target: 1000,
  }),
  makeSlideMode({
    id: 'any-base',
    group: 'number',
    name: 'Tự chọn cơ số',
    tagline: 'Gộp bao nhiêu khối 1 thì khối mới mang cơ số bấy nhiêu.',
    rules: [
      SLIDE_TEXT,
      'Các khối 1 chạm nhau gộp hết một lượt, từ 2 tới 6 khối. Gộp bao nhiêu khối thì được khối mang số đó và cơ số đó: bốn khối 1 thành khối 4 cơ số 4. Cơ số là số nhỏ ở góc khối.',
      'Khối cơ số nào cần đúng bấy nhiêu khối giống hệt để lên lũy thừa kế tiếp: ba khối 3 cơ số 3 thành 9, bốn khối 4 cơ số 4 thành 16. Thừa khối thì chỉ những khối gần mép đích được gộp. Khối 4 cơ số 2 và khối 4 cơ số 4 là hai loại khác nhau.',
      `${newTilesText(2, 1, [[1, 1]])} ${SCORE_TEXT}`,
      `Bàn có 6 cột và 6 hàng. Bạn thắng khi đã tạo được ${BIG_KINDS} loại khối khác nhau từ ${BIG} trở lên, khác số hoặc khác cơ số đều tính, không cần còn trên bàn. Đây là đường dài: phải hơn 4000 lượt mới tới. Sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: `${BIG_KINDS} loại khối từ ${BIG}`,
    sources: [COMPENDIUM],
    board: rectBoard(6, 6),
    recipes: [inOwnBase],
    table: [[1, 1]],
    isValue: isCount,
    tags: { base: (base, tile) => (tile.value === 1 ? base === undefined : KINDS.includes(kindOf({ value: tile.value, base }))) },
    fields: { big: { start: () => [], check: isListOfBig } },
    beforeSpawn(turn) {
      const kinds = turn.made.flatMap(({ tiles }) => tiles.map(kindOf)).filter((kind) => BIG_ONES.includes(kind));
      turn.state.big = [...new Set([...turn.state.big, ...kinds])];
    },
    wins: (state) => state.big.length >= BIG_KINDS,
    face: (tile) =>
      tile.value === 1
        ? numberFace(1)
        : {
            ...numberFace(tile.value, KINDS.indexOf(kindOf(tile)) + 1),
            note: String(tile.base),
            label: `${tile.value} cơ số ${tile.base}`,
          },
    stats: (state) => [{ label: `Loại khối từ ${BIG}`, value: `${state.big.length}/${BIG_KINDS}` }],
  }),
];
