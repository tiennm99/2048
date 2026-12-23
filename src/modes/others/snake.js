/** A snake of numbers that eats loose tiles and merges them at its tail. */
import { rectBoard, squareStep } from '../core/boards.js';
import { isFlag } from '../core/checks.js';
import { numberFace, numberText } from '../core/face.js';
import { makeSlideMode } from '../core/slide.js';

/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */

const SIZE = 10;
const BOARD = rectBoard(SIZE, SIZE);
const OPEN = new Set(BOARD.open);
const FIRST_LOOSE = 7;
const MOST_LOOSE = 33;
/** @type {Record<string, string>} */
const ARROWS = { left: '←', right: '→', up: '↑', down: '↓' };

/** @type {(state: SlideState) => Tile[]} Segments of the snake from head to tail. */
const segments = ({ body, tiles }) =>
  body.map((/** @type {number} */ key) => tiles.find((tile) => tile.key === key));

/**
 * Moves the snake one cell, lets it eat and merges its tail.
 * @param {Turn} turn Turn.
 * @param {string} dir Direction id.
 * @returns {boolean} False when the snake would turn straight back, which it cannot.
 */
function crawl(turn, dir) {
  const { state } = turn;
  const snake = segments(state);
  const to = squareStep(snake[0].cell, dir);
  if (snake[1]?.cell === to) return false;
  state.facing = dir;
  const food = state.tiles.find((tile) => tile.cell === to && !state.body.includes(tile.key));
  const tail = snake[snake.length - 1];
  // The head may follow the tail into the cell it is just leaving.
  if (!OPEN.has(to) || snake.some((segment) => segment !== tail && segment.cell === to)) {
    state.isDead = true;
    return true;
  }
  if (food) turn.remove(food);
  for (const [index, segment] of snake.entries()) turn.move(segment, index === 0 ? to : snake[index - 1].cell);
  if (!food) return true;
  turn.gain(to, food.value);
  state.body = [...state.body, turn.add(tail.cell, food.value).key];
  for (;;) {
    const [last, previous] = segments(state).reverse();
    if (previous?.value !== last.value) return true;
    turn.snap();
    turn.merge([previous, last], [previous.cell], last.value * 2);
    state.body = state.body.slice(0, -1);
  }
}

/** @type {(turn: Turn) => number} New loose tiles after a step. */
const loose = ({ state }) => (!state.isDead && state.tiles.length - state.body.length < MOST_LOOSE ? 1 : 0);

/**
 * Checks the keys of the snake in a saved game.
 * @param {any} body Anything.
 * @param {SlideState} state The game.
 * @returns {boolean} Whether they name different tiles that form a chain.
 */
function isSnake(body, state) {
  if (!Array.isArray(body) || body.length === 0 || new Set(body).size !== body.length) return false;
  const snake = segments(state);
  return snake.every(
    (tile, index) =>
      tile !== undefined &&
      (index === 0 || Object.keys(ARROWS).some((dir) => squareStep(tile.cell, dir) === snake[index - 1].cell)),
  );
}

/** @type {import('../contract.js').Mode} The snake; it moves with every swipe, or by itself when asked to. */
export const numberSnake = makeSlideMode({
  id: 'number-snake',
  group: 'other',
  name: 'Rắn số',
  tagline: 'Rắn ăn khối số để dài ra; các đốt đuôi cùng số thì gộp lại.',
  rules: [
    'Bàn 10×10. Rắn lúc đầu chỉ có một đốt mang số 2 ở giữa bàn, và trên bàn có sẵn 7 khối rời. Mỗi lần vuốt, đầu rắn đi một ô theo hướng đó và thân đi theo. Rắn không quay ngược lại được. Các đốt rắn màu xám, riêng đầu rắn màu kem và có mũi tên.',
    'Đầu rắn đi vào khối rời nào cũng ăn được, dù là số mấy, và được điểm bằng số đó. Số vừa ăn thành một đốt mới ở đuôi. Khi hai đốt cuối cùng số, chúng gộp thành một đốt gấp đôi, được điểm bằng số mới, rồi xét tiếp hai đốt cuối. Hãy chọn thứ tự ăn để đuôi gộp dồn lên.',
    'Sau mỗi bước, một khối rời mới hiện ở ô trống ngẫu nhiên khi trên bàn có ít hơn 33 khối rời: 2 (40%), 4 (28%), 8 (14%), 16 (8%), 32 (4%), 64 (3%), 128, 256 và 512 (mỗi số 1%).',
    'Rắn đi theo từng lần vuốt, không giới hạn thời gian. Bật Tự bò thì cứ 0,45 giây rắn tự đi thêm một ô theo hướng cuối cùng; vuốt vẫn làm rắn đi ngay một ô. Bấm lần nữa để tắt.',
    'Có một đốt 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi đầu rắn đâm vào mép bàn hoặc vào thân mình. Đi vào ô mà đuôi vừa rời thì không sao.',
  ],
  goal: '2048',
  sources: [
    'https://github.com/legralltitouan/Snake2048/blob/HEAD/jeu.c',
    'https://github.com/legralltitouan/Snake2048/blob/HEAD/serpent.c',
  ],
  clock: 450,
  board: BOARD,
  table: [[2, 40], [4, 28], [8, 14], [16, 8], [32, 4], [64, 3], [128, 1], [256, 1], [512, 1]],
  target: 2048,
  fields: {
    body: { start: () => [], check: isSnake },
    facing: { start: () => 'right', check: (value) => Object.hasOwn(ARROWS, value) },
    isDead: { start: () => false, check: isFlag },
    crawls: { start: () => false, check: isFlag },
  },
  start(turn) {
    turn.state.body = [turn.add(`${SIZE / 2},${SIZE / 2}`, 2).key];
    return FIRST_LOOSE;
  },
  slide: (turn) => crawl(turn, String(turn.dir)),
  spawn: loose,
  tick(turn) {
    if (!turn.state.crawls) return;
    crawl(turn, turn.state.facing);
    turn.snap();
    turn.state.moves += 1;
    turn.spawn(loose(turn));
  },
  ends: ({ isDead }) => isDead,
  tools: [
    {
      id: 'crawl',
      label: 'Tự bò',
      key: 't',
      targets: () => [[]],
      use(turn) {
        turn.state.crawls = !turn.state.crawls;
      },
    },
  ],
  face({ key, value }, { body, facing }) {
    const place = body.indexOf(key);
    const { text, look } = numberFace(value);
    if (place < 0) return { text, look };
    if (place > 0) return { text, look, tone: 'stone', label: `thân rắn ${text}` };
    return { text: `${text}${ARROWS[facing]}`, look, tone: 'tool', label: `đầu rắn ${text}` };
  },
  stats(state) {
    const snake = segments(state);
    return [
      { label: 'Độ dài', value: String(snake.length) },
      { label: 'Đốt cuối', value: numberText(snake[snake.length - 1].value) },
      { label: 'Tự bò', value: state.crawls ? 'bật' : 'tắt' },
    ];
  },
  note: ({ isDead }) => (isDead ? 'Rắn đã đâm vào mép bàn hoặc vào thân mình.' : undefined),
});
