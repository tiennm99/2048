import { rectBoard } from '../core/boards.js';
import { ladderFace, numberFace } from '../core/face.js';
import { equalTiles } from '../core/recipes.js';
import { goalText, newTilesText, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { COMPENDIUM, HARD_TEXT, SLIDE_TEXT } from './common.js';

/** @type {(value: number) => boolean} Finds 1, 3, 9, 27... */
function isPowerOfThree(value) {
  let rest = value;
  while (rest % 3 === 0) rest /= 3;
  return rest === 1;
}

/** Every number of the colour mode in rising order: a power of three, then its double. */
const THREES = Object.freeze(Array.from({ length: 30 }, (_, power) => [3 ** power, 2 * 3 ** power]).flat());

/** Every other Fibonacci number; three of one make the next and the one before. */
const FIBONACCI = [1, 3];
while (FIBONACCI.length < 30) FIBONACCI.push(3 * /** @type {number} */ (FIBONACCI.at(-1)) - /** @type {number} */ (FIBONACCI.at(-2)));

/** Numbers of the pair mode: 1, 2 and 4 times a power of three. */
const PAIR_NUMBERS = Object.freeze(
  Array.from({ length: 30 }, (_, power) => [3 ** power, 2 * 3 ** power, 4 * 3 ** power]).flat().sort((a, b) => a - b),
);

const COLOURS = ['red', 'blue'];
/** @type {(value: number) => number} Colour steps of 1, 2, 6, 18... without 3 and 4, which are red and blue. */
const plainLook = (value) => (value <= 2 ? value - 1 : 4 + Math.round(Math.log(value / 2) / Math.log(3)));
/** @type {[number, number][]} */
const FIBONACCI_TABLE = [
  [1, 95],
  [3, 5],
];
/** @type {[number, number][]} */
const PAIR_TABLE = [
  [1, 85],
  [2, 10],
  [3, 5],
];

/** @type {import('../contract.js').Mode[]} Modes whose merges make two colours or leave a second tile. */
export default [
  makeSlideMode({
    id: 'two-colour-2187',
    group: 'merge',
    name: 'Lũy thừa ba, đỏ và xanh',
    tagline: 'Hai khối cùng số chỉ gộp khi khác màu.',
    rules: [
      SLIDE_TEXT,
      'Hai khối 1 gộp thành 2. Hai khối 3, 9, 27... cùng số chỉ gộp khi một đỏ một xanh, thành khối gấp đôi không màu. Hai khối không màu cùng số, như 6 và 6, không gộp.',
      'Một khối 1, 3, 9... gộp với khối gấp đôi nó thành khối gấp ba: 3 và 6 thành 9. Khối mới màu đỏ nếu khối lớn ở xa mép đích hơn, màu xanh nếu khối nhỏ ở xa hơn. Màu của khối nhỏ không ảnh hưởng.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: 1 (85%), 2 (10%), 3 đỏ (2,5%) hoặc 3 xanh (2,5%).',
      SCORE_TEXT,
      goalText('2187, đỏ hay xanh đều được,'),
    ],
    goal: '2187',
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    recipes: [
      ([near, far]) => {
        if (!far || !isPowerOfThree(Math.min(near.value, far.value))) return null;
        const sum = near.value + far.value;
        if (near.value === far.value) return near.value === 1 || near.colour !== far.colour ? { take: 2, make: sum } : null;
        if (far.value === 2 * near.value) return { take: 2, make: { value: sum, colour: 'red' } };
        return near.value === 2 * far.value ? { take: 2, make: { value: sum, colour: 'blue' } } : null;
      },
    ],
    table: [
      [1, 85],
      [2, 10],
      [{ value: 3, colour: 'red' }, 2.5],
      [{ value: 3, colour: 'blue' }, 2.5],
    ],
    target: 2187,
    tags: {
      colour: (colour, { value }) => (value > 1 && isPowerOfThree(value) ? COLOURS.includes(colour) : colour === undefined),
    },
    isValue: (value) => THREES.includes(value),
    face: ({ value, colour }) => ({
      ...numberFace(value, colour ? THREES.indexOf(value) : plainLook(value)),
      ...(colour && { tone: colour, label: `${value} ${colour === 'red' ? 'đỏ' : 'xanh'}` }),
    }),
  }),
  makeSlideMode({
    id: 'leftovers-377',
    group: 'merge',
    name: 'Gộp ba, còn dư một',
    tagline: 'Ba khối cùng số lên một bậc và để lại một khối nhỏ.',
    rules: [
      SLIDE_TEXT,
      'Dãy số là 1, 3, 8, 21, 55, 144, 377... Ba khối 1 liền nhau gộp thành 3. Ba khối liền nhau cùng mang một số từ 3 trở lên đổi thành hai khối: số kế tiếp ở gần mép đích, số liền trước nằm ngay sau. Ví dụ 8, 8, 8 thành 21 và 3.',
      'Cả hai khối vừa tạo ra đều không gộp thêm trong lượt đó.',
      newTilesText(2, 1, FIBONACCI_TABLE),
      'Mỗi lần gộp được cộng điểm bằng tổng số trên các khối vừa tạo ra.',
      goalText(377),
    ],
    goal: '377',
    sources: [COMPENDIUM],
    board: rectBoard(6, 6),
    recipes: [
      equalTiles(3, (value) => {
        const place = FIBONACCI.indexOf(value);
        return place === 0 ? 3 : [3 * value - FIBONACCI[place - 1], FIBONACCI[place - 1]];
      }),
    ],
    table: FIBONACCI_TABLE,
    target: 377,
    isValue: (value) => FIBONACCI.includes(value),
    face: ladderFace(FIBONACCI),
  }),
  makeSlideMode({
    id: 'leftovers-243',
    group: 'merge',
    name: 'Gộp đôi, còn dư một',
    tagline: 'Hai khối cùng số tách thành một khối lớn và một khối nhỏ.',
    rules: [
      SLIDE_TEXT,
      'Hai khối 1 gộp thành 2. Hai khối cùng số từ 2 trở lên đổi thành hai khối khác nhau có cùng tổng, khối lớn ở gần mép đích, khối nhỏ nằm ngay sau. Số chẵn cho 1,5 lần và một nửa: 4, 4 thành 6, 2. Số 3, 9, 27... cho 4/3 và 2/3: 9, 9 thành 12, 6.',
      'Cả hai khối vừa tạo ra đều không gộp thêm trong lượt đó.',
      newTilesText(2, 1, PAIR_TABLE),
      'Mỗi lần gộp được cộng điểm bằng số trên khối lớn vừa tạo ra.',
      `${goalText(243)} ${HARD_TEXT}`,
    ],
    goal: '243',
    sources: [COMPENDIUM],
    board: rectBoard(5, 5),
    recipes: [
      equalTiles(2, (value) => {
        if (value === 1) return 2;
        return value % 2 === 0 ? [value * 1.5, value / 2] : [(value * 4) / 3, (value * 2) / 3];
      }),
    ],
    points: ({ tiles }) => tiles[0].value,
    table: PAIR_TABLE,
    target: 243,
    isValue: (value) => PAIR_NUMBERS.includes(value),
    face: ladderFace(PAIR_NUMBERS),
  }),
];
