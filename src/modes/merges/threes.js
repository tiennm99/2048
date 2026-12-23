import { rectBoard } from '../core/boards.js';
import { isBagOf } from '../core/checks.js';
import { ladderFace } from '../core/face.js';
import { anyOrder, equalTiles } from '../core/recipes.js';
import { chance, drawBag, pick, randomInt } from '../core/rng.js';
import { goalText, LOSS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { atEveryPower, SLIDE_TEXT } from './sum-mode.js';

/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */

/** Tiles from 3 on; the rank of a tile is its place here, counted from 1. */
const DOUBLES = atEveryPower(2, [[3]]).flat();
const VALUES = [1, 2, ...DOUBLES];
const rankOf = (/** @type {number} */ value) => DOUBLES.indexOf(value) + 1;
const worthOf = (/** @type {{ value: number }} */ { value }) => (value < 3 ? 0 : 3 ** rankOf(value));
const highest = (/** @type {SlideState} */ state) => Math.max(0, ...state.tiles.map((tile) => tile.value));

const NORMAL = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3];
/** One bonus among 21 draws. */
const BONUS = [true, ...Array(20).fill(false)];
/** Moves without any bonus. */
const CALM_MOVES = 21;
const LAST = 12288;

/** The largest bonus, an eighth of the largest tile there can be before the end. */
const LAST_BONUS = LAST / 16;
/** @type {(next: any) => boolean} Whether it is one normal tile, or a bonus: neighbouring numbers from 6 up. */
const isDeal = (next) =>
  Array.isArray(next) &&
  ((next.length === 1 && NORMAL.includes(next[0])) ||
    (next.length > 0 &&
      next.length <= 3 &&
      next[0] >= 6 &&
      next[next.length - 1] <= LAST_BONUS &&
      next.every((value, index) => DOUBLES.includes(value) && (index === 0 || value === next[index - 1] * 2))));

const bagField = { start: () => [], check: isBagOf(NORMAL) };
const isValue = (/** @type {number} */ value) => VALUES.includes(value);
const face = ladderFace(VALUES);
const oneAndTwo = anyOrder(2, ([a, b]) => (a === 1 && b === 2 ? 3 : null));
const recipes = [oneAndTwo, equalTiles(2, (value) => (value >= 3 ? value * 2 : null))];

/** @type {import('../core/recipes.js').Resolver} Closes the first gap or merges the first pair, one cell at most. */
function oneStep(slots, turn) {
  /** @type {(index: number) => number | null} */
  const sumAt = (index) => {
    const pair = slots.slice(index, index + 2).filter((tile) => tile !== null);
    if (pair.length < 2) return null;
    const merge = recipes.map((recipe) => recipe(pair, turn)).find((found) => found !== null);
    return merge ? /** @type {number} */ (merge.make) : null;
  };
  const stop = slots.findIndex((tile, index) => tile === null || sumAt(index) !== null);
  return slots.flatMap((tile, index) => {
    if (tile === null) return [];
    if (stop < 0 || index < stop) return [{ at: index, parts: [tile] }];
    if (index === stop) return [{ at: index, parts: [tile, /** @type {Tile} */ (slots[index + 1])], make: /** @type {number} */ (sumAt(index)) }];
    return index === stop + 1 && slots[stop] !== null ? [] : [{ at: index - 1, parts: [tile] }];
  });
}

/**
 * Chooses the next tile.
 * @param {SlideState} holder State to draw from.
 * @returns {number[]} The number, or the three or fewer numbers of a bonus, of which one comes.
 */
function deal(holder) {
  if (holder.moves > CALM_MOVES && drawBag(holder, 'bonusBag', BONUS)) {
    const top = rankOf(highest(holder)) - 3;
    if (top >= 2) {
      const last = top < 4 ? top : randomInt(holder, 4, top);
      return DOUBLES.slice(Math.max(2, last - 2) - 1, last);
    }
  }
  return [drawBag(holder, 'bag', NORMAL)];
}

/** @type {import('../contract.js').Mode[]} One and two make three, and only then do pairs double. */
export default [
  makeSlideMode({
    id: 'one-step-threes',
    group: 'merge',
    name: '1 + 2 = 3, đi từng ô',
    tagline: 'Mỗi lần vuốt, khối chỉ nhích một ô. Biết trước khối kế tiếp.',
    rules: [
      'Mỗi lần vuốt, các khối chỉ dịch tối đa một ô. Trong mỗi hàng, tính từ mép đích, gặp ô trống hoặc cặp gộp được đầu tiên thì mọi khối phía sau dồn lên một ô, các khối phía trước đứng yên. Vì vậy mỗi hàng gộp nhiều nhất một cặp.',
      'Khối 1 gộp với khối 2 thành 3, bên nào trước cũng được. Từ 3 trở lên, hai khối cùng số gộp thành gấp đôi: 3, 6, 12, 24... Hai khối 1 hay hai khối 2 không gộp với nhau.',
      'Ván mới có sẵn 9 khối. Sau mỗi lượt, một khối mới vào từ mép ngược hướng vuốt, ở một hàng ngẫu nhiên trong các hàng vừa dịch. Bạn luôn thấy trước khối này.',
      'Khối mới rút từ túi 12 khối gồm bốn khối 1, bốn khối 2 và bốn khối 3, hết túi thì xáo túi mới. Sau 21 lượt đầu, cứ 21 lần rút có một lần thưởng: khi đã có khối từ 48 trở lên, lần đó ra khối từ 6 tới nhiều nhất bằng 1/8 khối lớn nhất. Khối thưởng được báo trước bằng các số có thể ra, tối đa ba số.',
      'Điểm là tổng giá trị khối trên bàn: khối 3 đáng 3 điểm, mỗi bậc sau đáng gấp ba bậc trước (6 là 9 điểm, 12 là 27 điểm). Khối 1 và 2 không có điểm.',
      `Gộp được khối ${LAST} là thắng và ván kết thúc ngay; mục tiêu này rất khó, hiếm ván nào đạt được. ${LOSS_TEXT}`,
    ],
    goal: String(LAST),
    sources: ['http://play.threesgame.com/Threes.min.js', 'https://en.wikipedia.org/wiki/Threes'],
    board: rectBoard(4, 4),
    resolve: oneStep,
    // Adding what a change is worth keeps the score equal to the worth of the whole board.
    points: ({ parts, tiles }) => worthOf(tiles[0]) - parts.reduce((sum, part) => sum + worthOf(part), 0),
    start(turn) {
      for (const tile of turn.spawn(9, { value: () => drawBag(turn.state, 'bag', NORMAL) })) turn.gain(tile.cell, worthOf(tile));
    },
    spawn(turn) {
      const entries = turn.board.lines[turn.dir ?? '']
        .filter((line) => turn.shifts.some(({ from }) => line.includes(from)))
        .map((line) => line[line.length - 1]);
      const where = (/** @type {string} */ cell) => entries.includes(cell);
      const [tile] = turn.spawn(1, { where, value: () => pick(turn.state, turn.state.next) });
      turn.gain(tile.cell, worthOf(tile));
    },
    afterSpawn(turn) {
      turn.state.next = deal(turn.state);
    },
    fields: {
      bag: bagField,
      bonusBag: { start: () => [], check: isBagOf(BONUS) },
      next: { start: deal, check: isDeal },
    },
    target: LAST,
    ends: (state) => highest(state) >= LAST,
    isValue,
    face,
    pieces: (state) => [
      {
        label: state.next.length > 1 ? 'Tiếp theo là một trong' : 'Tiếp theo',
        tiles: state.next.map((/** @type {number} */ value, /** @type {number} */ dx) => ({ ...face({ value }), dx })),
      },
    ],
  }),
  makeSlideMode({
    id: 'threes-full-slide',
    group: 'merge',
    name: '1 + 2 = 3, trượt tới mép',
    tagline: '1 và 2 thành 3, rồi 3 với 3 thành 6, trên nền luật cổ điển.',
    rules: [
      SLIDE_TEXT,
      'Khối 1 gộp với khối 2 thành 3, bên nào trước cũng được. Từ 3 trở lên, hai khối cùng số gộp thành gấp đôi: 3, 6, 12, 24... Hai khối 1 hay hai khối 2 không gộp với nhau.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, một khối mới hiện ở ô trống ngẫu nhiên. Khối mới rút từ túi 12 khối gồm bốn khối 1, bốn khối 2 và bốn khối 3, hết túi thì xáo túi mới.',
      'Khi đã có khối từ 48 trở lên, mỗi khối mới có 1/21 khả năng là khối thưởng: một số ngẫu nhiên trong 6, 12, 24... tới 1/8 khối lớn nhất.',
      SCORE_TEXT,
      `${goalText(3072)} Mục tiêu này rất khó, hiếm ván nào đạt được.`,
    ],
    goal: '3072',
    sources: ['https://github.com/mathcookie17/The-2048-Power-Compendium'],
    board: rectBoard(4, 4),
    recipes,
    value({ state }) {
      const top = rankOf(highest(state)) - 3;
      return top >= 2 && chance(state, 1 / 21) ? pick(state, DOUBLES.slice(1, top)) : drawBag(state, 'bag', NORMAL);
    },
    fields: { bag: bagField },
    target: 3072,
    isValue,
    face,
  }),
];
