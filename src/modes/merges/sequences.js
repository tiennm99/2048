import { sumMode, TRIPLES_FIRST_TEXT } from './sum-mode.js';

/** @typedef {import('./sum-mode.js').Group} Group */

const COMPENDIUM = 'https://github.com/mathcookie17/The-2048-Power-Compendium';

/**
 * Lists a sequence as far as its numbers are exact.
 * @param {number[]} first First terms.
 * @param {(terms: number[]) => number} next The next term, from all terms so far.
 * @returns {number[]} Terms.
 */
function sequence(first, next) {
  const terms = [...first];
  for (let term = next(terms); Number.isSafeInteger(term); term = next(terms)) terms.push(term);
  return terms;
}

/** @type {(terms: number[], ...back: number[]) => number} Sum of the terms so many places from the end. */
const sumBack = (terms, ...back) => back.reduce((sum, places) => sum + terms[terms.length - places], 0);

const FIBONACCI = sequence([1, 2], (terms) => sumBack(terms, 1, 2));
const NARAYANA = sequence([1, 2, 3], (terms) => sumBack(terms, 1, 3));
const TRIBONACCI = sequence([1, 2, 4], (terms) => sumBack(terms, 1, 2, 3));
const PELL = sequence([1, 2], (terms) => sumBack(terms, 1, 1, 2));
const LUCAS = [1, 2, ...sequence([3, 4], (terms) => sumBack(terms, 1, 2))];

/** @type {Group[]} The groups of the factorials 1 to 720, each made of small multiples of that factorial. */
const FACTORIAL_GROUPS = [
  [1, 1],
  [2, 2],
  [2, 4],
  [6, 6, 6],
  [6, 18],
  [24, 24],
  [24, 48],
  [24, 72],
  [24, 96],
  [48, 48],
  [48, 72],
  [120, 120, 120],
  [240, 240, 240],
  [120, 120],
  [360, 360],
  [720, 720, 720],
  [720, 720],
  [1440, 1440],
  [2160, 2880],
];

/** @type {Group[]} */
const PRIMORIAL_GROUPS = [
  [1, 1],
  [2, 2],
  [2, 4],
  [6, 6],
  [6, 12],
  [12, 18],
  [30, 30],
  [30, 60],
  [60, 90],
  [60, 150],
  [210, 210],
  [210, 420],
  [420, 630],
  [420, 1050],
  [420, 420, 1470],
];

/** @type {import('../contract.js').Mode[]} Tiles that follow a sequence of numbers instead of doubling. */
export default [
  sumMode({
    id: 'fibonacci-2584',
    group: 'number',
    name: 'Dãy Fibonacci',
    tagline: 'Hai số đứng cạnh nhau trong dãy Fibonacci thì gộp.',
    about: [
      'Các khối theo dãy Fibonacci: 1, 2, 3, 5, 8, 13, 21..., mỗi số bằng tổng hai số trước nó. Hai khối mang hai số liền kề trong dãy gộp thành số kế tiếp, bên nào trước cũng được: 3 với 5 thành 8.',
      'Ngoài ra 1 với 1 thành 2. Các cặp bằng nhau khác không gộp.',
    ],
    sources: ['https://github.com/oxguy3/2584', 'https://github.com/thereal23/2584'],
    size: 4,
    groups: [[1, 1], ...FIBONACCI.slice(1).map((term, index) => [FIBONACCI[index], term])],
    table: [
      [1, 90],
      [2, 10],
    ],
    target: 2584,
  }),
  sumMode({
    id: 'narayana-2745',
    group: 'number',
    name: 'Đàn bò Narayana',
    tagline: 'Mỗi số gộp với số đứng trước nó hai bậc trong dãy.',
    about: [
      'Các khối theo dãy đàn bò của Narayana: 1, 2, 3, 4, 6, 9, 13, 19, 28, 41..., mỗi số bằng số liền trước cộng số cách nó ba bậc.',
      'Từ 3 trở lên, một khối gộp với khối mang số đứng trước nó hai bậc để thành số kế tiếp, bên nào trước cũng được: 3 với 1 thành 4, 4 với 2 thành 6, 6 với 3 thành 9, 9 với 4 thành 13.',
      'Với số nhỏ: 1 với 1 thành 2, 1 với 2 thành 3. Các cặp bằng nhau khác không gộp.',
    ],
    sources: [COMPENDIUM],
    size: 4,
    groups: [[1, 1], [1, 2], ...NARAYANA.slice(2).map((term, index) => [NARAYANA[index], term])],
    table: [
      [1, 85],
      [2, 10],
      [3, 5],
    ],
    target: 2745,
  }),
  sumMode({
    id: 'tribonacci-1705',
    group: 'number',
    name: 'Dãy Tribonacci',
    tagline: 'Ba số liên tiếp trong dãy mới gộp được, trên bàn 5×5.',
    about: [
      'Các khối theo dãy Tribonacci: 1, 2, 4, 7, 13, 24, 44, 81..., mỗi số bằng tổng ba số trước nó. Ba khối mang ba số liên tiếp trong dãy gộp thành số kế tiếp, xếp thứ tự nào cũng được: 2, 4 và 7 thành 13.',
      `Với số nhỏ: 1, 1 và 2 thành 4, còn 1 với 1 thành 2. ${TRIPLES_FIRST_TEXT}`,
    ],
    sources: [COMPENDIUM],
    size: 5,
    groups: [[1, 1], [1, 1, 2], ...TRIBONACCI.slice(2).map((term, index) => [TRIBONACCI[index], TRIBONACCI[index + 1], term])],
    table: [
      [1, 85],
      [2, 12],
      [4, 3],
    ],
    target: 1705,
  }),
  sumMode({
    id: 'pell-2378',
    group: 'number',
    name: 'Dãy Pell',
    tagline: 'Hai khối bằng nhau cần thêm số liền trước mới gộp, bàn 5×5.',
    about: [
      'Các khối theo dãy Pell: 1, 2, 5, 12, 29, 70, 169, 408, 985, 2378... Hai khối bằng nhau cùng một khối mang số liền trước trong dãy gộp thành số kế tiếp, xếp thứ tự nào cũng được: 2, 2 và 1 thành 5; 5, 5 và 2 thành 12.',
      `Ngoài ra 1 với 1 thành 2. Các cặp bằng nhau khác không tự gộp. ${TRIPLES_FIRST_TEXT}`,
    ],
    sources: [COMPENDIUM],
    size: 5,
    groups: [[1, 1], ...PELL.slice(1).map((term, index) => [PELL[index], term, term])],
    table: [
      [1, 85],
      [2, 12],
      [5, 3],
    ],
    target: 2378,
  }),
  sumMode({
    id: 'lucas-2207',
    group: 'number',
    name: 'Dãy Lucas',
    tagline: 'Hai khối gộp khi tổng của chúng là một số Lucas.',
    about: [
      'Các khối là số Lucas: 1, 2, 3, 4, 7, 11, 18, 29, 47... Từ 7 trở đi, mỗi số bằng tổng hai số trước nó. Hai khối gộp khi tổng của chúng cũng là số Lucas, bên nào trước cũng được.',
      'Với số nhỏ có bốn cặp: 1 với 1 thành 2, 1 với 2 thành 3, 1 với 3 thành 4, 2 với 2 thành 4. Từ 3 trở lên chỉ gộp hai số liền kề: 3 với 4 thành 7, 4 với 7 thành 11.',
    ],
    sources: ['https://github.com/Glukascewic1/2048-Pro'],
    size: 4,
    groups: LUCAS.flatMap((small, index) =>
      LUCAS.slice(index)
        .filter((large) => LUCAS.includes(small + large))
        .map((large) => [small, large]),
    ),
    table: [
      [1, 90],
      [2, 10],
    ],
    target: 2207,
  }),
  sumMode({
    id: 'factorials-5040',
    group: 'number',
    name: 'Giai thừa',
    tagline: 'Leo từ 1 lên 2, 6, 24, 120, 720 rồi 5040, mỗi bậc một luật.',
    about: [
      'Khối gộp thành tổng của chúng, xếp thứ tự nào cũng được, và mỗi giai thừa có cách gộp riêng. Lên 24: 1+1, 2+2, 2+4, 6+6+6, 6+18.',
      'Từ 24 lên 120: hai khối bất kỳ trong 24, 48, 72, 96 nếu tổng không quá 120. Từ 120 lên 720: 120+120+120, 240+240+240, 120+120, 360+360.',
      `Từ 720 lên 5040: 720+720+720, 720+720, 1440+1440, 2160+2880. ${TRIPLES_FIRST_TEXT} Hai khối 5040 không gộp nữa. Mỗi lượt chỉ thêm một khối 1 nên phải hơn 5000 lượt mới đạt mục tiêu.`,
    ],
    sources: [COMPENDIUM],
    size: 5,
    groups: FACTORIAL_GROUPS,
    table: [[1, 1]],
    target: 5040,
  }),
  sumMode({
    id: 'primorials-2310',
    group: 'number',
    name: 'Tích các số nguyên tố',
    tagline: 'Đi qua 2, 6, 30, 210 để tới 2310 = 2·3·5·7·11.',
    about: [
      'Khối gộp thành tổng của chúng theo một con đường định sẵn, xếp thứ tự nào cũng được. Tới 30: 1+1, 2+2, 2+4, 6+6, 6+12, 12+18.',
      'Tới 210: 30+30, 30+60, 60+90, 60+150. Tới 1470: 210+210, 210+420, 420+630, 420+1050.',
      'Bước cuối cần ba khối: 420+420+1470 thành 2310. Mọi nhóm khác không gộp, kể cả hai khối 2310.',
    ],
    sources: [COMPENDIUM],
    size: 4,
    groups: PRIMORIAL_GROUPS,
    table: [
      [1, 85],
      [2, 12],
      [4, 3],
    ],
    target: 2310,
  }),
];
