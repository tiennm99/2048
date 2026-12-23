import { rectBoard } from '../core/boards.js';
import { isCount, isPowerOfTwo } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { equalTiles } from '../core/recipes.js';
import { randomInt } from '../core/rng.js';
import { goalText, LOSS_TEXT, newTilesText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE } from '../core/turn.js';
import { COMPENDIUM, isWhole, SLIDE_TEXT, sumPair, wholeFace } from './common.js';

/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */

/**
 * Lowers countdowns by 1 and ends those that reach 0. Countdowns are kept in the tag `left`.
 * @param {Turn} turn Turn.
 * @param {(tile: Tile) => void} expire What happens to a tile whose countdown is over.
 * @param {(tile: Tile) => boolean} [isDue] Limits the tiles whose countdown falls.
 */
function countDown(turn, expire, isDue = () => true) {
  for (const tile of turn.state.tiles) {
    if (tile.left === undefined || !isDue(tile)) continue;
    if (tile.left > 1) turn.change(tile, { value: tile.value, left: tile.left - 1 });
    else expire(tile);
  }
}

/** @type {(face: { text: string, look: number }, tile: Tile) => { text: string, look: number, note?: string }} */
const withCountdown = (face, { left }) => ({ ...face, ...(left && { note: String(left) }) });

/**
 * Isotopes from light to heavy with the points for making them. The value of a tile is its place here.
 * @type {readonly (readonly [string, number])[]}
 */
const ISOTOPES = [
  ['H', 0], ['D', 1], ['He3', 1.5], ['He4', 2], ['Be7', 3], ['Be8', 4], ['C12', 6], ['O16', 8], ['Ne20', 10], ['Mg24', 12],
  ['Si28', 14], ['S32', 16], ['Ar36', 18], ['Ca40', 20], ['Ti44', 22], ['Cr48', 24], ['Fe52', 26], ['Ni56', 28], ['Fe56', 56],
];
/** @type {(name: string) => number} */
const isotope = (name) => ISOTOPES.findIndex(([other]) => other === name);

/** Pairs that fuse, by their places in rising order. */
const FUSIONS = new Map(
  [
    ['H', 'H', 'D'], ['H', 'D', 'He3'], ['He3', 'He3', 'He4'], ['He3', 'He4', 'Be7'], ['He4', 'He4', 'Be8'],
    ['He4', 'Be8', 'C12'], ['He4', 'C12', 'O16'], ['C12', 'C12', 'Ne20'], ['He4', 'O16', 'Ne20'], ['O16', 'O16', 'Si28'],
    ['He4', 'Ne20', 'Mg24'], ['He4', 'Si28', 'S32'], ['He4', 'S32', 'Ar36'], ['He4', 'Ar36', 'Ca40'], ['He4', 'Ca40', 'Ti44'],
    ['He4', 'Ti44', 'Cr48'], ['He4', 'Cr48', 'Fe52'], ['He4', 'Fe52', 'Ni56'],
  ].map(([light, heavy, product]) => [`${isotope(light)} ${isotope(heavy)}`, isotope(product)]),
);

/** @type {Map<number, { to: number, shortest: number, longest: number, points: number }>} Unstable isotopes. */
const DECAYS = new Map(
  /** @type {[string, string, number, number, number][]} */ ([
    ['Be7', 'He4', 12, 24, -3],
    ['Be8', 'He4', 4, 8, -4],
    ['Ne20', 'O16', 10, 20, -10],
    ['Fe52', 'Cr48', 8, 16, -26],
    ['Ni56', 'Fe56', 6, 12, 56],
  ]).map(([from, to, shortest, longest, points]) => [isotope(from), { to: isotope(to), shortest, longest, points }]),
);

/**
 * Lets every countdown fall and the isotopes that reach 0 decay.
 * @param {Turn} turn Turn.
 */
function decayIsotopes(turn) {
  countDown(turn, (tile) => {
    const { to, points } = /** @type {{ to: number, points: number }} */ (DECAYS.get(tile.value));
    turn.change(tile, to);
    turn.gain(tile.cell, points);
  });
}

/** @type {(value: number) => boolean} Every other power of two from 8 up fades. */
const isFading = (value) => value >= 8 && Math.log2(value) % 2 === 1;
const fadingTime = (/** @type {number} */ value) => 0.75 * value;

/** First power of two, as an exponent, that halves. */
const FIRST_HALVING = 5;
/**
 * Goal of the halving modes. Much larger tiles cannot be made: a tile must pass every step from 32 up
 * before its time runs out, and in that time too few new tiles arrive.
 */
const HALVING_GOAL = 128;

/** @type {[number, number][]} */
const SHRINKING_TABLE = [
  [8, 1],
  [16, 1],
];
const SHRINKING_GOAL = 100;

/**
 * Makes a mode in which large tiles halve when they are not merged in time.
 * @param {Pick<import('../contract.js').Mode, 'id' | 'name' | 'tagline'> & { first: number, step: number }} options
 * Description, moves that a 32 lasts, and how many more each doubling gives.
 * @returns {import('../contract.js').Mode} The mode.
 */
function halfLifeMode({ first, step, ...description }) {
  const timeOf = (/** @type {number} */ value) => first + step * (Math.log2(value) - FIRST_HALVING);
  const isUnstable = (/** @type {number} */ value) => value >= 2 ** FIRST_HALVING;
  const fresh = (/** @type {number} */ value) => (isUnstable(value) ? { value, left: timeOf(value) } : value);
  return makeSlideMode({
    ...description,
    group: 'effect',
    rules: [
      PAIRS_TEXT,
      `Khối từ 32 trở lên có số đếm ngược ở góc: khối 32 có ${first} lượt, mỗi lần gấp đôi thêm ${step} lượt nữa (64 có ${first + step}, 128 có ${first + 2 * step}...). Cứ mỗi lượt số đếm giảm 1, trừ lượt vừa tạo ra khối.`,
      'Đếm về 0 mà chưa được gộp thì khối giảm còn một nửa và đếm lại theo số mới. Khối còn 16 thì không đếm nữa. Số đếm giảm sau khi các khối trượt xong, trước khi khối mới hiện ra.',
      newTilesText(2, 1, CLASSIC_TABLE),
      SCORE_TEXT,
      goalText(HALVING_GOAL),
    ],
    goal: String(HALVING_GOAL),
    sources: ['https://github.com/NeilDogii/2048-halflife'],
    board: rectBoard(4, 4),
    recipes: [equalTiles(2, (value) => fresh(value * 2))],
    beforeSpawn(turn) {
      countDown(
        turn,
        (tile) => turn.change(tile, fresh(tile.value / 2)),
        ({ key }) => !turn.isMade(key),
      );
    },
    target: HALVING_GOAL,
    tags: {
      left: (left, { value }) => (isUnstable(value) ? isCount(left) && left >= 1 && left <= timeOf(value) : left === undefined),
    },
    face: (tile) => withCountdown(numberFace(tile.value), tile),
  });
}

/** @type {import('../contract.js').Mode[]} Modes whose tiles change or vanish with time. */
export default [
  makeSlideMode({
    id: 'fusion',
    group: 'effect',
    name: 'Lò phản ứng sao',
    tagline: 'Hợp hạch từ hydro tới sắt, vài hạt nhân sẽ phân rã.',
    rules: [
      SLIDE_TEXT,
      'Khối là các hạt nhân, chỉ gộp theo những phản ứng sau, thứ tự nào cũng được: H+H=D, H+D=He3, He3+He3=He4, He3+He4=Be7, He4+He4=Be8, He4+Be8=C12, He4+C12=O16, C12+C12=Ne20, He4+O16=Ne20, O16+O16=Si28, He4+Ne20=Mg24.',
      'Từ Si28, thêm từng He4 để lần lượt được S32, Ar36, Ca40, Ti44, Cr48, Fe52, Ni56. Mg24 và Fe56 không gộp với gì nữa.',
      'Hạt nhân không bền có số đếm ngược, bốc ngẫu nhiên khi tạo ra: Be7 12–24 lượt rồi thành He4, Be8 4–8 lượt thành He4, Ne20 10–20 lượt thành O16, Fe52 8–16 lượt thành Cr48, Ni56 6–12 lượt thành Fe56. Số đếm giảm 1 ở cuối mỗi lượt, kể cả lượt vừa tạo ra khối.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên: H (90%) hoặc D (10%). Tạo D được 1 điểm, He3 1,5, Be7 3, các khối khác bằng nửa số ghi sau tên. Phân rã bị trừ điểm: Be7 3, Be8 4, Ne20 10, Fe52 26; riêng Ni56 thành Fe56 được cộng 56.',
      `Có khối Fe56 là thắng, chỉ có thể chờ Ni56 phân rã mới được. Sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: 'Fe56',
    sources: ['https://github.com/newbrict/Fe26/blob/gh-pages/js/game_manager.js'],
    board: rectBoard(4, 4),
    recipes: [
      ([a, b], turn) => {
        const product = b && FUSIONS.get(`${Math.min(a.value, b.value)} ${Math.max(a.value, b.value)}`);
        if (product === undefined) return null;
        const decay = DECAYS.get(product);
        return { take: 2, make: decay ? { value: product, left: randomInt(turn.state, decay.shortest, decay.longest) } : product };
      },
    ],
    points: ({ tiles: [{ value }] }) => ISOTOPES[value][1],
    table: [
      [isotope('H'), 90],
      [isotope('D'), 10],
    ],
    afterSpawn: decayIsotopes,
    wins: (state) => state.tiles.some(({ value }) => value === isotope('Fe56')),
    tags: {
      left(left, { value }) {
        const decay = DECAYS.get(value);
        return decay ? isCount(left) && left >= 1 && left <= decay.longest : left === undefined;
      },
    },
    isValue: (value) => isCount(value) && value < ISOTOPES.length,
    face: (tile) => withCountdown({ text: ISOTOPES[tile.value][0], look: tile.value }, tile),
  }),
  makeSlideMode({
    id: 'fading-tiles',
    group: 'effect',
    name: 'Khối chóng tàn',
    tagline: 'Khối 8, 32 và 128 biến mất nếu không kịp gộp.',
    rules: [
      PAIRS_TEXT,
      'Khối 8, 32, 128 và cứ cách một bậc như vậy là khối không bền, có số đếm ngược ở góc: khối 8 có 6 lượt, khối 32 có 24, khối 128 có 96, tức 3/4 số trên khối. Các khối khác bền mãi.',
      'Sau khi các khối trượt xong, mọi số đếm giảm 1, kể cả của khối vừa tạo ra trong lượt. Đếm về 0 thì khối biến mất, sau đó mới tới lượt khối mới hiện ra. Gộp kịp thì giữ được.',
      newTilesText(2, 1, CLASSIC_TABLE),
      SCORE_TEXT,
      goalText(256),
    ],
    goal: '256',
    sources: [COMPENDIUM, 'https://phenomist.wordpress.com/2048-variants/'],
    board: rectBoard(3, 3),
    recipes: [equalTiles(2, (value) => (isFading(value * 2) ? { value: value * 2, left: fadingTime(value * 2) } : value * 2))],
    beforeSpawn: (turn) => countDown(turn, (tile) => turn.remove(tile)),
    target: 256,
    tags: {
      left: (left, { value }) => (isFading(value) ? isCount(left) && left >= 1 && left < fadingTime(value) : left === undefined),
    },
    face: (tile) => withCountdown(numberFace(tile.value), tile),
  }),
  halfLifeMode({
    id: 'half-life',
    name: 'Chu kỳ bán rã',
    tagline: 'Khối từ 32 trở lên giảm một nửa nếu để lâu.',
    first: 9,
    step: 2,
  }),
  halfLifeMode({
    id: 'half-life-easy',
    name: 'Chu kỳ bán rã, dễ',
    tagline: 'Khối lớn vẫn giảm một nửa, nhưng chờ được lâu hơn.',
    first: 14,
    step: 3,
  }),
  makeSlideMode({
    id: 'shrinking-tiles',
    group: 'effect',
    name: 'Khối hao dần',
    tagline: 'Mỗi lượt mọi khối giảm 1, về 0 thì biến mất.',
    rules: [
      SLIDE_TEXT,
      'Hai khối gộp thành tổng khi cùng số hoặc hơn kém nhau đúng 1, như 7 và 8 thành 15.',
      'Sau khi các khối trượt xong, mọi khối trên bàn giảm 1, kể cả khối vừa gộp. Khối về 0 thì biến mất, sau đó mới tới lượt khối mới hiện ra. Càng ít khối thì mỗi lượt càng ít hao.',
      newTilesText(2, 1, SHRINKING_TABLE),
      `${SCORE_TEXT} Điểm và mục tiêu tính theo số lúc vừa gộp, trước khi giảm.`,
      `Gộp được khối từ ${SHRINKING_GOAL} trở lên là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: `Từ ${SHRINKING_GOAL} trở lên`,
    sources: ['https://www.cesoid.com/2048/adjustable'],
    board: rectBoard(4, 4),
    recipes: [sumPair((small, large) => large - small <= 1)],
    table: SHRINKING_TABLE,
    beforeSpawn(turn) {
      for (const tile of turn.state.tiles) {
        if (tile.value > 1) turn.change(tile, tile.value - 1);
        else turn.remove(tile);
      }
    },
    wins: (_, { made }) => made.some(({ tiles: [{ value }] }) => value >= SHRINKING_GOAL),
    isValue: isWhole,
    face: wholeFace,
  }),
  makeSlideMode({
    id: 'splitting-tiles',
    group: 'effect',
    name: 'Khối tách đôi',
    tagline: 'Khối không gộp sẽ tự tách đôi ra ô trống phía sau.',
    rules: [
      PAIRS_TEXT,
      'Khi các khối trượt xong, khối nào không phải vừa gộp mà có ô trống ngay sau lưng (phía ngược hướng vuốt) sẽ tách thành hai nửa: một nửa ở lại, một nửa sang ô đó. Vì các khối đã dồn sát nhau nên chỉ khối cuối của mỗi hàng hoặc cột tách được. Hai nửa không tách tiếp trong lượt đó.',
      'Khối 1 tách thành hai khối 1/2, rồi 1/4, 1/8... Vuốt mà không khối nào trượt hay gộp thì không tính là một lượt, nên cũng không có gì tách ra.',
      newTilesText(2, 1, [[1, 1]]),
      `${SCORE_TEXT} Tách đôi không có điểm.`,
      `Gộp được khối 512, hoặc tách được khối 1/512, là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: '512 hoặc 1/512',
    sources: [COMPENDIUM],
    board: rectBoard(4, 4),
    table: [[1, 1]],
    beforeSpawn(turn) {
      for (const line of turn.board.lines[turn.dir ?? '']) {
        const last = line.findLastIndex((cell) => turn.tileAt(cell));
        const tile = last >= 0 && last < line.length - 1 ? turn.tileAt(line[last]) : undefined;
        if (!tile || turn.isMade(tile.key)) continue;
        turn.change(tile, tile.value / 2);
        turn.add(line[last + 1], tile.value / 2);
      }
    },
    wins: (state, { made }) =>
      made.some(({ tiles: [{ value }] }) => value === 512) || state.tiles.some(({ value }) => value === 1 / 512),
    isValue: (value) => isPowerOfTwo(value) || (value > 0 && isPowerOfTwo(2 / value)),
    face: ({ value }) => ({ ...numberFace(value, Math.abs(Math.log2(value))), ...(value < 1 && { tone: 'stone' }) }),
  }),
];
