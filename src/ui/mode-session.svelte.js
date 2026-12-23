import { areClose, columnsOf, indexBy } from './board-geometry.js';
import { describeTurn, scoreFormat } from './board-text.js';
import {
  isBetter,
  loadModeBest,
  loadModeEnding,
  loadModeGame,
  saveModeBest,
  saveModeEnding,
  saveModeGame,
} from './mode-storage.js';
import { sounds, unlock } from './sound.js';
import { loadSettings, saveSettings } from './storage.js';

/** @typedef {import('../modes/contract.js').Action} Action */
/** @typedef {import('../modes/contract.js').CellId} CellId */
/** @typedef {import('../modes/contract.js').Frame} Frame */
/** @typedef {import('../modes/contract.js').Mode} Mode */
/** @typedef {import('../modes/contract.js').ModeState} ModeState */
/** @typedef {import('../modes/contract.js').View} View */
/** @typedef {import('../modes/contract.js').ViewCell} ViewCell */
/** @typedef {import('../modes/contract.js').ViewTile} ViewTile */
/** @typedef {import('../modes/contract.js').ViewTool} ViewTool */
/**
 * @typedef {ViewTile & { place: ViewCell, gone: boolean, effect: 'none' | 'appear' | 'pop', beat: number }} ShownTile
 * A tile on screen. `beat` counts its effects, so that each one plays.
 */
/**
 * @typedef {object} Turn One action waiting to be shown.
 * @property {Action} action The action.
 * @property {Frame[]} frames Its animation.
 * @property {ModeState} before Game before it.
 * @property {ModeState} after Game after it.
 * @property {View} view What to draw in the end.
 */

const MOVE_MS = 110;
/** Pause that lets a merge be seen before the next step of a chain. */
const SETTLE_MS = 90;
/** Speed of a turn when others wait behind it. */
const HURRY = 0.4;
/** With more turns than this waiting, a turn is not animated: only its result is shown. */
const MAX_WAITING = 2;
const REFUSE_MS = 280;
const CELEBRATION_MS = 3200;
/** Time the final board stays in view before the result covers it. */
const RESULT_DELAY_MS = 700;

const wait = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const looksOf = (/** @type {ViewTile} */ tile) => JSON.stringify([tile.text, tile.look, tile.tone, tile.hidden]);

/**
 * One player's session of any mode. An action changes the game at once, also while an earlier one is
 * still being shown, so no input is lost; the screen catches up turn by turn.
 */
export class ModeSession {
  /** @type {ModeState} Settled game, never behind the screen. */
  game = $state.raw(/** @type {any} */ (null));
  /** @type {View} What the screen shows, up to its tiles. */
  view = $state.raw(/** @type {any} */ (null));
  /** @type {ShownTile[]} In the order of their keys, so no element is moved in the page during a transition. */
  tiles = $state.raw([]);
  busy = $state(false);
  moving = $state(false);
  moveMs = $state(MOVE_MS);
  score = $state(0);
  /** @type {number | null} */
  best = $state(null);
  /** @type {{ key: number, place: ViewCell, text: string }[]} */
  gains = $state.raw([]);
  refused = $state(false);
  celebrating = $state(false);
  /** Whether the finished game's result is to be shown. */
  finished = $state(false);
  /** @type {import('./mode-storage.js').Ending | null} How the game ended, once it is over. */
  ending = $state.raw(null);
  message = $state('');
  sound = $state(loadSettings().sound);
  /** Whether an action was made since the page or the game was opened; only then does a clock run. */
  started = $state(false);
  /** Whether leaving this game would lose anything. */
  touched = $state(false);

  /** Column under the pointer or the keyboard. */
  aim = $state(0);
  /** @type {CellId[]} Cells chosen so far for the next action. */
  chosen = $state.raw([]);
  /** @type {ViewTool | null} Tool that waits for its cells. */
  tool = $state.raw(null);

  columns = $derived(columnsOf(this.view.cells));
  /** Whether cells are to be chosen on the board now. */
  choosing = $derived(this.tool !== null || !['dirs', 'columns'].includes(this.mode.input));
  /** @type {CellId[]} Cells that can be chosen next, while the board stands still. */
  options = $derived.by(() => (this.choosing && !this.busy && !this.game.over ? this.#nextCells() : []));
  /** What a path would do if it ended here. */
  promise = $derived.by(() => {
    if (this.tool || this.mode.input !== 'path' || this.chosen.length < 2) return null;
    const next = this.#try({ type: 'cells', cells: this.chosen });
    return { legal: next !== null, gained: next ? next.state.score - this.game.score : 0 };
  });

  /** @type {Turn[]} */
  #waiting = [];
  /** Changes with every new game, which stops the previous game's animation. */
  #round = 0;
  #gainKey = 0;
  /** @type {Record<string, ReturnType<typeof setTimeout>>} */
  #timers = {};
  /** Score of a new game. */
  #startScore;
  /** Whether this game has set a record. */
  #hasRecord = false;

  /** @param {Mode} mode Mode to play. */
  constructor(mode) {
    this.mode = mode;
    this.#startScore = mode.newGame(0).score;
    const saved = loadModeGame(mode);
    if (saved && this.#countsOnTheWay(saved.score)) saveModeBest(mode, saved.score);
    this.#begin(saved ?? mode.newGame(randomSeed()));
    const holdsRecord = saved !== null && saved.score === this.best && (!mode.lowIsBest || saved.won);
    this.#hasRecord = holdsRecord;
    if (saved?.over) this.ending = loadModeEnding(mode) ?? { won: saved.won, record: holdsRecord };
    this.touched = saved !== null;
    this.aim = Math.floor((this.columns.length - 1) / 2);
  }

  /** @returns {boolean} Whether a new game would drop one that is not over. */
  get inProgress() {
    return this.touched && !this.game.over;
  }

  /** Drops the current game and starts another. */
  restart() {
    this.#begin(this.mode.newGame(randomSeed()));
    saveModeGame(this.mode, null);
    saveModeEnding(this.mode, null);
    this.touched = false;
    this.message = 'Ván mới.';
  }

  /** Stops everything that is still to come; the game is saved already. */
  stop() {
    this.#round += 1;
    Object.values(this.#timers).forEach(clearTimeout);
  }

  /** @param {ModeState} game Settled game to show. */
  #begin(game) {
    this.stop();
    this.#timers = {};
    this.#waiting = [];
    this.game = game;
    this.view = this.mode.view(game);
    const places = indexBy(this.view.cells, 'id');
    this.tiles = byKey(
      this.view.tiles.map((tile) => ({ ...tile, place: placeOf(places, tile.cell), gone: false, effect: 'none', beat: 0 })),
    );
    this.busy = false;
    this.moving = false;
    this.score = game.score;
    // The record on screen rises turn by turn, so an animation cut short has not shown all of it.
    this.best = loadModeBest(this.mode);
    this.gains = [];
    this.refused = false;
    this.celebrating = false;
    this.finished = game.over;
    this.ending = null;
    this.#hasRecord = false;
    this.started = false;
    this.cancel();
  }

  /**
   * @param {Action} action Action.
   * @returns {ReturnType<Mode['play']>} What it would do.
   */
  #try(action) {
    return this.mode.play(this.game, action);
  }

  /**
   * Plays an action.
   * @param {Action} action Action.
   * @returns {boolean} Whether it was legal.
   */
  act(action) {
    const isTick = action.type === 'tick';
    if (this.sound && !isTick) unlock();
    if (this.game.over) {
      if (!isTick) this.showResult();
      return false;
    }
    const before = this.game;
    const result = this.#try(action);
    if (!result) {
      if (!isTick) this.#refuse(action);
      return false;
    }
    this.game = result.state;
    this.touched = true;
    if (!isTick) {
      this.started = true;
      this.cancel();
    }
    saveModeGame(this.mode, this.game);
    if (this.#counts(before, this.game) && saveModeBest(this.mode, this.game.score)) this.#hasRecord = true;
    if (this.game.over) {
      this.ending = { won: this.game.won && !before.won, record: this.#hasRecord };
      saveModeEnding(this.mode, this.ending);
    }
    this.#waiting.push({
      action,
      frames: result.frames,
      before,
      after: this.game,
      view: this.mode.view(this.game),
    });
    if (!this.busy) this.#show();
    return true;
  }

  /** Brings the result of a finished game back, unless it is about to appear on its own. */
  showResult() {
    if (this.game.over && !this.busy && !this.#timers.result) this.finished = true;
  }

  /** Lets time pass in a mode with a clock. */
  tick() {
    this.act({ type: 'tick' });
  }

  /**
   * @param {ModeState} before Game before an action.
   * @param {ModeState} after Game after it.
   * @returns {boolean} Whether the score counts for the record.
   */
  #counts(before, after) {
    return this.#countsOnTheWay(after.score) || (after.won && !before.won);
  }

  /**
   * Tells whether a score counts before the goal is reached: once it is above that of a new game. A game
   * where fewer points are better must reach its goal first.
   * @param {number} score Score.
   * @returns {boolean} Whether it does.
   */
  #countsOnTheWay(score) {
    return !this.mode.lowIsBest && score > this.#startScore;
  }

  /** @returns {number} Turns that wait to be shown; the ticks of a clock mostly change only numbers. */
  get #behind() {
    return this.#waiting.filter(({ frames }) => frames.length > 0).length;
  }

  /** Shows the waiting turns one after the other. */
  async #show() {
    const round = this.#round;
    this.busy = true;
    for (let turn = this.#waiting.shift(); turn; turn = this.#waiting.shift()) {
      const before = this.view;
      const last = turn.frames.length - 1;
      const first = this.#behind > MAX_WAITING ? Math.max(last, 0) : 0;
      for (const [index, frame] of turn.frames.entries()) {
        if (index < first) continue;
        await this.#play(frame, turn, index === last);
        if (round !== this.#round) return;
      }
      this.view = turn.view;
      this.score = turn.after.score;
      if (this.#counts(turn.before, turn.after) && isBetter(this.mode, this.score, this.best)) this.best = this.score;
      this.#finishTurn(turn, before);
    }
    this.busy = false;
  }

  /**
   * Shows one frame: tiles move first, then the merged ones vanish and the others change.
   * @param {Frame} frame Frame.
   * @param {Turn} turn Turn it belongs to.
   * @param {boolean} isLast Whether it is the last frame of the turn.
   */
  async #play(frame, turn, isLast) {
    const round = this.#round;
    const speed = this.#behind > 0 ? HURRY : 1;
    // A growing board is redrawn with its last frame; until then new cells are looked up in the new board.
    const newer = indexBy(turn.view.cells, 'id');
    const now = indexBy([...turn.view.cells, ...this.view.cells], 'id');
    const next = indexBy(frame.tiles, 'key');
    const gone = indexBy(frame.gone ?? [], 'key');

    if (!isStill() && this.#behind <= MAX_WAITING) {
      let moves = false;
      const moved = this.tiles.map((tile) => {
        const cell = (gone.get(tile.key) ?? next.get(tile.key))?.cell ?? tile.cell;
        moves ||= cell !== tile.cell;
        return { ...tile, cell, place: placeOf(now, cell), gone: gone.has(tile.key) };
      });
      if (moves) {
        this.moveMs = MOVE_MS * speed;
        this.moving = true;
        this.tiles = moved;
        await wait(this.moveMs);
        if (round !== this.#round) return;
        this.moving = false;
      }
    }

    const places = isLast ? newer : now;
    if (isLast) this.view = turn.view;
    const shown = indexBy(this.tiles, 'key');
    let loudest = -1;
    this.tiles = byKey(
      frame.tiles.map((tile) => {
        const old = shown.get(tile.key);
        const pops = old && looksOf(old) !== looksOf(tile);
        if (pops) loudest = Math.max(loudest, tile.look);
        return {
          ...tile,
          place: placeOf(places, tile.cell),
          gone: false,
          effect: old ? (pops ? 'pop' : old.effect) : 'appear',
          beat: (old?.beat ?? 0) + (pops ? 1 : 0),
        };
      }),
    );
    for (const { cell, text } of frame.gains ?? []) {
      this.gains = [...this.gains, { key: (this.#gainKey += 1), place: placeOf(places, cell), text }];
    }
    if (loudest >= 0) this.#sound('merge', 2 ** (loudest + 1));
    if (!isLast) await wait(SETTLE_MS * speed);
  }

  /**
   * @param {Turn} turn Turn that is now on screen.
   * @param {View} view Board before it.
   */
  #finishTurn({ action, before, after, view: next }, view) {
    const isTick = action.type === 'tick';
    const parts = isTick
      ? []
      : [describeTurn({ mode: this.mode, action, before: view, after: next, gained: after.score - before.score, score: after.score })];
    if (after.won && !before.won) {
      parts.push(`Đạt mục tiêu ${this.mode.goal}!`);
      this.#sound('celebrate');
      if (!after.over) {
        this.celebrating = true;
        this.#later('celebration', CELEBRATION_MS, () => (this.celebrating = false));
      }
    }
    if (after.over) {
      parts.push(`Hết ván. Kết quả: ${scoreFormat(this.mode)(after.score)}.`);
      if (before.won || !after.won) this.#sound('over');
      this.#later('result', RESULT_DELAY_MS, () => (this.finished = true));
      this.cancel();
    }
    if (parts.length > 0) this.#announce(parts.join(' '));
  }

  /** @param {Action} action Action that is not legal. */
  #refuse(action) {
    this.refused = true;
    this.#later('refuse', REFUSE_MS, () => (this.refused = false));
    // A swipe that moves nothing is common and needs no noise.
    if (action.type !== 'dir') this.#sound('refuse');
    const texts = {
      dir: 'Không trượt được theo hướng này.',
      column: 'Cột này không nhận được.',
      cells: 'Không chọn như vậy được.',
      tool: 'Không dùng ở đó được.',
      tick: '',
    };
    this.#announce(texts[action.type]);
  }

  /** @param {number} column Column to aim at; out-of-range values stop at the edge. */
  aimAt(column) {
    this.aim = Math.min(Math.max(column, 0), this.columns.length - 1);
  }

  /**
   * Plays a column.
   * @param {number} column Column from the left.
   */
  drop(column) {
    this.aimAt(column);
    this.act({ type: 'column', column: this.aim });
  }

  /**
   * Presses the button of a tool: uses it, or lets the player choose its cells first. Pressing it again
   * puts it away.
   * @param {ViewTool} tool Tool.
   */
  use(tool) {
    if (this.tool?.id === tool.id) {
      this.cancel();
      this.#announce(`Đã cất ${tool.label}.`);
      return;
    }
    this.cancel();
    if (!tool.picks) this.act({ type: 'tool', tool: tool.id });
    else {
      this.tool = tool;
      this.#announce(`${tool.label}: ${pickText(tool.picks, 0)}`);
    }
  }

  /** Forgets the cells and the tool chosen so far. */
  cancel() {
    this.chosen = [];
    this.tool = null;
  }

  /**
   * Chooses a cell by a tap or a key. One, two or more cells make an action, depending on the mode or
   * the tool; a path ends when its last cell is chosen again.
   * @param {CellId} cell Cell.
   */
  choose(cell) {
    const { input } = this.mode;
    if (this.game.over) this.showResult();
    else if (this.tool) this.#pick(cell, this.tool);
    else if (input === 'path') this.#chooseInPath(cell);
    else if (input !== 'pair') this.act({ type: 'cells', cells: [cell] });
    else if (this.chosen.length === 0) this.#select([cell]);
    else if (this.chosen[0] === cell) this.cancel();
    else if (!this.#isMeantAsPair(this.chosen[0], cell)) this.#select([cell]);
    else if (!this.act({ type: 'cells', cells: [this.chosen[0], cell] })) this.chosen = [cell];
  }

  /**
   * Tells whether two cells tapped in turn are meant as a pair. A second cell out of reach is a new choice,
   * not a mistake.
   * @param {CellId} first First cell.
   * @param {CellId} second Second cell.
   * @returns {boolean} Whether they are next to each other or a legal pair.
   */
  #isMeantAsPair(first, second) {
    const places = indexBy(this.view.cells, 'id');
    return areClose(places.get(first), places.get(second)) || this.#try({ type: 'cells', cells: [first, second] }) !== null;
  }

  /**
   * @param {CellId} cell Cell chosen for a tool.
   * @param {ViewTool} tool The tool.
   */
  #pick(cell, tool) {
    const cells = this.chosen.includes(cell) ? this.chosen.filter((other) => other !== cell) : [...this.chosen, cell];
    if (cells.length < (tool.picks ?? 0)) {
      this.chosen = cells;
      this.#announce(`${tool.label}: ${pickText(tool.picks ?? 0, cells.length)}`);
    } else if (!this.act({ type: 'tool', tool: tool.id, cells })) this.chosen = [];
  }

  /** @param {CellId} cell Cell tapped in a path mode. */
  #chooseInPath(cell) {
    const at = this.chosen.indexOf(cell);
    if (at >= 0 && at === this.chosen.length - 1) this.finishPath();
    else if (at >= 0) this.#select(this.chosen.slice(0, at + 1));
    else if (this.chosen.length === 0) this.#select([cell]);
    else if (this.#canExtend(cell)) this.#select([...this.chosen, cell]);
    else this.#refuse({ type: 'cells', cells: [] });
  }

  /** @param {CellId[]} cells Cells chosen so far. */
  #select(cells) {
    this.chosen = cells;
    this.#announce(`Đã chọn ${cells.length} ô.`);
  }

  /**
   * Starts a path or a pair by dragging.
   * @param {CellId} cell First cell; the last one of a path goes on with it.
   */
  startDrag(cell) {
    if (this.chosen.at(-1) !== cell) this.chosen = [cell];
  }

  /**
   * Goes on with a drag into another cell; going back a cell takes the last one off again.
   * @param {CellId} cell Cell entered.
   */
  dragInto(cell) {
    if (this.chosen.length === 0 || this.game.over) return;
    if (this.mode.input === 'pair') {
      if (cell === this.chosen[0]) return;
      this.act({ type: 'cells', cells: [this.chosen[0], cell] });
      this.cancel();
    } else if (cell === this.chosen.at(-2)) this.chosen = this.chosen.slice(0, -1);
    else if (!this.chosen.includes(cell) && this.#canExtend(cell)) this.chosen = [...this.chosen, cell];
  }

  /** Plays the path; one cell alone is only given up. */
  finishPath() {
    if (this.chosen.length > 1) this.act({ type: 'cells', cells: this.chosen });
    this.cancel();
  }

  /** @returns {CellId[]} Cells that lead to a legal action, after those chosen so far. */
  #nextCells() {
    const { tool, chosen } = this;
    if (!tool && this.mode.input === 'path' && chosen.length > 0) {
      const shortest = this.#shortestPath();
      return this.view.cells.flatMap(({ id }) => (!chosen.includes(id) && this.#canExtend(id, shortest) ? id : []));
    }
    return this.mode.actions(this.game).flatMap((action) => {
      const cells = (tool ? action.type === 'tool' && action.tool === tool.id : action.type === 'cells') ? (action.cells ?? []) : [];
      // The list may name a path from one end only.
      if (!tool && this.mode.input === 'path') return cells;
      return cells.length > chosen.length && chosen.every((cell, index) => cell === cells[index]) ? cells[chosen.length] : [];
    });
  }

  /** @returns {number} Cells of the shortest legal path. */
  #shortestPath() {
    return Math.min(
      ...this.mode.actions(this.game).map((action) => (action.type === 'cells' ? action.cells.length : Infinity)),
    );
  }

  /**
   * Tells whether a path may go on. A path as long as the shortest legal one must be legal itself; a
   * shorter one cannot be tried, so it only has to go to a neighbour.
   * @param {CellId} cell Next cell.
   * @param {number} [shortest] Cells of the shortest legal path.
   * @returns {boolean} Whether the cell can follow.
   */
  #canExtend(cell, shortest = this.#shortestPath()) {
    const cells = [...this.chosen, cell];
    if (cells.length >= shortest) return this.#try({ type: 'cells', cells }) !== null;
    const find = (/** @type {CellId | undefined} */ id) => this.view.cells.find((one) => one.id === id);
    return areClose(find(this.chosen.at(-1)), find(cell));
  }

  /**
   * Tells whether the piece can be placed in a cell.
   * @param {CellId} cell Cell.
   * @returns {boolean} Whether it is legal.
   */
  canPlace(cell) {
    return this.#try({ type: 'cells', cells: [cell] }) !== null;
  }

  /** @param {number} key Floating gain that has faded out. */
  removeGain(key) {
    this.gains = this.gains.filter((gain) => gain.key !== key);
  }

  /** Turns the sound of the whole site on or off. */
  toggleSound() {
    this.sound = !this.sound;
    saveSettings({ ...loadSettings(), sound: this.sound });
    if (this.sound) unlock();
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
    if (this.sound) sounds[name](value);
  }
}

/** @type {(tiles: ShownTile[]) => ShownTile[]} */
const byKey = (tiles) => tiles.sort((a, b) => a.key - b.key);

/**
 * @param {Map<CellId, ViewCell>} places Cells by id.
 * @param {CellId} cell Cell id.
 * @returns {ViewCell} The cell; every tile of a view is on one.
 */
function placeOf(places, cell) {
  return /** @type {ViewCell} */ (places.get(cell));
}

/**
 * Tells how many cells are still to be chosen.
 * @param {number} picks Cells the tool needs.
 * @param {number} done Cells chosen.
 * @returns {string} Vietnamese text.
 */
export function pickText(picks, done) {
  if (picks === 1) return 'chọn một ô trên bàn.';
  return done === 0 ? `chọn ${picks} ô trên bàn.` : `chọn thêm ${picks - done} ô.`;
}
