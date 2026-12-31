/**
 * Plays seeded games with the web rules and writes them down for the tests of the Android app, which
 * replay them and compare every state.
 *
 *   node scripts/golden-games.js           writes the files
 *   node scripts/golden-games.js --check   fails when they are out of date
 *
 * A file holds the cells and the actions of a mode in their order, and its games. A state is one line of
 * fields split by spaces. A tile or block is written as its cell, the power of two of its value, one
 * digit each, and its key in base 36. The last field of a state is the list of legal actions.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import * as shooter from '../src/game/engine.js';
import { modeById } from '../src/modes/index.js';

/** @typedef {import('../src/modes/contract.js').Action} Action */
/** @typedef {{ score: number, rng: number, over: boolean, [field: string]: any }} State */
/**
 * @typedef {object} Rules A mode as the player here sees it.
 * @property {string[]} cells Ids of the cells.
 * @property {string[]} actions Names of the actions; the player chooses by index.
 * @property {(seed: number) => State} newGame Starts a game.
 * @property {(state: State, action: number) => State | null} play Plays an action, null when not legal.
 * @property {(state: State) => number[]} legal Legal actions.
 * @property {(state: State) => string} write Writes a state as one line.
 * @property {(state: State) => { cell: number, value: number }[]} blocks What is on the board.
 * @property {(state: State) => State | null} [tick] Lets time pass.
 */
/**
 * @typedef {object} Plan A game to play.
 * @property {string} name What it is for.
 * @property {number} seed Seed.
 * @property {State} [start] State to start from instead of a new game.
 * @property {number} [luck] Share of random moves.
 * @property {number} [depth] Moves the player looks ahead.
 * @property {(state: State) => boolean} [until] From here on all moves are random.
 * @property {number} [ticks] Ticks after every move.
 * @property {number} [limit] Most actions.
 */

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_-';
const TICK = 't';
const FOLDER = new URL('../android/game/src/test/resources/golden/', import.meta.url);

/** @type {(cell: number, value: number, key: number) => string} */
const writeTile = (cell, value, key) => DIGITS[cell] + DIGITS[Math.log2(value)] + key.toString(36);

/** @type {(...flags: boolean[]) => string} */
const writeFlags = (...flags) => flags.map(Number).join('');

/**
 * Wraps a sliding mode of the web version.
 * @param {string} id Mode id.
 * @returns {Rules} The mode.
 */
function slideRules(id) {
  const mode = modeById(id);
  if (!mode) throw new Error(`No mode ${id}`);
  const cells = mode.view(mode.newGame(0)).cells.map((cell) => cell.id);
  const indexOf = new Map(cells.map((cell, index) => [cell, index]));
  const actions = (mode.directions ?? []).map((direction) => direction.id);
  /** @type {Rules['legal']} */
  const legal = (state) => mode.actions(state).map((action) => actions.indexOf(action.type === 'dir' ? action.dir : ''));
  return {
    cells,
    actions,
    legal,
    newGame: mode.newGame,
    play: (state, action) => mode.play(state, { type: 'dir', dir: actions[action] })?.state ?? null,
    tick: mode.clock ? (state) => mode.play(state, { type: 'tick' })?.state ?? null : undefined,
    blocks: ({ tiles }) =>
      tiles.map((/** @type {any} */ tile) => ({ cell: Number(indexOf.get(tile.cell)), value: tile.value })),
    write(state) {
      const { score, rng, nextId, won, over, moves, left = '-', tiles } = state;
      const list = tiles.map((/** @type {any} */ tile) => writeTile(Number(indexOf.get(tile.cell)), tile.value, tile.key));
      return [score, rng, nextId, writeFlags(won, over), moves, left, list.join(','), legal(state).join('')].join(' ');
    },
  };
}

/** @type {Rules['legal']} */
const openLanes = ({ over, lanes, current }) =>
  over ? [] : lanes.flatMap((/** @type {any} */ _, /** @type {number} */ lane) => (shooter.canShoot(lanes, lane, current.value) ? [lane] : []));

/** @type {Rules} */
const SHOOTER = {
  cells: Array.from({ length: shooter.COLS * shooter.ROWS }, (_, index) => `${index % shooter.COLS},${Math.floor(index / shooter.COLS)}`),
  actions: Array.from({ length: shooter.COLS }, (_, lane) => String(lane)),
  legal: openLanes,
  newGame: shooter.newGame,
  play: (state, lane) => shooter.shoot(/** @type {any} */ (state), lane)?.state ?? null,
  blocks: ({ lanes }) =>
    lanes.flatMap((/** @type {any[]} */ blocks, /** @type {number} */ lane) =>
      blocks.map(({ value }, row) => ({ cell: row * shooter.COLS + lane, value })),
    ),
  write(state) {
    const { score, rng, nextId, over, best, current, next, lanes } = state;
    const list = lanes.flatMap((/** @type {any[]} */ blocks, /** @type {number} */ lane) =>
      blocks.map(({ id, value }, row) => writeTile(row * shooter.COLS + lane, value, id)),
    );
    const waiting = [current, next].map(({ id, value }) => writeTile(0, value, id));
    return [score, rng, nextId, writeFlags(over), best, ...waiting, list.join(','), openLanes(state).join('')].join(' ');
  },
};

/**
 * Makes the random source of a player, apart from that of the game.
 * @param {number} seed Seed.
 * @returns {() => number} Numbers from 0 to below 1.
 */
function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/**
 * Says how good a board is: large blocks near the first cell, and few of them.
 * @param {Rules} rules Mode.
 * @param {State} state State.
 * @returns {number} Higher is better.
 */
function rate(rules, state) {
  if (state.over) return -1e9;
  const blocks = rules.blocks(state);
  const order = blocks.reduce((sum, { cell, value }) => sum + Math.log2(value) ** 3 * (rules.cells.length - cell), 0);
  return state.score * 2 - blocks.length * 40 + order / rules.cells.length;
}

/**
 * Looks ahead. The new tiles it sees are those that will really come, which makes a strong player.
 * @param {Rules} rules Mode.
 * @param {State} state State.
 * @param {number} depth Moves to look ahead.
 * @returns {{ value: number, action: number }} The best that can be reached and the move towards it.
 */
function search(rules, state, depth) {
  let best = { value: -Infinity, action: -1 };
  for (const action of depth > 0 && !state.over ? rules.actions.keys() : []) {
    const next = rules.play(state, action);
    if (!next) continue;
    const { value } = search(rules, next, depth - 1);
    if (value > best.value) best = { value, action };
  }
  return best.action < 0 ? { value: rate(rules, state), action: -1 } : best;
}

/**
 * Plays a game to its end.
 * @param {Rules} rules Mode.
 * @param {Plan} plan What to play.
 * @returns {{ name: string, seed: number, start: string | null, actions: string, states: string[] }} The game;
 * the first state is the one before any action.
 */
function record(rules, { name, seed, start, luck = 0, depth = 1, until = () => false, ticks = 0, limit = Infinity }) {
  const random = randomSource(seed);
  let state = start ?? rules.newGame(seed);
  let actions = '';
  let isRandom = false;
  const states = [rules.write(state)];
  /** @type {(name: string | number, next: State | null) => void} */
  const take = (action, next) => {
    if (!next) throw new Error(`${name}: illegal action`);
    state = next;
    actions += action;
    states.push(rules.write(state));
  };
  while (!state.over && actions.length < limit) {
    isRandom ||= until(state);
    const legal = rules.legal(state);
    const action = isRandom || random() < luck ? legal[Math.floor(random() * legal.length)] : search(rules, state, depth).action;
    take(action, rules.play(state, action));
    for (let count = 0; rules.tick && count < ticks && !state.over; count += 1) take(TICK, rules.tick(state));
  }
  return { name, seed, start: start ? states[0] : null, actions, states };
}

/**
 * Makes a state with chosen tiles.
 * @param {Rules} rules Sliding mode.
 * @param {number} seed Seed.
 * @param {number[]} values Values in the order of the cells, 0 for an empty one.
 * @param {Record<string, any>} [fields] Other fields to replace.
 * @returns {State} The state.
 */
function stateWith(rules, seed, values, fields = {}) {
  const tiles = values
    .map((value, index) => ({ key: index + 1, cell: rules.cells[index], value }))
    .filter(({ value }) => value > 0);
  return { ...rules.newGame(seed), nextId: values.length + 1, tiles, ...fields };
}

/**
 * Makes a state of the shooter with chosen blocks.
 * @param {number} seed Seed.
 * @param {number[][]} lanes Values from the top.
 * @param {[number, number]} waiting Current and next value.
 * @returns {State} The state.
 */
function shooterWith(seed, lanes, [current, next]) {
  let id = 0;
  const block = (/** @type {number} */ value) => ({ id: (id += 1), value });
  const placed = lanes.map((values) => values.map(block));
  return {
    ...shooter.newGame(seed),
    lanes: placed,
    current: block(current),
    next: block(next),
    best: shooter.maxValue(placed),
    nextId: id + 1,
  };
}

const CLASSIC = slideRules('classic-4x4');
const SMALL = slideRules('size-3x3');
const MEDIUM = slideRules('size-5x5');
const LARGE = slideRules('size-6x6');
const HUGE = slideRules('size-8x8');
const HEX = slideRules('hex-19');
const HEX_LARGE = slideRules('hex-37');
const CUBE = slideRules('cube-27');
const RUSH = slideRules('time-rush');

/** @type {(count: number, free: number) => number[]} Values that hardly merge, with the last `free` cells left empty. */
const crowded = (count, free) =>
  Array.from({ length: count - free }, (_, index) => 2 ** (3 + ((index * 5) % 11)));

/** @type {(state: State) => boolean} */
const isWon = (state) => state.won;

/** @type {Record<string, { rules: Rules, plans: Plan[] }>} */
const GAMES = {
  'classic-4x4': {
    rules: CLASSIC,
    plans: [
      { name: 'random', seed: 1, luck: 1 },
      { name: 'random, largest seed', seed: 2 ** 32 - 1, luck: 1 },
      { name: 'mixed', seed: 20, luck: 0.3 },
      { name: 'greedy', seed: 3, luck: 0.05 },
      { name: 'win and play on', seed: 4, depth: 3, until: isWon },
      {
        name: 'numbers at the limit',
        seed: 5,
        start: stateWith(CLASSIC, 5, [2 ** 52, 2 ** 52, 2 ** 51, 2 ** 51, 2, 4, 2], { score: Number.MAX_SAFE_INTEGER - 9 }),
        luck: 0.5,
      },
    ],
  },
  'size-3x3': {
    rules: SMALL,
    plans: [
      { name: 'random', seed: 1, luck: 1 },
      { name: 'mixed', seed: 2, luck: 0.3 },
      { name: 'win and play on', seed: 1, depth: 5, until: isWon },
    ],
  },
  'size-5x5': {
    rules: MEDIUM,
    plans: [
      { name: 'random', seed: 1, luck: 1, limit: 300 },
      { name: 'mixed', seed: 2, luck: 0.4, limit: 200 },
      {
        name: 'win and play on',
        seed: 3,
        start: stateWith(MEDIUM, 3, [2048, 1024, 512, 256, 128, 4, 8, 16, 32, 64]),
        depth: 2,
        until: isWon,
      },
    ],
  },
  'size-6x6': {
    rules: LARGE,
    plans: [
      { name: 'random', seed: 1, luck: 1, limit: 400 },
      { name: 'mixed', seed: 2, luck: 0.5, limit: 200 },
      {
        name: 'win and play on',
        seed: 3,
        start: stateWith(LARGE, 3, [4096, 2048, 1024, 512, 256, 128, 2, 4, 8, 16, 32, 64]),
        depth: 2,
        until: isWon,
      },
    ],
  },
  'size-8x8': {
    rules: HUGE,
    plans: [
      { name: 'random', seed: 1, luck: 1, limit: 250 },
      {
        name: 'win and play on',
        seed: 2,
        start: stateWith(HUGE, 2, [8192, 4096, 2048, 1024, 512, 256, 128, 64, 2, 2, 4, 8, 16, 32]),
        depth: 2,
        until: isWon,
        limit: 150,
      },
      { name: 'crowded to the end', seed: 3, start: stateWith(HUGE, 3, crowded(64, 14)), luck: 1 },
    ],
  },
  'hex-19': {
    rules: HEX,
    plans: [
      { name: 'random', seed: 1, luck: 1, limit: 300 },
      { name: 'mixed', seed: 2, luck: 0.4, limit: 300 },
      { name: 'win and play on', seed: 3, depth: 2, until: isWon },
    ],
  },
  'hex-37': {
    rules: HEX_LARGE,
    plans: [
      { name: 'random', seed: 1, luck: 1, limit: 250 },
      { name: 'mixed', seed: 2, luck: 0.4, limit: 150 },
      {
        name: 'win and play on',
        seed: 3,
        start: stateWith(HEX_LARGE, 3, [4096, 2048, 1024, 512, 256, 128, 64, 32, 16, 8, 4, 4]),
        depth: 2,
        until: isWon,
      },
    ],
  },
  'cube-27': {
    rules: CUBE,
    plans: [
      { name: 'random', seed: 1, luck: 1 },
      { name: 'mixed', seed: 2, luck: 0.4 },
      { name: 'win and play on', seed: 3, depth: 2, until: isWon },
    ],
  },
  'time-rush': {
    rules: RUSH,
    plans: [
      { name: 'time runs out', seed: 1, depth: 2, ticks: 7 },
      { name: 'stuck before the end', seed: 2, luck: 1, ticks: 2 },
      {
        name: 'no goal, last seconds',
        seed: 3,
        start: stateWith(RUSH, 3, [1024, 1024, 0, 2], { left: 25, moves: 300, score: 18000 }),
        ticks: 3,
      },
    ],
  },
  shooter: {
    rules: SHOOTER,
    plans: [
      { name: 'random', seed: 1, luck: 1 },
      { name: 'random, largest seed', seed: 2 ** 32 - 1, luck: 1 },
      { name: 'mixed', seed: 2, luck: 0.3 },
      { name: 'small blocks leave', seed: 3, depth: 2, until: ({ best }) => best >= 2 ** 14, limit: 1500 },
      {
        name: 'waiting block grows',
        seed: 6,
        start: shooterWith(6, [[1024, 512, 256, 128, 64, 32], [2], [4, 2], [8], []], [32, 2]),
        limit: 40,
      },
      {
        name: 'smallest block at its limit',
        seed: 4,
        start: shooterWith(4, [[2 ** 19, 1024], [2 ** 18], [2 ** 17], [2 ** 16], [2 ** 15]], [2 ** 14, 1024]),
        depth: 2,
        until: ({ best }) => best >= 2 ** 20,
      },
    ],
  },
};

/**
 * Plays all games of a mode.
 * @param {{ rules: Rules, plans: Plan[] }} mode Mode and what to play.
 * @returns {string} Content of its file.
 */
function write({ rules, plans }) {
  const { cells, actions } = rules;
  return `${JSON.stringify({ cells, actions, games: plans.map((plan) => record(rules, plan)) }, null, 1)}\n`;
}

const isCheck = process.argv.includes('--check');
mkdirSync(FOLDER, { recursive: true });
for (const [id, mode] of Object.entries(GAMES)) {
  const file = new URL(`${id}.json`, FOLDER);
  const text = write(mode);
  if (!isCheck) writeFileSync(file, text);
  else if (!existsSync(file) || readFileSync(file, 'utf8') !== text) {
    console.error(`${id}.json is out of date: run node scripts/golden-games.js`);
    process.exitCode = 1;
  }
}
