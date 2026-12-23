/** Modes in which the player draws a path through neighbouring tiles of a full board. */
import { DIAGONAL_WAYS, FOUR_WAYS, neighbours, rectBoard } from '../core/boards.js';
import { pick, randomInt } from '../core/rng.js';
import { makeSlideMode } from '../core/slide.js';
import { deal, equalPairs, fall, isFull, refill, tilesByCell } from './cells.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */

const LOSS = 'Hết ván khi không còn hai khối cùng số nào nằm cạnh nhau, kể cả chéo.';

/**
 * Makes a mode of paths. A path starts with two equal tiles, so one is left exactly when two neighbours
 * are equal.
 * @param {Omit<import('../core/slide.js').SlideDefinition, 'board' | 'group' | 'value'> & {
 *   width: number,
 *   height: number,
 *   continues: (next: number, previous: number) => boolean,
 *   join: (values: number[]) => { value: number, points: number },
 *   draw: (turn: Turn) => number,
 *   first?: (turn: Turn) => number,
 *   retire?: (turn: Turn) => void,
 * }} definition The usual definition; the board, whether a value may follow another from the third tile
 * on, what a path makes, the value of a new tile, that of a tile of a new game when it differs, and what
 * leaves the board after a path.
 * @returns {Mode} The mode.
 */
function pathMode({ width, height, continues, join, draw, first = draw, retire, ...definition }) {
  const board = rectBoard(width, height, { directions: [...FOUR_WAYS, ...DIAGONAL_WAYS] });
  const near = neighbours(board);
  return makeSlideMode({
    ...definition,
    group: 'other',
    input: 'path',
    board,
    isSettled: isFull(board),
    start: (turn) => deal(turn, () => first(turn), (state) => equalPairs(state, near).length > 0),
    cells: {
      targets: (state) => equalPairs(state, near),
      allows(state, cells) {
        const at = tilesByCell(state);
        const values = cells.map((cell) => at.get(cell)?.value ?? 0);
        return (
          cells.length > 1 &&
          new Set(cells).size === cells.length &&
          values.every((value) => value > 0) &&
          values[0] === values[1] &&
          cells.every((cell, index) => index === 0 || near.get(cell)?.includes(cells[index - 1])) &&
          values.every((value, index) => index < 2 || continues(value, values[index - 1]))
        );
      },
      use(turn, cells) {
        const at = tilesByCell(turn.state);
        const parts = cells.map((cell) => /** @type {Tile} */ (at.get(cell))).reverse();
        const { value, points } = join(parts.map((part) => part.value));
        turn.state.moves += 1;
        turn.merge(parts, [parts[0].cell], value, points);
        turn.snap();
        retire?.(turn);
        turn.snap();
        fall(turn);
        refill(turn, () => draw(turn));
      },
    },
  });
}

/** @type {(values: number[]) => number} */
const sum = (values) => values.reduce((total, value) => total + value, 0);

/** The largest tile there can be, so that numbers stay exact. */
const LARGEST = 2 ** 52;

/** Exponents of the smallest and the largest new tile, by the exponent from which the largest tile has them. */
const NEW_TILES = Object.freeze([
  { from: 14, range: [3, 8] },
  { from: 11, range: [2, 7] },
  { from: 10, range: [1, 6] },
  { from: 9, range: [1, 5] },
  { from: 0, range: [1, 4] },
]);

/**
 * @param {Pick<SlideState, 'tiles'>} state State.
 * @returns {number[]} Exponents of the smallest and the largest new tile now.
 */
function newTiles({ tiles }) {
  const largest = Math.log2(Math.max(...tiles.map(({ value }) => value)));
  if (largest >= 16) return [largest - 12, largest - 7];
  return /** @type {{ range: number[] }} */ (NEW_TILES.find(({ from }) => largest >= from)).range;
}

/** @type {Mode} Paths of equal or doubling tiles that add up. */
export const pathDoubling = pathMode({
  id: 'path-doubling',
  name: 'Nối số bằng hoặc gấp đôi',
  tagline: 'Kéo đường qua các số bằng hoặc gấp đôi nhau để cộng dồn lại.',
  rules: [
    'Bàn 5×8 luôn đầy khối. Kéo một đường qua ít nhất hai khối, mỗi bước sang một ô sát cạnh hoặc chéo, không đi lại ô cũ. Hai khối đầu phải cùng số; từ khối thứ ba, mỗi khối phải bằng khối ngay trước hoặc đúng gấp đôi nó.',
    'Cả đường gộp thành một khối ở ô cuối. Số mới là tổng các khối trên đường, làm tròn lên thành số gần nhất trong dãy 2, 4, 8, 16... Ví dụ 2, 2, 4, 8 thành 16, còn 2, 2, 2 thành 8. Điểm cộng thêm bằng đúng tổng đó. Khối lớn nhất có thể có là 4P, tức 2 mũ 52.',
    'Sau đó các khối phía trên rơi xuống và khối mới lấp đầy bàn từ trên. Các khối vừa rơi không tự gộp với nhau.',
    'Ván mới gồm các số từ 2 đến 64. Khối mới lấy đều từ một dải số, thay đổi theo khối lớn nhất trên bàn: 2 đến 16 lúc đầu, 2 đến 32 khi có 512, 2 đến 64 khi có 1024, 4 đến 128 khi có 2048, 8 đến 256 khi có 16K, 16 đến 512 khi có 64K, rồi cứ khối lớn nhất gấp đôi thì cả dải gấp đôi.',
    'Khi số nhỏ nhất của dải tăng lên, mọi khối nhỏ hơn nó rời bàn, không có điểm, và khối mới lấp vào chỗ trống.',
    LOSS,
  ],
  goal: 'Không giới hạn',
  sources: [
    'https://github.com/Shmily-Always/2248-ByCocosCreator/blob/HEAD/assets/Scripts/Controler/touchControler.ts',
    'https://apps.apple.com/us/app/2248/id1289907271',
  ],
  width: 5,
  height: 8,
  continues: (next, previous) => next === previous || next === 2 * previous,
  join: (values) => ({ value: Math.min(LARGEST, 2 ** Math.ceil(Math.log2(sum(values)))), points: sum(values) }),
  first: (turn) => 2 ** randomInt(turn.state, 1, 6),
  draw(turn) {
    const [from, to] = newTiles(turn.state);
    return 2 ** randomInt(turn.state, from, to);
  },
  retire(turn) {
    const [from] = newTiles(turn.state);
    for (const tile of turn.state.tiles) if (tile.value < 2 ** from) turn.remove(tile);
  },
  stats(state) {
    const [from, to] = newTiles(state);
    return [{ label: 'Khối mới', value: `${2 ** from} đến ${2 ** to}` }];
  },
});

/** @type {Mode} Paths of equal tiles. */
export const pathEqual = pathMode({
  id: 'path-equal',
  name: 'Nối số bằng nhau',
  tagline: 'Kéo đường qua các khối cùng số; đường dài gấp đôi thì số gấp đôi.',
  rules: [
    'Bàn 4×6 luôn đầy khối. Kéo một đường qua ít nhất hai khối cùng số, mỗi bước sang một ô sát cạnh hoặc chéo, không đi lại ô cũ.',
    'Cả đường gộp thành một khối ở ô cuối: 2 hoặc 3 khối cho số gấp 2, từ 4 đến 7 khối gấp 4, từ 8 đến 15 khối gấp 8, từ 16 khối gấp 16. Điểm cộng thêm bằng tổng các số trên đường.',
    'Sau đó các khối phía trên rơi xuống và khối mới lấp đầy bàn từ trên. Khối đầu ván và khối mới là 2, 4 hoặc 8 với khả năng như nhau. Các khối vừa rơi không tự gộp với nhau.',
    `Gộp được khối 2048 hoặc lớn hơn là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS}`,
  ],
  goal: '2048',
  sources: [
    'https://github.com/anuragarwalkar/2248-game-assignment/blob/HEAD/src/hooks/useUpdateGridTiles.js',
    'https://apps.apple.com/us/app/-/id1213354902',
  ],
  // Four 1024s make 4096 at once, so the goal can be jumped over.
  wins: (_, { made }) => made.some(({ tiles }) => tiles[0].value >= 2048),
  width: 4,
  height: 6,
  continues: (next, previous) => next === previous,
  join: (values) => ({ value: values[0] * 2 ** Math.floor(Math.log2(values.length)), points: sum(values) }),
  draw: (turn) => pick(turn.state, [2, 4, 8]),
});
