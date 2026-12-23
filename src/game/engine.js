/**
 * Rules of the game, free of any UI. States are never mutated: every shot returns a new one.
 * Lanes are listed from the top row down, so index 0 is the block touching the ceiling.
 */

/** Number of lanes. */
export const COLS = 5;
/** Number of blocks a lane holds. */
export const ROWS = 7;
/** Values a new block can have, each equally likely. */
export const SPAWN_VALUES = Object.freeze([2, 4, 8, 16, 32]);

/** Block ids stay below this, far from where adding 1 to a number stops working. */
const MAX_ID = 2 ** 32;

/** @typedef {{ id: number, value: number }} Block */
/** @typedef {{ lane: number, row: number }} Cell */
/**
 * @typedef {object} GameState
 * @property {Block[][]} lanes Blocks of each lane, top row first.
 * @property {Block} current Block to shoot now.
 * @property {Block} next Block that follows.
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
/** @typedef {LandStep | MergeStep} Step */

/**
 * Draws the value of a new block (mulberry32, one draw per block).
 * @param {number} rng Generator state.
 * @returns {{ rng: number, value: number }} New generator state and the block's value.
 */
function spawnValue(rng) {
  const state = (rng + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), state | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const fraction = ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  return { rng: state, value: SPAWN_VALUES[Math.floor(fraction * SPAWN_VALUES.length)] };
}

/**
 * Starts a game with an empty board.
 * @param {number} seed Any integer; the same seed gives the same sequence of blocks.
 * @returns {GameState} New game.
 */
export function newGame(seed) {
  const first = spawnValue(seed >>> 0);
  const second = spawnValue(first.rng);
  return {
    lanes: Array.from({ length: COLS }, () => []),
    current: { id: 1, value: first.value },
    next: { id: 2, value: second.value },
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
 * Shoots the current block up a lane and resolves every merge it causes.
 * @param {GameState} state Game before the shot.
 * @param {number} lane Lane index.
 * @returns {{ state: GameState, steps: Step[] } | null} Settled game and the steps to animate, or
 * null when the shot is not legal and nothing changes.
 */
export function shoot(state, lane) {
  if (state.over || !canShoot(state.lanes, lane, state.current.value)) return null;
  const shot = state.current;
  let lanes = state.lanes.map((blocks, index) => (index === lane ? [...blocks, shot] : blocks));
  /** @type {Step[]} */
  const steps = [{ type: 'land', id: shot.id, cell: { lane, row: state.lanes[lane].length }, lanes }];
  let { score } = state;
  let active = shot.id;
  for (;;) {
    // The block just shot or merged goes first; then whatever sliding brought together.
    let group = groupAt(lanes, locate(lanes, active));
    if (group.length < 2 && steps.length > 1) group = firstGroup(lanes) ?? group;
    if (group.length < 2) break;
    const step = merge(lanes, group);
    steps.push(step);
    ({ lanes, id: active } = step);
    score += step.value;
  }
  const drawn = spawnValue(state.rng);
  const current = state.next;
  return {
    steps,
    state: {
      lanes,
      current,
      next: { id: state.nextId, value: drawn.value },
      score,
      rng: drawn.rng,
      nextId: state.nextId + 1,
      over: !lanes.some((_, index) => canShoot(lanes, index, current.value)),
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
 * Checks data read from storage before it is played.
 * @param {unknown} data Anything.
 * @returns {data is GameState} True when it is a consistent, settled game.
 */
export function isGameState(data) {
  if (typeof data !== 'object' || data === null) return false;
  const { lanes, current, next, score, rng, nextId, over } = /** @type {Record<string, any>} */ (data);
  const isCount = (/** @type {unknown} */ n) => Number.isSafeInteger(n) && Number(n) >= 0;
  const isBlock = (/** @type {any} */ block) =>
    isCount(block?.id) &&
    block.id < nextId &&
    isCount(block.value) &&
    block.value >= 2 &&
    Number.isInteger(Math.log2(block.value));
  if (!isCount(score) || !isCount(nextId) || nextId >= MAX_ID || !isCount(rng) || rng >= 2 ** 32) return false;
  if (!Array.isArray(lanes) || lanes.length !== COLS) return false;
  if (!lanes.every((blocks) => Array.isArray(blocks) && blocks.length <= ROWS && blocks.every(isBlock))) return false;
  if (![current, next].every((block) => isBlock(block) && SPAWN_VALUES.includes(block.value))) return false;
  const ids = [...lanes.flat(), current, next].map((block) => block.id);
  if (new Set(ids).size !== ids.length || firstGroup(lanes)) return false;
  return over === !lanes.some((_, index) => canShoot(lanes, index, current.value));
}
