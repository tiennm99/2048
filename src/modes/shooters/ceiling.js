import { isCount, isPowerOfTwo } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { randomInt, weighted } from '../core/rng.js';

const LANES = 5;
const ROWS = 7;
/** Every new row adds small blocks of this many sizes. */
const ROW_SIZES = 3;
/** Shots before the ceiling drops for the first time, and at the fastest. */
const LONGEST_WAIT = 18;
const SHORTEST_WAIT = 8;
/** Shots that merges can add to a full wait. */
const EXTRA_WAIT = 6;
const MAX_HAMMERS = 3;
/** A new largest block earns a hammer from this value on. */
const HAMMER_VALUE = 128;
/** The merge of a chain that earns a hammer. */
const HAMMER_CHAIN = 5;

/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../contract.js').ModeState} ModeState */
/** @typedef {import('../contract.js').Action} Action */
/** @typedef {import('../contract.js').Frame} Frame */
/** @typedef {{ key: number, value: number }} Block */
/** @typedef {{ lane: number, row: number }} Cell */
/**
 * @typedef {object} CeilingFields
 * @property {Block[][]} lanes Blocks of each lane, top row first.
 * @property {number} current Value to shoot now.
 * @property {number} next Value that follows.
 * @property {number} best Largest block made by a merge, 2 before the first one.
 * @property {number} drops How often the ceiling has dropped.
 * @property {number} wait Shots left until it drops again.
 * @property {number} hammers Hammers held.
 * @typedef {ModeState & CeilingFields} CeilingState
 */

const LANE_LIST = Array.from({ length: LANES }, (_, lane) => lane);
const cellId = (/** @type {number} */ lane, /** @type {number} */ row) => `${lane}-${row}`;

/** The row below the line holds a block only when a lane has been pushed over it. */
const CELLS = Array.from({ length: LANES * (ROWS + 1) }, (_, index) => {
  const [lane, row] = [index % LANES, Math.floor(index / LANES)];
  /** @type {import('../contract.js').ViewCell} */
  const cell = { id: cellId(lane, row), x: lane + 0.5, y: row + 0.5, label: `Làn ${lane + 1}, hàng ${row + 1}` };
  return row < ROWS ? cell : { ...cell, kind: 'danger', label: `Làn ${lane + 1}, dưới vạch` };
});

/**
 * @param {number} best Largest block made.
 * @returns {number} Smallest block in play: 4 once 2048 is made, 8 from 4096, and so on.
 */
const floorOf = (best) => Math.max(2, best / 512);

/**
 * @param {number} best Largest block made.
 * @returns {number} Largest value a new block can have.
 */
const topOf = (best) => Math.min(floorOf(best) * 32, Math.max(floorOf(best) * 4, best / 4));

/**
 * @param {number} drops How often the ceiling has dropped.
 * @returns {number} Shots until it drops again.
 */
const waitAfter = (drops) => Math.max(SHORTEST_WAIT, LONGEST_WAIT - Math.floor(drops / 2));

/**
 * Draws the value of a block to shoot. With n sizes, the smallest has weight n², the next (n - 1)².
 * @param {{ rng: number, best: number }} draft State being made.
 * @returns {number} The value.
 */
function drawValue(draft) {
  const floor = floorOf(draft.best);
  const sizes = Math.log2(topOf(draft.best) / floor) + 1;
  return weighted(
    draft,
    Array.from({ length: sizes }, (_, step) => /** @type {const} */ ([floor * 2 ** step, (sizes - step) ** 2])),
  );
}

/**
 * Pushes a new row in from the top. None of its blocks equals a neighbour, so nothing merges.
 * @param {Pick<CeilingState, 'rng' | 'best' | 'nextId' | 'lanes'>} draft State being made.
 */
function addRow(draft) {
  /** @type {Block[]} */
  const row = [];
  for (const lane of LANE_LIST) {
    const near = [row[lane - 1]?.value, draft.lanes[lane][0]?.value];
    const valueAt = (/** @type {number} */ size) => floorOf(draft.best) * 2 ** (size % ROW_SIZES);
    let size = randomInt(draft, 0, ROW_SIZES - 1);
    while (near.includes(valueAt(size))) size += 1;
    row.push({ key: draft.nextId, value: valueAt(size) });
    draft.nextId += 1;
  }
  draft.lanes = draft.lanes.map((blocks, lane) => [row[lane], ...blocks]);
}

/**
 * @param {Block[][]} lanes Board.
 * @param {number} lane Lane index.
 * @param {number} value Value to shoot.
 * @returns {boolean} Whether the lane has room, or ends in an equal block.
 */
const accepts = (lanes, lane, value) => lanes[lane].length < ROWS || lanes[lane][ROWS - 1].value === value;

/**
 * @param {Block[][]} lanes Board.
 * @param {number} value Value to shoot.
 * @returns {boolean} Whether any lane takes it.
 */
const fits = (lanes, value) => LANE_LIST.some((lane) => accepts(lanes, lane, value));

/**
 * @param {Pick<CeilingState, 'lanes' | 'current' | 'next' | 'hammers'>} state Game.
 * @returns {boolean} Whether a lane is over the line, or no shot, swap or hammer can help.
 */
function isLost({ lanes, current, next, hammers }) {
  if (lanes.some((blocks) => blocks.length > ROWS)) return true;
  return hammers === 0 && !fits(lanes, current) && !fits(lanes, next);
}

/**
 * Finds the equal direct neighbours of a block.
 * @param {Block[][]} lanes Board.
 * @param {Cell} cell Its cell.
 * @returns {Cell[]} Cells above, left, right and below, in this order.
 */
function equalNeighbours(lanes, { lane, row }) {
  const { value } = lanes[lane][row];
  return [
    { lane, row: row - 1 },
    { lane: lane - 1, row },
    { lane: lane + 1, row },
    { lane, row: row + 1 },
  ].filter((cell) => lanes[cell.lane]?.[cell.row]?.value === value);
}

/**
 * @param {Block[][]} lanes Board.
 * @param {number} key Key of a block.
 * @returns {Cell | null} Its cell, or null when it has gone.
 */
function locate(lanes, key) {
  const lane = lanes.findIndex((blocks) => blocks.some((block) => block.key === key));
  return lane < 0 ? null : { lane, row: lanes[lane].findIndex((block) => block.key === key) };
}

/**
 * @param {Block[][]} lanes Board.
 * @returns {import('../contract.js').ViewTile[]} Its tiles.
 */
const tilesOf = (lanes) =>
  lanes.flatMap((blocks, lane) =>
    blocks.map(({ key, value }, row) => ({ key, cell: cellId(lane, row), ...numberFace(value) })),
  );

/**
 * Merges equal neighbours into a block, which doubles once for each of them.
 * @param {CeilingState} draft State being made.
 * @param {Cell} cell Cell of the block.
 * @param {Cell[]} equal Cells of its equal neighbours.
 * @param {number} chain Which merge of this action it is, from 1.
 * @returns {{ frame: Frame, moved: number[] }} What happened, and the keys of the blocks that slid up.
 */
function merge(draft, cell, equal, chain) {
  const kept = draft.lanes[cell.lane][cell.row];
  const value = kept.value * 2 ** equal.length;
  const gone = equal.map(({ lane, row }) => draft.lanes[lane][row].key);
  draft.lanes = draft.lanes.map((blocks) =>
    blocks.filter(({ key }) => !gone.includes(key)).map((block) => (block === kept ? { ...block, value } : block)),
  );
  draft.score += value * chain;
  const earned = Number(value > draft.best && value >= HAMMER_VALUE) + Number(chain === HAMMER_CHAIN);
  draft.hammers = Math.min(MAX_HAMMERS, draft.hammers + earned);
  draft.best = Math.max(draft.best, value);
  if (chain > 1 || equal.length > 1) draft.wait = Math.min(draft.wait + 1, waitAfter(draft.drops) + EXTRA_WAIT);
  const place = cellId(cell.lane, cell.row);
  return {
    frame: {
      tiles: tilesOf(draft.lanes),
      gone: gone.map((key) => ({ key, cell: place })),
      gains: [{ cell: place, text: `+${value * chain}` }],
    },
    moved: equal.flatMap(({ lane, row }) => draft.lanes[lane].slice(row).map(({ key }) => key)),
  };
}

/**
 * Removes the blocks that have become too small and raises the waiting ones.
 * @param {CeilingState} draft State being made.
 * @param {number} floor Smallest block in play.
 * @returns {{ frame: Frame, moved: number[] }} What happened, and the keys of the blocks that slid up.
 */
function retire(draft, floor) {
  const before = draft.lanes;
  draft.lanes = before.map((blocks) => blocks.filter(({ value }) => value >= floor));
  draft.current = Math.max(draft.current, floor);
  draft.next = Math.max(draft.next, floor);
  return {
    frame: {
      tiles: tilesOf(draft.lanes),
      gone: before.flatMap((blocks, lane) =>
        blocks.flatMap(({ key, value }, row) => (value < floor ? [{ key, cell: cellId(lane, row) }] : [])),
      ),
    },
    moved: draft.lanes.flatMap((blocks, lane) =>
      blocks.filter((block, row) => before[lane][row] !== block).map(({ key }) => key),
    ),
  };
}

/**
 * Merges until nothing can. The block merged last is tried first, then those that have just slid up.
 * @param {CeilingState} draft State being made.
 * @param {number[]} keys Blocks to try, in order.
 * @returns {Frame[]} What happened.
 */
function resolve(draft, keys) {
  /** @type {Frame[]} */
  const frames = [];
  let floor = floorOf(draft.best);
  let queue = keys;
  let chain = 0;
  for (;;) {
    while (queue.length > 0) {
      const [key, ...rest] = queue;
      const cell = locate(draft.lanes, key);
      const equal = cell ? equalNeighbours(draft.lanes, cell) : [];
      if (!cell || equal.length === 0) {
        queue = rest;
        continue;
      }
      chain += 1;
      const { frame, moved } = merge(draft, cell, equal, chain);
      frames.push(frame);
      queue = [...new Set([key, ...moved, ...rest])];
    }
    if (floorOf(draft.best) === floor) return frames;
    floor = floorOf(draft.best);
    const { frame, moved } = retire(draft, floor);
    frames.push(frame);
    queue = moved;
  }
}

/**
 * Shoots the current block up a lane; the ceiling drops when its wait is over.
 * @param {CeilingState} state Game before the shot.
 * @param {number} lane Lane index.
 * @returns {ReturnType<Mode['play']>} Result, or null when the lane refuses the block.
 */
function shoot(state, lane) {
  if (!LANE_LIST.includes(lane) || !accepts(state.lanes, lane, state.current)) return null;
  const shot = { key: state.nextId, value: state.current };
  const lanes = state.lanes.map((blocks, index) => (index === lane ? [...blocks, shot] : blocks));
  const draft = { ...state, lanes, nextId: state.nextId + 1 };
  // In a full lane the lowest block takes in the shot, which has no place of its own.
  const active = lanes[lane][Math.min(lanes[lane].length, ROWS) - 1];
  const frames = [{ tiles: tilesOf(lanes) }, ...resolve(draft, [active.key])];
  draft.current = draft.next;
  draft.next = drawValue(draft);
  draft.wait -= 1;
  if (draft.wait === 0) {
    addRow(draft);
    draft.drops += 1;
    draft.wait = waitAfter(draft.drops);
    frames.push({ tiles: tilesOf(draft.lanes) });
  }
  draft.over = isLost(draft);
  return { state: draft, frames };
}

/**
 * Smashes one block, which costs no shot.
 * @param {CeilingState} state Game.
 * @param {string | undefined} id Cell of the block.
 * @returns {ReturnType<Mode['play']>} Result, or null without a hammer or a block there.
 */
function smash(state, id) {
  const tile = tilesOf(state.lanes).find(({ cell }) => cell === id);
  if (state.hammers === 0 || !tile) return null;
  const { lane, row } = /** @type {Cell} */ (locate(state.lanes, tile.key));
  const lanes = state.lanes.with(lane, state.lanes[lane].toSpliced(row, 1));
  const draft = { ...state, lanes, hammers: state.hammers - 1 };
  const gone = [{ key: tile.key, cell: tile.cell }];
  const moved = lanes[lane].slice(row).map(({ key }) => key);
  const frames = [{ tiles: tilesOf(lanes), gone }, ...resolve(draft, moved)];
  draft.over = isLost(draft);
  return { state: draft, frames };
}

/**
 * Checks data read from storage.
 * @param {any} data Anything.
 * @returns {boolean} Whether it is a settled game of this mode.
 */
function isState(data) {
  if (typeof data !== 'object' || data === null) return false;
  const { lanes, current, next, best, drops, wait, hammers, score, rng, nextId, won, over } = data;
  if (![score, rng, nextId, drops, wait, hammers].every(isCount) || rng >= 2 ** 32 || !isPowerOfTwo(best)) return false;
  if (wait < 1 || wait > waitAfter(drops) + EXTRA_WAIT || hammers > MAX_HAMMERS) return false;
  const [floor, top] = [floorOf(best), topOf(best)];
  const isValue = (/** @type {any} */ value, /** @type {number} */ limit) =>
    isPowerOfTwo(value) && value >= floor && value <= limit;
  const isBlock = (/** @type {any} */ block) =>
    isCount(block?.key) && block.key < nextId && isValue(block.value, Math.max(best, top));
  if (!isValue(current, top) || !isValue(next, top) || !Array.isArray(lanes) || lanes.length !== LANES) return false;
  if (!lanes.every((blocks) => Array.isArray(blocks) && blocks.length <= ROWS + 1 && blocks.every(isBlock))) return false;
  const blocks = lanes.flat();
  if (new Set(blocks.map(({ key }) => key)).size !== blocks.length) return false;
  if (lanes.some((list, lane) => list.some((_, row) => equalNeighbours(lanes, { lane, row }).length > 0))) return false;
  return won === false && over === isLost(data);
}

/** @type {Mode} The falling-ceiling shooter: a turn is a shot, and swaps and hammers are free. */
export default {
  id: 'shooter-ceiling',
  group: 'other',
  name: 'Bắn khối, trần hạ dần',
  tagline: 'Trần hạ dần theo số lượt bắn; được đổi khối tự do và có búa.',
  rules: [
    'Bàn có 5 làn, mỗi làn 7 hàng, khối treo từ trần xuống. Ván mới có sẵn một hàng khối 2, 4 hoặc 8. Chọn một làn để bắn khối hiện tại lên; khối dừng ngay dưới khối thấp nhất của làn. Làn đủ 7 khối chỉ nhận khối cùng số với khối dưới cùng.',
    'Khối vừa bắn hút mọi khối cùng số nằm sát trên, dưới, trái, phải, không tính chéo, và nhân đôi một lần cho mỗi khối: ×2, ×4, ×8. Khối mới nằm ở chỗ khối vừa bắn. Các khối bên dưới trượt lên; nếu lại có khối cùng số chạm nhau thì gộp tiếp thành liên hoàn. Lần gộp đầu được điểm bằng số trên khối mới, lần thứ hai gấp đôi, lần thứ ba gấp ba, cứ thế tăng.',
    'Sau 18 lượt bắn, trần hạ: một hàng khối mới, lấy từ 3 số nhỏ nhất còn trong cuộc chơi, đẩy cả bàn xuống một hàng. Cứ hai lần hạ thì phải chờ ít đi 1 lượt, thấp nhất là 8. Mỗi lần gộp từ lần thứ hai của liên hoàn, và mỗi lần gộp từ 3 khối trở lên, hoãn trần thêm 1 lượt, nhiều nhất là hơn mức chờ hiện tại 6 lượt.',
    'Đổi khối hiện tại với khối tiếp theo lúc nào cũng được. Búa đập bỏ một khối bất kỳ trên bàn. Cả hai đều không tính là lượt bắn. Bạn có sẵn 1 búa và giữ được nhiều nhất 3; có thêm búa khi tạo được khối lớn nhất mới từ 128 trở lên, và khi liên hoàn đạt 5 lần gộp.',
    'Khối mới là một trong 3 đến 6 số nhỏ nhất còn trong cuộc chơi, số càng nhỏ càng hay gặp. Tạo được 2048 thì mọi khối 2 rời bàn và không xuất hiện nữa, khối 2 đang chờ bắn thành khối 4; tạo được 4096 thì đến khối 4, cứ thế tiếp. Khối rời bàn không có điểm.',
    'Hết ván khi trần đẩy một làn quá 7 khối, xuống hàng đỏ dưới cùng, hoặc khi không làn nào nhận khối hiện tại lẫn khối tiếp theo mà bạn đã hết búa.',
  ],
  goal: 'Không giới hạn',
  sources: [
    'https://www.arealme.com/2048-merge-shooter/en/',
    'https://areal.me/static/libs/2048-merge-shooter/2048-merge-shooter.20261105a.js',
  ],
  input: 'columns',

  newGame(seed) {
    const draft = {
      score: 0,
      rng: seed >>> 0,
      nextId: 1,
      won: false,
      over: false,
      lanes: LANE_LIST.map(() => /** @type {Block[]} */ ([])),
      current: 2,
      next: 2,
      best: 2,
      drops: 0,
      wait: waitAfter(0),
      hammers: 1,
    };
    addRow(draft);
    draft.current = drawValue(draft);
    draft.next = drawValue(draft);
    return draft;
  },

  play(/** @type {CeilingState} */ state, action) {
    if (state.over) return null;
    if (action.type === 'column') return shoot(state, action.column);
    if (action.type !== 'tool') return null;
    if (action.tool === 'hammer') return smash(state, action.cells?.[0]);
    if (action.tool !== 'swap' || state.current === state.next) return null;
    return {
      state: { ...state, current: state.next, next: state.current },
      frames: [{ tiles: tilesOf(state.lanes) }],
    };
  },

  actions(/** @type {CeilingState} */ { lanes, current, next, hammers, over }) {
    if (over) return [];
    /** @type {Action[]} */
    const list = LANE_LIST.filter((lane) => accepts(lanes, lane, current)).map((column) => ({ type: 'column', column }));
    if (current !== next) list.push({ type: 'tool', tool: 'swap' });
    if (hammers > 0) list.push(...tilesOf(lanes).map(({ cell }) => ({ type: /** @type {const} */ ('tool'), tool: 'hammer', cells: [cell] })));
    return list;
  },

  view(/** @type {CeilingState} */ { lanes, current, next, hammers, wait, over }) {
    const piece = (/** @type {string} */ label, /** @type {number} */ value) => ({ label, tiles: [numberFace(value)] });
    const stuck = !over && !fits(lanes, current);
    return {
      width: LANES,
      height: ROWS + 1,
      cells: CELLS,
      tiles: tilesOf(lanes),
      stats: [{ label: 'Trần hạ sau', value: `${wait} lượt` }],
      pieces: [piece('Hiện tại', current), piece('Tiếp theo', next)],
      tools: [
        { id: 'swap', label: 'Đổi khối', enabled: !over && current !== next, key: 's' },
        { id: 'hammer', label: 'Búa', enabled: !over && hammers > 0, count: hammers, picks: 1, key: 'h' },
      ],
      ...(stuck && { note: `Không làn nào nhận khối ${numberFace(current).text}. Hãy đổi khối hoặc dùng búa.` }),
    };
  },

  isState,
};
