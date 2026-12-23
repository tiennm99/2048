/**
 * The contract between the rules of a mode and the screen that plays it. Types only.
 *
 * A mode is pure: it never touches the page, the clock or Math.random. Its state is plain JSON, is
 * never mutated, and carries its own random generator, so the same seed and actions replay the same
 * game. The generic screen knows nothing about any single mode; all it needs comes from `view`.
 */

/**
 * @typedef {object} ModeState Every mode adds its own fields.
 * @property {number} score Score so far.
 * @property {number} rng State of the random generator, an unsigned 32-bit integer.
 * @property {number} nextId Key of the next tile created.
 * @property {boolean} won Whether the goal was ever reached.
 * @property {boolean} over Whether the game has ended; no action is legal any more.
 */

/** @typedef {string} CellId */

/**
 * One player action.
 * - `dir`: swipe, arrow key or direction button.
 * - `column`: a column was chosen (0 is the leftmost).
 * - `cells`: cells chosen on the board: one for 'tap' and 'place', two for 'pair', a path for 'path'.
 * - `tool`: a button of the view's `tools`, with the cells it asked for.
 * - `tick`: sent by the screen every `clock` milliseconds; the mode keeps the time in its state.
 * @typedef {{ type: 'dir', dir: string }
 *   | { type: 'column', column: number }
 *   | { type: 'cells', cells: CellId[] }
 *   | { type: 'tool', tool: string, cells?: CellId[] }
 *   | { type: 'tick' }} Action
 */

/**
 * @typedef {object} Direction
 * @property {string} id Used in `dir` actions.
 * @property {string} label Vietnamese name, for buttons and screen readers.
 * @property {number | null} angle Swipe direction on screen in degrees, 0 right and 90 DOWN; null when
 * only a button or a key can give it.
 * @property {string[]} keys KeyboardEvent.key values, letters in lower case.
 */

/**
 * @typedef {object} ViewCell One place on the board, in units of one tile. Never overlaps another cell.
 * @property {CellId} id Id.
 * @property {number} x Centre, from the left edge of the board.
 * @property {number} y Centre, from the top edge.
 * @property {'square' | 'hex' | 'hex-flat' | 'tri-up' | 'tri-down' | 'round'} [shape] Default 'square'.
 * 'hex' has a corner on top. A hex is 1 wide between flat sides. A triangle has sides of 1.
 * @property {number} [size] Scale of the cell and its tile, default 1.
 * @property {'blocked' | 'mark' | 'danger'} [kind] Blocked cells hold nothing; the others are only tinted.
 * @property {string} [label] Vietnamese position for screen readers; needed where cells can be chosen.
 */

/**
 * @typedef {object} ViewTile
 * @property {number} key The same for a tile's whole life, so that it can move.
 * @property {CellId} cell Where it is.
 * @property {string} text Text on it, short: use `tileText` for numbers.
 * @property {number} look Colour step, 0 or more; for ordinary 2048 tiles log2(value) - 1.
 * @property {'red' | 'blue' | 'stone' | 'tool'} [tone] Replaces the colour of the step.
 * @property {string} [note] Tiny second text in the corner: a countdown, a base, a sign.
 * @property {boolean} [hidden] Draw the tile face down.
 * @property {string} [label] Spoken text when `text` is not enough.
 */

/**
 * One animation step. Tiles move from where the previous frame had them. `gone` tiles first move to
 * their cell and then vanish; a tile whose text or look changes pops; a new key appears.
 * @typedef {object} Frame
 * @property {ViewTile[]} tiles All tiles after the step.
 * @property {{ key: number, cell: CellId }[]} [gone] Tiles that disappear in this step.
 * @property {{ cell: CellId, text: string }[]} [gains] Texts that float up, such as '+8'.
 */

/**
 * @typedef {object} ViewTool A button beside the board.
 * @property {string} id Used in `tool` actions.
 * @property {string} label Vietnamese.
 * @property {boolean} enabled Whether it can be used now.
 * @property {number} [count] Uses left.
 * @property {number} [picks] Cells the player must choose after pressing it, default 0.
 * @property {string} [key] Shortcut key.
 */

/**
 * @typedef {object} View
 * @property {number} width Board width in tiles.
 * @property {number} height Board height in tiles.
 * @property {ViewCell[]} cells Places. May change between moves on growing boards.
 * @property {ViewTile[]} tiles Tiles.
 * @property {{ x: number, y: number, width: number, height: number, label?: string }[]} [panels] Frames
 * drawn behind groups of cells: layers of a cube, twin boards.
 * @property {{ x1: number, y1: number, x2: number, y2: number }[]} [walls] Lines drawn over the board where
 * tiles stop between two cells, in tiles from the top left corner.
 * @property {{ label: string, value: string }[]} [stats] Extra numbers: moves left, time, targets.
 * @property {{ label: string, tiles: { text: string, look: number, tone?: ViewTile['tone'], dx?: number, dy?: number }[] }[]} [pieces]
 * Current and next pieces. `dx` and `dy` place the parts of a linked piece, in tiles.
 * @property {ViewTool[]} [tools] Buttons.
 * @property {string} [note] One short Vietnamese line under the board, such as whose turn it is.
 */

/**
 * @typedef {object} Mode
 * @property {string} id Kebab-case, unique, stable: it is part of the address and of the save key.
 * @property {'classic' | 'hex' | 'shape' | 'space' | 'merge' | 'number' | 'effect' | 'motion' | 'spawn' | 'goal' | 'time' | 'other'} group
 * Section of the mode picker.
 * @property {string} name Vietnamese, at most 28 characters, descriptive, never another product's name.
 * @property {string} tagline Vietnamese, at most 70 characters: what is different.
 * @property {string[]} rules Vietnamese, 2 to 6 short paragraphs with every rule a player needs; the
 * basic 2048 rules are repeated only where they apply.
 * @property {string} goal Vietnamese, short: '2048', 'Fe56', 'Không giới hạn'.
 * @property {string[]} sources Addresses the rules come from; empty when the design is our own.
 * @property {'dirs' | 'columns' | 'tap' | 'path' | 'pair' | 'place'} input How the board is played.
 * 'pair' chooses two neighbouring cells by dragging or by two taps; 'place' one cell for the piece.
 * @property {Direction[]} [directions] For 'dirs' input.
 * @property {number} [clock] Milliseconds between ticks. The screen stops ticking while a dialog is
 * open, the page is hidden, before the first action, and after the end.
 * @property {boolean} [lowIsBest] Whether a smaller score is the better record.
 * @property {string} [scoreName] Vietnamese name of the score when it is not points, such as 'Thời gian'.
 * @property {(score: number) => string} [scoreText] How the score is written, such as '1:32,4'.
 * @property {(seed: number) => ModeState} newGame Starts a game.
 * @property {(state: any, action: Action) => { state: ModeState, frames: Frame[] } | null} play Applies an
 * action; null when it is not legal, and then nothing changes. The last frame shows the same tiles as
 * `view(state).tiles`. A tick may return no frames.
 * @property {(state: any) => Action[]} actions Legal actions, ticks left out. For paths, enough of them to
 * prove that a move exists. Empty exactly when nothing but a tick is possible.
 * @property {(state: any) => View} view What to draw.
 * @property {(data: unknown) => boolean} isState Whether data read from storage is a playable state.
 */

export {};
