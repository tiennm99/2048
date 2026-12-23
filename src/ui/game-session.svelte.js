import { COLS, newGame, shoot } from '../game/engine.js';
import { loadBest, loadGame, loadSettings, saveBest, saveGame, saveSettings } from './storage.js';
import { sounds, unlock } from './sound.js';
import { tileText } from './tile-colors.js';

/** @typedef {import('../game/engine.js').Block} Block */
/** @typedef {import('../game/engine.js').GameState} GameState */
/** @typedef {import('../game/engine.js').Step} Step */
/** @typedef {import('../game/engine.js').MergeStep} MergeStep */
/** @typedef {import('../game/engine.js').RetireStep} RetireStep */
/**
 * @typedef {object} Tile
 * @property {number} id Block id; the same element follows the block for its whole life.
 * @property {number} value Value shown.
 * @property {number} lane Lane, ignored while the tile waits in the launcher.
 * @property {number} row Row, or LAUNCH_ROW in the launcher.
 * @property {boolean} absorbed Whether it is sliding into another block.
 * @property {boolean} retired Whether it is leaving the board because it has become too small.
 * @property {'none' | 'load' | 'pop'} effect Animation played when its face is drawn.
 */

/** Row number of the launcher, below the overflow row. */
export const LAUNCH_ROW = 8;
/** Value that is celebrated once per game. */
const GOAL = 2048;

const FLIGHT_MS = 120;
const ABSORB_MS = 70;
const SLIDE_MS = 70;
const RETIRE_MS = 220;
const SHAKE_MS = 300;
const COMBO_MS = 1100;
const CELEBRATION_MS = 3200;
/** Time the final board stays in view before the result covers it. */
const RESULT_DELAY_MS = 700;

const wait = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

/**
 * One player's session: the settled game, plus what the screen shows while a shot plays out.
 * The settled game is always ahead of or equal to the screen, never behind it.
 */
export class GameSession {
  /** @type {GameState} */
  game = $state.raw(newGame(0));
  /** @type {Tile[]} Order never changes, so no element is moved in the page during a transition. */
  tiles = $state([]);
  aim = $state(Math.floor(COLS / 2));
  /** @type {'idle' | 'flight' | 'absorb' | 'retire' | 'slide'} */
  phase = $state('idle');
  score = $state(0);
  best = $state(0);
  combo = $state(0);
  /** @type {number | null} */
  shakenLane = $state(null);
  /** @type {{ key: number, lane: number, row: number, value: number }[]} */
  gains = $state([]);
  celebrating = $state(false);
  /** Whether the finished game's result is to be shown. */
  finished = $state(false);
  message = $state('');
  settings = $state(loadSettings());

  /** @type {number | null} */
  #queued = null;
  /** Changes with every new game and when the screen closes, which stops the animation under way. */
  #round = 0;
  #gainKey = 0;
  /** @type {Record<string, ReturnType<typeof setTimeout>>} */
  #timers = {};

  constructor() {
    const saved = loadGame();
    this.best = Math.max(loadBest(), saved?.score ?? 0);
    saveBest(this.best);
    this.#begin(saved ?? newGame(randomSeed()));
  }

  /** @returns {boolean} Whether a shot is still playing out. */
  get busy() {
    return this.phase !== 'idle';
  }

  /** @returns {boolean} Whether leaving this game would lose anything. */
  get inProgress() {
    return !this.game.over && this.game.lanes.some((lane) => lane.length > 0);
  }

  /** Drops the current game and starts another. */
  restart() {
    this.#begin(newGame(randomSeed()));
    this.message = `Ván mới. Khối hiện tại ${this.game.current.value}, tiếp theo ${this.game.next.value}.`;
  }

  /** Stops everything that is still to come, a waiting shot included; the game is saved already. */
  stop() {
    this.#round += 1;
    this.#queued = null;
    Object.values(this.#timers).forEach(clearTimeout);
    this.#timers = {};
  }

  /** @param {GameState} game Settled game to show. */
  #begin(game) {
    this.stop();
    // The record rises merge by merge on screen, so an animation cut short has not shown all of it.
    this.best = Math.max(this.best, this.game.score);
    this.game = game;
    saveGame(game);
    this.tiles = [
      ...game.lanes.flatMap((blocks, lane) => blocks.map((block, row) => makeTile(block, lane, row, 'none'))),
      makeTile(game.current, 0, LAUNCH_ROW, 'load'),
    ];
    this.phase = 'idle';
    this.score = game.score;
    this.combo = 0;
    this.shakenLane = null;
    this.gains = [];
    this.celebrating = false;
    this.finished = game.over;
  }

  /**
   * Moves the launcher under a lane.
   * @param {number} lane Lane index; out-of-range values stop at the edge.
   */
  aimAt(lane) {
    this.aim = Math.min(Math.max(lane, 0), COLS - 1);
  }

  /**
   * Aims at a lane and shoots up it. While a shot is resolving, the lane is remembered and shot
   * right after it.
   * @param {number} lane Lane index.
   */
  fire(lane) {
    this.aimAt(lane);
    if (this.settings.sound) unlock();
    if (this.busy) {
      this.#queued = lane;
      return;
    }
    if (this.game.over) {
      if (!this.#timers.result) this.finished = true;
      return;
    }
    this.#shoot(lane);
  }

  /**
   * Shoots without moving the launcher, which only the player does.
   * @param {number} lane Lane index.
   * @param {string} [news] What the shot before it did, when that has just been announced.
   */
  #shoot(lane, news) {
    const before = this.game;
    const result = shoot(before, lane);
    if (!result) {
      this.#refuse(lane, news);
      return;
    }
    this.game = result.state;
    saveGame(result.state);
    saveBest(result.state.score);
    this.#play(before, lane, result.steps);
  }

  /**
   * @param {number} lane Full lane that was shot at.
   * @param {string} [news] Announcement that this one would replace before it is read, so it is repeated.
   */
  #refuse(lane, news) {
    this.shakenLane = lane;
    this.#later('shake', SHAKE_MS, () => (this.shakenLane = null));
    this.#sound('refuse');
    const refusal = `Làn ${lane + 1} đã đầy, không nhận khối ${this.game.current.value}.`;
    this.#announce(news ? `${news} ${refusal}` : refusal);
  }

  /**
   * Plays the steps of a shot, then lets the next one through.
   * @param {GameState} before Game before the shot.
   * @param {number} lane Lane that was shot.
   * @param {Step[]} steps Steps from the engine.
   */
  async #play(before, lane, steps) {
    const round = this.#round;
    const stopped = () => round !== this.#round;
    this.combo = 0;
    // The next block moves up as the player saw it; if it has become too small, that shows in its turn.
    this.tiles.push(makeTile(before.next, 0, LAUNCH_ROW, 'load'));
    let merges = 0;
    for (const step of steps) {
      if (step.type === 'land') {
        this.phase = 'flight';
        this.#place(step.lanes);
        this.#sound('shoot');
        await wait(FLIGHT_MS);
        if (stopped()) return;
        continue;
      }
      if (step.type === 'retire') {
        this.phase = 'retire';
        this.#markRetired(step);
        await wait(RETIRE_MS);
        if (stopped()) return;
        this.phase = 'slide';
        this.tiles = this.tiles.filter(({ retired }) => !retired);
        this.#place(step.lanes);
        await wait(SLIDE_MS);
        if (stopped()) return;
        continue;
      }
      this.phase = 'absorb';
      for (const { id } of step.absorbed) Object.assign(this.#tile(id), step.cell, { absorbed: true });
      await wait(ABSORB_MS);
      if (stopped()) return;
      merges += 1;
      this.phase = 'slide';
      this.#settleMerge(step, merges);
      await wait(SLIDE_MS);
      if (stopped()) return;
    }
    this.phase = 'idle';
    this.#finishShot(before, lane, steps, merges);
  }

  /** @param {RetireStep} step Blocks that leave the board; the one in the launcher grows instead. */
  #markRetired({ floor, removed }) {
    for (const { id } of removed) this.#tile(id).retired = true;
    const loaded = this.#tile(this.game.current.id);
    if (loaded.value < floor) Object.assign(loaded, { value: floor, effect: 'pop' });
  }

  /**
   * @param {MergeStep} step Merge to show.
   * @param {number} merges Merges so far in this shot.
   */
  #settleMerge(step, merges) {
    this.tiles = this.tiles.filter(({ id }) => !step.absorbed.some((gone) => gone.id === id));
    Object.assign(this.#tile(step.id), { value: step.value, effect: 'pop' });
    this.#place(step.lanes);
    this.score += step.value;
    this.best = Math.max(this.best, this.score);
    this.gains.push({ key: (this.#gainKey += 1), ...step.cell, value: step.value });
    this.#sound('merge', step.value);
    if (merges >= 2) {
      this.combo = merges;
      this.#later('combo', COMBO_MS, () => (this.combo = 0));
    }
  }

  /**
   * @param {GameState} before Game before the shot.
   * @param {number} lane Lane that was shot.
   * @param {Step[]} steps Steps that were played.
   * @param {number} merges Number of merges.
   */
  #finishShot(before, lane, steps, merges) {
    const { game } = this;
    const parts = [`Bắn ${before.current.value} vào làn ${lane + 1}.`];
    if (merges > 0) {
      const made = steps.flatMap((step) => (step.type === 'merge' ? [step.value] : []));
      parts.push(`Gộp ${merges} lần thành ${made.join(', ')}. Thêm ${game.score - before.score} điểm.`);
    }
    // The largest block only ever grows, so a game crosses this line once, reloads included.
    if (before.best < GOAL && game.best >= GOAL) {
      parts.push(`Bạn đã tạo được khối ${tileText(GOAL)}!`);
      this.celebrating = true;
      this.#later('celebration', CELEBRATION_MS, () => (this.celebrating = false));
      this.#sound('celebrate');
    }
    const floor = steps.findLast((step) => step.type === 'retire')?.floor;
    if (floor) parts.push(`Mọi khối nhỏ hơn ${floor} rời cuộc chơi.`);
    const queued = this.#queued;
    this.#queued = null;
    if (game.over) {
      this.#announce([...parts, `Hết lượt. Tổng ${game.score} điểm.`].join(' '));
      this.#later('result', RESULT_DELAY_MS, () => (this.finished = true));
      this.#sound('over');
      return;
    }
    const news = [...parts, `Khối hiện tại ${game.current.value}, tiếp theo ${game.next.value}.`].join(' ');
    this.#announce(news);
    if (queued !== null) this.#shoot(queued, news);
  }

  /** Forgets the lane chosen during the animation. */
  dropQueued() {
    this.#queued = null;
  }

  /** @param {number} key Floating gain that has faded out. */
  removeGain(key) {
    this.gains = this.gains.filter((gain) => gain.key !== key);
  }

  toggleSound() {
    this.settings.sound = !this.settings.sound;
    saveSettings(this.settings);
    if (this.settings.sound) unlock();
  }

  markHelpSeen() {
    this.settings.seenHelp = true;
    saveSettings(this.settings);
  }

  /** @param {Block[][]} lanes Board whose blocks take their places. */
  #place(lanes) {
    lanes.forEach((blocks, lane) =>
      blocks.forEach((block, row) => {
        Object.assign(this.#tile(block.id), { lane, row });
      }),
    );
  }

  /**
   * @param {number} id Block id.
   * @returns {Tile} Its tile, which exists for every block on the board.
   */
  #tile(id) {
    return /** @type {Tile} */ (this.tiles.find((tile) => tile.id === id));
  }

  /** @param {string} text Summary for screen readers. */
  #announce(text) {
    // A live region stays silent when its text does not change.
    this.message = text === this.message ? `${text}\u00a0` : text;
  }

  /**
   * @param {string} name Timer to replace.
   * @param {number} ms Delay.
   * @param {() => void} action What to do then.
   */
  #later(name, ms, action) {
    clearTimeout(this.#timers[name]);
    this.#timers[name] = setTimeout(() => {
      delete this.#timers[name];
      action();
    }, ms);
  }

  /**
   * @param {keyof typeof sounds} name Sound to play when sound is on.
   * @param {number} [value] Merged value.
   */
  #sound(name, value = 0) {
    if (this.settings.sound) sounds[name](value);
  }
}

/**
 * @param {Block} block Block to show.
 * @param {number} lane Lane.
 * @param {number} row Row.
 * @param {Tile['effect']} effect Entry animation.
 * @returns {Tile} Its tile.
 */
function makeTile({ id, value }, lane, row, effect) {
  return { id, value, lane, row, absorbed: false, retired: false, effect };
}
