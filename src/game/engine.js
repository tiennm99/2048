/**
 * Rules of the game, free of any UI. States are never mutated: every shot returns a new one.
 * Lanes are listed from the top row down, so index 0 is the block touching the ceiling.
 */

/** Number of lanes. */
export const COLS = 5;
/** Number of blocks a lane holds. */
export const ROWS = 7;

/** New blocks are the smallest block in play times one of these, each equally likely. */
const SPAWN_STEPS = Object.freeze([1, 2, 4, 8, 16]);
/** The largest block is this many times the smallest one in play, so 2s leave once 2048 is made. */
const REACH = 512;
/** The smallest block in play never grows past this; without a limit a careful game could go on for ever. */
const MAX_FLOOR = 1024;

/** Block ids stay below this, far from where adding 1 to a number stops working. */
const MAX_ID = 2 ** 32;

/** @typedef {{ id: number, value: number }} Block */
/** @typedef {{ lane: number, row: number }} Cell */
/**
 * @typedef {object} GameState
 * @property {Block[][]} lanes Blocks of each lane, top row first.
 * @property {Block} current Block to shoot now.
 * @property {Block} next Block that follows.
 * @property {number} best Largest block of this game so far, 0 before the first shot.
 * @property {number} score Sum of the values of all merged blocks.
 * @property {number} rng State of the random generator, an unsigned 32-bit integer.
 * @property {number} nextId Id of the next spawned block.
 * @property {boolean} over Whether the current block has no legal lane.
 */
/**
 * @typedef {object} LandStep
 * @property {'land'} type Kind of step.
 * @property {number} id Id of the shot block.
 * @property {Cell} cell Where it stops; `row` equals ROWS for a matching shot into a full lane.
 * @property {Block[][]} lanes Board after the step.
 */
/**
 * @typedef {object} MergeStep
 * @property {'merge'} type Kind of step.
 * @property {number} id Id of the block that stays and takes the new value.
 * @property {Cell} cell Where the merge happens, before gravity.
 * @property {{ id: number, cell: Cell }[]} absorbed Blocks that disappear into it.
 * @property {number} value Value of the merged block; also the points gained.
 * @property {Block[][]} lanes Board after the merge and after gravity.
 */
/**
 * @typedef {object} RetireStep
 * @property {'retire'} type Kind of step.
 * @property {number} floor Smallest block in play from now on.
 * @property {{ id: number, cell: Cell }[]} removed Blocks below it, which leave the board; may be none.
 * @property {Block[][]} lanes Board after they left and after gravity.
 */
/** @typedef {LandStep | MergeStep | RetireStep} Step */

/**
 * Gives the smallest block in play. Smaller ones leave the board and are not drawn any more.
 * @param {number} best Largest block of the game so far.
 * @returns {number} Its value.
 */
export function floorOf(best) {
  return Math.min(Math.max(best / REACH, 2), MAX_FLOOR);
}

/**
 * Lists the values a new block can have, each equally likely.
 * @param {number} best Largest block of the game so far.
 * @returns {number[]} Values, smallest first.
 */
export function spawnPool(best) {
  return SPAWN_STEPS.map((step) => step * floorOf(best));
}

/**
 * Draws the value of a new block (mulberry32, one draw per block).
 * @param {number} rng Generator state.
 * @param {number} best Largest block of the game so far.
 * @returns {{ rng: number, value: number }} New generator state and the block's value.
 */
function spawnValue(rng, best) {
  const state = (rng + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), state | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const fraction = ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  return { rng: state, value: spawnPool(best)[Math.floor(fraction * SPAWN_STEPS.length)] };
}

/**
 * Starts a game with an empty board.
 * @param {number} seed Any integer; the same seed gives the same sequence of blocks.
 * @returns {GameState} New game.
 */
export function newGame(seed) {
  const first = spawnValue(seed >>> 0, 0);
  const second = spawnValue(first.rng, 0);
  return {
    lanes: Array.from({ length: COLS }, () => []),
    current: { id: 1, value: first.value },
    next: { id: 2, value: second.value },
    best: 0,
    score: 0,
    rng: second.rng,
    nextId: 3,
    over: false,
  };
}

/**
 * Tells whether a lane accepts a block: it has room, or its lowest block has the same value.
 * @param {Block[][]} lanes Board.
 * @param {number} lane Lane index.
 * @param {number} value Value of the block to shoot.
 * @returns {boolean} True when the shot is legal.
 */
export function canShoot(lanes, lane, value) {
  const blocks = lanes[lane];
  return blocks !== undefined && (blocks.length < ROWS || blocks[blocks.length - 1].value === value);
}

/**
 * Finds every block of equal value connected to a cell, the cell itself first.
 * @param {Block[][]} lanes Board.
 * @param {Cell} start Cell to start from.
 * @returns {Cell[]} Cells of the group.
 */
function groupAt(lanes, start) {
  const { value } = lanes[start.lane][start.row];
  const group = [start];
  // The array grows while it is walked, which makes this a breadth-first search.
  for (const { lane, row } of group) {
    for (const cell of [
      { lane, row: row - 1 },
      { lane: lane - 1, row },
      { lane: lane + 1, row },
      { lane, row: row + 1 },
    ]) {
      if (lanes[cell.lane]?.[cell.row]?.value !== value) continue;
      if (group.some((seen) => seen.lane === cell.lane && seen.row === cell.row)) continue;
      group.push(cell);
    }
  }
  return group;
}

/**
 * Finds the first mergeable block, reading rows from the top and lanes from the left.
 * @param {Block[][]} lanes Board.
 * @returns {Cell[] | null} Its group, or null when nothing can merge.
 */
function firstGroup(lanes) {
  for (let row = 0; row <= ROWS; row += 1) {
    for (let lane = 0; lane < COLS; lane += 1) {
      if (!lanes[lane][row]) continue;
      const group = groupAt(lanes, { lane, row });
      if (group.length > 1) return group;
    }
  }
  return null;
}

/**
 * Merges a group into its first cell and lets every lane slide up.
 * @param {Block[][]} lanes Board.
 * @param {Cell[]} group Cells to merge; the first one keeps its block.
 * @returns {MergeStep} What happened.
 */
function merge(lanes, group) {
  const [cell, ...others] = group;
  const kept = lanes[cell.lane][cell.row];
  const value = kept.value * 2 ** others.length;
  const absorbed = others.map((other) => ({ id: lanes[other.lane][other.row].id, cell: other }));
  const gone = new Set(absorbed.map((block) => block.id));
  return {
    type: 'merge',
    id: kept.id,
    cell,
    absorbed,
    value,
    lanes: lanes.map((blocks) =>
      blocks.filter((block) => !gone.has(block.id)).map((block) => (block.id === kept.id ? { ...block, value } : block)),
    ),
  };
}

/**
 * Finds a block on the board.
 * @param {Block[][]} lanes Board.
 * @param {number} id Block id.
 * @returns {Cell} Its cell.
 */
function locate(lanes, id) {
  const lane = lanes.findIndex((blocks) => blocks.some((block) => block.id === id));
  return { lane, row: lanes[lane].findIndex((block) => block.id === id) };
}

/**
 * Removes every block below the smallest one in play and lets the lanes slide up.
 * @param {Block[][]} lanes Board.
 * @param {number} floor Smallest block in play.
 * @returns {RetireStep} What happened.
 */
function retire(lanes, floor) {
  return {
    type: 'retire',
    floor,
    removed: lanes.flatMap((blocks, lane) =>
      blocks.flatMap(({ id, value }, row) => (value < floor ? [{ id, cell: { lane, row } }] : [])),
    ),
    lanes: lanes.map((blocks) => blocks.filter(({ value }) => value >= floor)),
  };
}

/**
 * Merges until nothing can, and retires small blocks whenever the largest one has grown enough.
 * @param {Block[][]} lanes Board.
 * @param {number} floor Smallest block in play so far.
 * @param {number | null} active Id of the block just shot, if any.
 * @returns {{ lanes: Block[][], steps: (MergeStep | RetireStep)[], gained: number }} Settled board, what
 * happened and the points for it.
 */
function settle(lanes, floor, active) {
  /** @type {(MergeStep | RetireStep)[]} */
  const steps = [];
  let gained = 0;
  for (;;) {
    // The block just shot or merged goes first; then whatever sliding brought together.
    const own = active === null ? [] : groupAt(lanes, locate(lanes, active));
    const group = own.length > 1 ? own : firstGroup(lanes);
    if (group) {
      const step = merge(lanes, group);
      steps.push(step);
      ({ lanes, id: active } = step);
      gained += step.value;
      continue;
    }
    const raised = floorOf(maxValue(lanes));
    if (raised <= floor) return { lanes, steps, gained };
    floor = raised;
    const step = retire(lanes, floor);
    steps.push(step);
    ({ lanes } = step);
    active = null;
  }
}

/**
 * Tells whether no lane accepts a block.
 * @param {Block[][]} lanes Board.
 * @param {number} value Value of the block to shoot.
 * @returns {boolean} True when the game has ended.
 */
function isStuck(lanes, value) {
  return !lanes.some((_, lane) => canShoot(lanes, lane, value));
}

/**
 * Raises a waiting block to the smallest one in play.
 * @param {Block} block Block to shoot later.
 * @param {number} floor Smallest block in play.
 * @returns {Block} The same block, larger if it was too small.
 */
function raise(block, floor) {
  return { ...block, value: Math.max(block.value, floor) };
}

/**
 * Shoots the current block up a lane and resolves every merge it causes.
 * @param {GameState} state Game before the shot.
 * @param {number} lane Lane index.
 * @returns {{ state: GameState, steps: Step[] } | null} Settled game and the steps to animate, or
 * null when the shot is not legal and nothing changes.
 */
export function shoot(state, lane) {
  if (state.over || !canShoot(state.lanes, lane, state.current.value)) return null;
  const shot = state.current;
  const landed = state.lanes.map((blocks, index) => (index === lane ? [...blocks, shot] : blocks));
  const { lanes, steps, gained } = settle(landed, floorOf(state.best), shot.id);
  const best = maxValue(lanes);
  const drawn = spawnValue(state.rng, best);
  const current = raise(state.next, floorOf(best));
  return {
    steps: [{ type: 'land', id: shot.id, cell: { lane, row: state.lanes[lane].length }, lanes: landed }, ...steps],
    state: {
      lanes,
      current,
      next: { id: state.nextId, value: drawn.value },
      best,
      score: state.score + gained,
      rng: drawn.rng,
      nextId: state.nextId + 1,
      over: isStuck(lanes, current.value),
    },
  };
}

/**
 * Finds the largest block on the board.
 * @param {Block[][]} lanes Board.
 * @returns {number} Its value, or 0 on an empty board.
 */
export function maxValue(lanes) {
  return Math.max(0, ...lanes.flat().map((block) => block.value));
}

/**
 * Checks data read from storage, apart from the largest block.
 * @param {any} data Anything.
 * @param {number[]} pool Values a new block can have, smallest first; no block on the board is smaller.
 * @returns {boolean} True when it is a consistent, settled game.
 */
function isConsistent(data, pool) {
  if (typeof data !== 'object' || data === null) return false;
  const { lanes, current, next, score, rng, nextId, over } = data;
  const isCount = (/** @type {unknown} */ n) => Number.isSafeInteger(n) && Number(n) >= 0;
  const isBlock = (/** @type {any} */ block) =>
    isCount(block?.id) &&
    block.id < nextId &&
    isCount(block.value) &&
    block.value >= pool[0] &&
    Number.isInteger(Math.log2(block.value));
  if (!isCount(score) || !isCount(nextId) || nextId >= MAX_ID || !isCount(rng) || rng >= 2 ** 32) return false;
  if (!Array.isArray(lanes) || lanes.length !== COLS) return false;
  if (!lanes.every((blocks) => Array.isArray(blocks) && blocks.length <= ROWS && blocks.every(isBlock))) return false;
  if (![current, next].every((block) => isBlock(block) && pool.includes(block.value))) return false;
  const ids = [...lanes.flat(), current, next].map((block) => block.id);
  if (new Set(ids).size !== ids.length || firstGroup(lanes)) return false;
  return over === isStuck(lanes, current.value);
}

/**
 * Checks that data is a game that can be played on.
 * @param {unknown} data Anything.
 * @returns {data is GameState} True when it is a consistent, settled game.
 */
export function isGameState(data) {
  const best = /** @type {any} */ (data)?.best;
  // The largest block can only leave the board inside a larger one, so it is always there.
  return isConsistent(data, spawnPool(best)) && best === maxValue(/** @type {GameState} */ (data).lanes);
}

/**
 * Reads a game from storage. A game saved without its largest block was played before small blocks
 * left the board: they leave now, and the merges that follow score as usual. If that frees a lane, a
 * finished game goes on.
 * @param {unknown} data Anything.
 * @returns {GameState | null} Game to play, or null when the data is not one.
 */
export function restoreGame(data) {
  if (isGameState(data)) return data;
  if (/** @type {any} */ (data)?.best !== undefined || !isConsistent(data, spawnPool(0))) return null;
  const saved = /** @type {GameState} */ (data);
  const { lanes, gained } = settle(saved.lanes, floorOf(0), null);
  const best = maxValue(lanes);
  const current = raise(saved.current, floorOf(best));
  const next = raise(saved.next, floorOf(best));
  return { ...saved, lanes, current, next, best, score: saved.score + gained, over: isStuck(lanes, current.value) };
}
