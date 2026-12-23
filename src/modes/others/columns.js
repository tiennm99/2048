/** Modes in which the first block or card of a queue goes into a column the player chooses. */
import { rectBoard } from '../core/boards.js';
import { isCount, isFlag, isPowerOfTwo } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { pick, randomInt, weighted } from '../core/rng.js';
import { makeSlideMode } from '../core/slide.js';
import { fall, stackOn, tilesByCell } from './cells.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../core/boards.js').Board} Board */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */

/**
 * @param {string} label Vietnamese label.
 * @param {number[]} values Values of blocks to show side by side.
 * @returns {{ label: string, tiles: { text: string, look: number, dx: number }[] }} Piece for the view.
 */
const piece = (label, values) => ({ label, tiles: values.map((value, dx) => ({ ...numberFace(value), dx })) });

/**
 * Makes the field with the waiting blocks, the current one first.
 * @param {number} length Blocks that are known in advance, the current one included.
 * @param {(holder: SlideState, index: number) => number} draw Draws a block for a new game.
 * @returns {import('../core/slide.js').Field} The field.
 */
const queueOf = (length, draw) => ({
  start: (holder) => Array.from({ length }, (_, index) => draw(holder, index)),
  check: (value) => Array.isArray(value) && value.length === length && value.every(isPowerOfTwo),
});

/**
 * Takes the first block off the queue and adds a new one at its end.
 * @param {Turn} turn Turn.
 * @param {number} value The new block.
 */
function advance(turn, value) {
  turn.state.queue = [...turn.state.queue.slice(1), value];
}

/**
 * @param {readonly CellId[][]} lines Columns, each from the end where it starts to fill.
 * @returns {(state: SlideState) => boolean} Whether no tile of a game hangs in the air.
 */
const isStacked = (lines) => (state) =>
  lines.reduce((sum, line) => sum + stackOn(state, line).length, 0) === state.tiles.length;

/**
 * Lists the columns that are not full.
 * @param {SlideState} state State.
 * @param {readonly CellId[][]} lines Columns.
 * @returns {number[]} Their places from the left.
 */
const withRoom = (state, lines) =>
  lines.flatMap((line, column) => (stackOn(state, line).length < line.length ? [column] : []));

/**
 * Drops the current block onto its column.
 * @param {Turn} turn Turn.
 * @param {number} column Column with room.
 * @returns {Tile} The block.
 */
function drop(turn, column) {
  const line = turn.board.lines.down[column];
  turn.state.moves += 1;
  const block = turn.add(line[stackOn(turn.state, line).length], turn.state.queue[0]);
  turn.snap();
  return block;
}

/** @type {(board: Board, cells: CellId[]) => Board} The board with some cells tinted as dangerous. */
const withDanger = (board, cells) => ({
  ...board,
  cells: board.cells.map((cell) => (cells.includes(cell.id) ? { ...cell, kind: /** @type {const} */ ('danger') } : cell)),
});

/** @type {(cell: CellId, x: number, y: number) => CellId} The cell so many columns to the right and rows down. */
function shifted(cell, x, y) {
  const [column, row] = cell.split(',').map(Number);
  return `${column + x},${row + y}`;
}

const TALL = withDanger(rectBoard(5, 10), ['2,0']);
const MIDDLE = 2;
/** Score from which 8 can come, too. */
const EIGHTS_FROM = 4500;

/** Milliseconds between ticks of the clock that hurries the player. */
const TICK = 300;
/** Ticks to place a block at the start, ticks lost with every so many points, and the fewest. */
const SLOWEST = 24;
const LOST = 2;
const LOST_EVERY = 1500;
const FASTEST = 4;

/** @type {(score: number) => number} Ticks to place the next block. */
const ticksAt = (score) => Math.max(FASTEST, SLOWEST - LOST * Math.floor(score / LOST_EVERY));

/** @type {(holder: SlideState) => number} */
const drawSmall = (holder) =>
  weighted(holder, holder.score < EIGHTS_FROM ? [[2, 76], [4, 24]] : [[2, 76], [4, 20], [8, 4]]);

/**
 * Finds the pairs that merge together. Every block takes part in one pair at most.
 * @param {SlideState} state State.
 * @returns {[Tile, Tile][]} Pairs, first the block whose cell the result gets.
 */
function pairsIn(state) {
  const at = tilesByCell(state);
  const used = new Set();
  /** @type {[Tile, Tile][]} */
  const pairs = [];
  const isFree = (/** @type {Tile | undefined} */ other, /** @type {Tile} */ tile) => other?.value === tile.value && !used.has(other);
  for (let y = TALL.height - 1; y >= 0; y -= 1) {
    for (let x = 0; x < TALL.width; x += 1) {
      const tile = at.get(`${x},${y}`);
      if (!tile || used.has(tile)) continue;
      const [below, right] = [at.get(`${x},${y + 1}`), at.get(`${x + 1},${y}`)];
      const pair = isFree(below, tile) ? [below, tile] : isFree(right, tile) ? [tile, right] : null;
      if (!pair) continue;
      pairs.push(/** @type {[Tile, Tile]} */ (pair));
      pair.forEach((part) => used.add(part));
    }
  }
  return pairs;
}

/**
 * Drops the current block, merges wave after wave and starts the time of the next block.
 * @param {Turn} turn Turn.
 * @param {number} column Column with room.
 */
function dropAndPair(turn, column) {
  drop(turn, column);
  let pairs = pairsIn(turn.state);
  for (let wave = 1; pairs.length > 0; wave += 1) {
    for (const pair of pairs) turn.merge(pair, [pair[0].cell], pair[0].value * 2, pair[0].value * 2 * wave);
    turn.snap();
    fall(turn);
    turn.snap();
    pairs = pairsIn(turn.state);
  }
  advance(turn, drawSmall(turn.state));
  turn.state.mayHold = true;
  turn.state.left = ticksAt(turn.state.score);
}

/** @type {Mode} Tall columns in which blocks merge pair by pair, wave after wave, against the clock. */
export const dropPairs = makeSlideMode({
  id: 'drop-pairs',
  group: 'other',
  name: 'Thả khối, gộp từng cặp',
  tagline: 'Thả khối trước khi hết giờ; gộp từng cặp, liên hoàn nhân điểm.',
  rules: [
    'Bàn có 5 cột, mỗi cột 10 ô, lúc đầu trống. Chọn một cột còn chỗ để thả khối hiện tại xuống; khối nằm trên đỉnh cột đó. Bạn luôn thấy trước 3 khối tiếp theo.',
    'Hai khối cùng số chạm cạnh nhau sẽ gộp thành một khối gấp đôi. Bàn được xét từng đợt, từ hàng dưới lên và từ trái sang phải: khối nào cũng gộp với khối cùng số ngay bên dưới trước, không có thì mới gộp với khối bên phải. Mỗi khối chỉ vào một cặp trong một đợt, và các cặp gộp cùng lúc. Khối mới nằm ở ô dưới, hoặc ô bên trái.',
    'Sau mỗi đợt, các khối rơi xuống lấp chỗ trống rồi bàn được xét lại, cho tới khi hết cặp. Mỗi lần gộp được điểm bằng số trên khối mới, nhân 2 ở đợt thứ hai, nhân 3 ở đợt thứ ba, cứ thế tăng.',
    'Nút Giữ khối cất khối hiện tại đi và lấy khối tiếp theo; khi đã có khối đang giữ thì hai khối đổi chỗ cho nhau. Mỗi lượt thả chỉ được dùng một lần.',
    'Lúc đầu bạn có 7,2 giây để thả mỗi khối; cứ thêm 1500 điểm thì bớt 0,6 giây, thấp nhất là 1,2 giây. Hết giờ, khối tự rơi xuống cột giữa. Dùng Giữ khối thì thời gian đếm lại từ đầu. Đồng hồ chạy từ thao tác đầu tiên.',
    'Khối mới mang số 2 (76%) hoặc 4 (24%). Từ 4500 điểm trở đi là 2 (76%), 4 (20%) hoặc 8 (4%). Hết ván khi cột giữa đầy tới ô đỏ trên cùng.',
  ],
  goal: 'Không giới hạn',
  sources: ['https://github.com/avalonlover1/2048-drop/blob/HEAD/game.js'],
  input: 'columns',
  clock: TICK,
  board: TALL,
  start: 0,
  fields: {
    queue: queueOf(4, drawSmall),
    held: { start: () => null, check: (value) => value === null || isPowerOfTwo(value) },
    mayHold: { start: () => true, check: isFlag },
    left: { start: () => SLOWEST, check: (value, { score }) => isCount(value) && value > 0 && value <= ticksAt(score) },
  },
  isSettled: (state) => isStacked(TALL.lines.down)(state) && pairsIn(state).length === 0,
  ends: (state) => stackOn(state, TALL.lines.down[MIDDLE]).length === TALL.height,
  columns: {
    targets: (state) => withRoom(state, TALL.lines.down),
    use: dropAndPair,
  },
  tick(turn) {
    turn.state.left -= 1;
    // The middle column always has room, because the game ends when it is full.
    if (turn.state.left === 0) dropAndPair(turn, MIDDLE);
  },
  tools: [
    {
      id: 'hold',
      label: 'Giữ khối',
      key: 'g',
      targets: ({ mayHold }) => (mayHold ? [[]] : []),
      use(turn) {
        const { queue, held } = turn.state;
        if (held === null) advance(turn, drawSmall(turn.state));
        else turn.state.queue = [held, ...queue.slice(1)];
        turn.state.held = queue[0];
        turn.state.mayHold = false;
        turn.state.left = ticksAt(turn.state.score);
      },
    },
  ],
  pieces: ({ queue, held }) => [
    piece('Hiện tại', [queue[0]]),
    piece('Tiếp theo', queue.slice(1)),
    piece('Giữ', held === null ? [] : [held]),
  ],
  stats: ({ left }) => [{ label: 'Tự thả sau', value: `${((left * TICK) / 1000).toFixed(1).replace('.', ',')} giây` }],
});

const LOW = withDanger(rectBoard(5, 6), ['0,0', '1,0', '2,0', '3,0', '4,0']);

/** @type {(state: Pick<SlideState, 'tiles'>) => number} Largest exponent a new block can have. */
function topExponent({ tiles }) {
  const largest = Math.log2(Math.max(2, ...tiles.map(({ value }) => value)));
  return largest <= 6 ? 3 : Math.floor((largest + 1) / 2);
}

/** @type {(holder: SlideState) => number} */
const drawGrowing = (holder) => 2 ** randomInt(holder, 1, topExponent(holder));

/**
 * Finds the equal blocks right beside, above and below a block.
 * @param {SlideState} state State.
 * @param {Tile} tile The block.
 * @returns {Tile[]} Up to four blocks.
 */
function equalAround(state, { cell, value }) {
  const at = tilesByCell(state);
  const around = [shifted(cell, 0, 1), shifted(cell, -1, 0), shifted(cell, 1, 0), shifted(cell, 0, -1)];
  return around.flatMap((other) => at.get(other) ?? []).filter((other) => other.value === value);
}

/** @type {Mode} Low columns in which a block takes in all its equal neighbours at once. */
export const dropNeighbours = makeSlideMode({
  id: 'drop-neighbours',
  group: 'other',
  name: 'Thả khối, hút bốn phía',
  tagline: 'Khối thả xuống hút mọi khối cùng số sát cạnh: ×2, ×4, ×8.',
  rules: [
    'Bàn có 5 cột, mỗi cột 6 ô, lúc đầu trống. Chọn một cột để thả khối hiện tại xuống; khối nằm trên đỉnh cột đó. Bạn thấy trước khối tiếp theo.',
    'Khối vừa thả hút mọi khối cùng số nằm sát trên, dưới, trái, phải, không tính chéo, và nhân đôi một lần cho mỗi khối: ×2, ×4, ×8. Khối mới ở lại ô của khối vừa thả.',
    'Sau đó mọi khối rơi xuống lấp chỗ trống. Khối nào vừa lớn lên hoặc vừa rơi lại hút như trên, lần lượt từ hàng dưới lên và từ trái sang phải, rồi các khối rơi tiếp, cho tới khi bàn đứng yên. Mỗi lần hút được điểm bằng số trên khối mới.',
    'Khối đầu tiên là 2. Khối mới là 2, 4 hoặc 8 với khả năng như nhau. Khi trên bàn có khối từ 128 thì có thêm 16, từ 512 thêm 32, từ 2048 thêm 64: cứ khối lớn nhất tăng gấp bốn thì có thêm một số.',
    'Hết ván khi bàn đã đứng yên mà vẫn còn khối ở hàng đỏ trên cùng.',
  ],
  goal: 'Không giới hạn',
  sources: [
    'https://github.com/zukahai/Drop-The-Number/blob/HEAD/src/Utils/blockMove.js',
    'https://github.com/zukahai/Drop-The-Number/blob/HEAD/src/Utils/utils.js',
  ],
  input: 'columns',
  board: LOW,
  start: 0,
  fields: { queue: queueOf(2, (holder, index) => (index === 0 ? 2 : drawGrowing(holder))) },
  isSettled: (state) =>
    isStacked(LOW.lines.down)(state) && state.tiles.every((tile) => equalAround(state, tile).length === 0),
  ends: ({ tiles }) => tiles.some(({ cell }) => cell.endsWith(',0')),
  columns: {
    targets: (state) => withRoom(state, LOW.lines.down),
    use(turn, column) {
      let active = new Set([drop(turn, column).key]);
      while (active.size > 0) {
        const grown = [];
        for (let y = LOW.height - 1; y >= 0; y -= 1) {
          for (let x = 0; x < LOW.width; x += 1) {
            const tile = turn.tileAt(`${x},${y}`);
            const equal = tile && active.has(tile.key) ? equalAround(turn.state, tile) : [];
            if (!tile || equal.length === 0) continue;
            turn.merge([tile, ...equal], [tile.cell], tile.value * 2 ** equal.length);
            grown.push(tile.key);
          }
        }
        turn.snap();
        const before = turn.shifts.length;
        fall(turn);
        turn.snap();
        active = new Set([...grown, ...turn.shifts.slice(before).map(({ key }) => key)]);
      }
      advance(turn, drawGrowing(turn.state));
    },
  },
  pieces: ({ queue }) => [piece('Hiện tại', [queue[0]]), piece('Tiếp theo', [queue[1]])],
});

const CARDS = Object.freeze([2, 4, 8, 16, 32, 64]);
/** The card that leaves the table. */
const LAST_CARD = 2048;

/** @type {(holder: SlideState) => number} */
const drawCard = (holder) => pick(holder, CARDS);

/**
 * Makes a game of card columns. Cards hang from the top, so the last card of a column is its lowest.
 * @param {Omit<import('../core/slide.js').SlideDefinition, 'board' | 'goal' | 'group' | 'points'> & {
 *   length: number,
 *   points: (merge: { value: number, chain: number }, state: SlideState) => number,
 *   leave: (turn: Turn, last: Tile, column: Tile[]) => void,
 * }} definition The usual definition; the cards a column holds, the points for making a card as the merge
 * number `chain` of a play, and what happens when the last card of a column has become 2048.
 * @returns {Mode} The mode.
 */
function cardMode({ length, points, leave, fields, pieces, ...definition }) {
  const board = rectBoard(4, length);
  const columns = board.lines.up;
  return makeSlideMode({
    ...definition,
    group: 'other',
    goal: 'Không giới hạn',
    input: 'columns',
    board,
    start: 0,
    fields: { queue: queueOf(2, drawCard), ...fields },
    isValue: (value) => isPowerOfTwo(value) && value < LAST_CARD,
    isSettled: (state) =>
      isStacked(columns)(state) &&
      columns.every((line) => stackOn(state, line).every(({ value }, index, stack) => value !== stack[index + 1]?.value)),
    columns: {
      targets: (state) =>
        columns.flatMap((line, column) => {
          const stack = stackOn(state, line);
          return stack.length < length || stack[length - 1].value === state.queue[0] ? [column] : [];
        }),
      use(turn, column) {
        const line = columns[column];
        const stack = stackOn(turn.state, line);
        const card = turn.state.queue[0];
        turn.state.moves += 1;
        let chain = 0;
        /** @type {(parts: Tile[]) => void} */
        const merge = (parts) => {
          chain += 1;
          const value = parts[0].value * 2;
          stack.push(...turn.merge(parts, [parts[0].cell], value, points({ value, chain }, turn.state)));
          turn.snap();
        };
        // A full column has no place for the card, so it merges on its way in.
        if (stack.length === length) merge([/** @type {Tile} */ (stack.pop())]);
        else {
          stack.push(turn.add(line[stack.length], card));
          turn.snap();
        }
        while (stack.length > 1 && stack[stack.length - 1].value === stack[stack.length - 2].value) merge(stack.splice(-2));
        const last = stack[stack.length - 1];
        if (last.value === LAST_CARD) leave(turn, last, stack);
        advance(turn, drawCard(turn.state));
      },
    },
    pieces: (state) => [
      piece('Hiện tại', [state.queue[0]]),
      piece('Tiếp theo', [state.queue[1]]),
      ...(pieces?.(state) ?? []),
    ],
  });
}

const DISCARDS = 2;

/** @type {Mode} Long columns, with discards and a growing multiplier. */
export const cardColumns = cardMode({
  id: 'card-columns',
  name: 'Xếp bài bốn cột',
  tagline: 'Lá trùng số gộp dồn lên; tạo 2048 thì dọn sạch cả cột.',
  rules: [
    'Có 4 cột bài, mỗi cột chứa được 8 lá, lúc đầu trống. Bạn thấy lá hiện tại và lá tiếp theo. Chọn một cột để đặt lá hiện tại vào cuối cột.',
    'Nếu lá vừa đặt trùng số với lá ngay trước nó, hai lá gộp thành một lá gấp đôi, và cứ thế gộp dồn lên khi còn trùng. Cột đủ 8 lá chỉ nhận lá trùng số với lá cuối cột.',
    'Trong một lượt, lần gộp đầu được điểm bằng số trên lá mới, lần thứ hai gấp đôi, lần thứ ba gấp ba, cứ thế tăng; tất cả còn nhân với hệ số, lúc đầu là 1.',
    'Tạo được lá 2048 thì cả cột đó được dọn sạch, hệ số tăng thêm 1 và bạn lại có đủ 2 lượt bỏ bài.',
    'Nút Bỏ lá này vứt lá hiện tại đi, bạn có sẵn 2 lượt. Các lá 2, 4, 8, 16, 32 và 64 có khả năng ra như nhau.',
    'Hết ván khi mọi cột đều đầy, lá hiện tại không trùng số với lá cuối cột nào và bạn đã hết lượt bỏ bài.',
  ],
  sources: [
    'https://github.com/taingmat/2048Solitaire/blob/HEAD/ConsoleSolitaire/GameStatus.java',
    'https://www.solitaireparadise.com/games_list/2048-solitaire.html',
  ],
  length: 8,
  fields: {
    discards: { start: () => DISCARDS, check: (value) => isCount(value) && value <= DISCARDS },
    factor: { start: () => 1, check: (value) => isCount(value) && value > 0 },
  },
  points: ({ value, chain }, { factor }) => value * chain * factor,
  leave(turn, _, column) {
    for (const card of column) turn.remove(card);
    turn.state.factor += 1;
    turn.state.discards = DISCARDS;
  },
  tools: [
    {
      id: 'discard',
      label: 'Bỏ lá này',
      key: 'x',
      count: ({ discards }) => discards,
      targets: ({ discards }) => (discards > 0 ? [[]] : []),
      use(turn) {
        turn.state.discards -= 1;
        advance(turn, drawCard(turn.state));
      },
    },
  ],
  stats: ({ factor }) => [{ label: 'Hệ số', value: `×${factor}` }],
});

/** @type {Mode} Short columns and no help at all. */
export const shortColumns = cardMode({
  id: 'short-columns',
  name: 'Xếp bài, cột ngắn',
  tagline: 'Mỗi cột chỉ chứa 5 lá và không có lượt bỏ bài nào.',
  rules: [
    'Có 4 cột bài, mỗi cột chứa được 5 lá, lúc đầu trống. Bạn thấy lá hiện tại và lá tiếp theo. Chọn một cột để đặt lá hiện tại vào cuối cột.',
    'Khi hai lá cuối cột trùng số, chúng gộp thành một lá gấp đôi, và cứ thế gộp dồn lên khi còn trùng. Cột đủ 5 lá chỉ nhận lá trùng số với lá cuối cột.',
    'Mỗi lần gộp được điểm bằng nửa số trên lá mới. Lá 2048 vừa tạo ra sẽ rời bàn và cho thêm 2048 điểm; các lá khác trong cột ở lại.',
    'Các lá 2, 4, 8, 16, 32 và 64 có khả năng ra như nhau. Hết ván khi mọi cột đều đầy và lá hiện tại không trùng số với lá cuối cột nào.',
  ],
  sources: ['https://github.com/geckon/2-n_solitaire/blob/HEAD/twn_solitaire/game.py'],
  length: 5,
  points: ({ value }) => value / 2,
  leave(turn, last) {
    turn.remove(last);
    turn.gain(last.cell, LAST_CARD);
  },
});
