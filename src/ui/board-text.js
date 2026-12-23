/** Vietnamese texts of the generic screen: controls, keys, and what a screen reader says of the board. */

/** @typedef {import('../modes/contract.js').Action} Action */
/** @typedef {import('../modes/contract.js').Mode} Mode */
/** @typedef {import('../modes/contract.js').View} View */
/** @typedef {import('../modes/contract.js').ViewCell} ViewCell */
/** @typedef {import('../modes/contract.js').ViewTile} ViewTile */

const NUMBERS = new Intl.NumberFormat('vi-VN');
/** @type {(value: number) => string} Writes a number with the same minus sign as the tiles. */
export const formatNumber = (value) => NUMBERS.format(value).replace('-', '−');

/** @type {(mode: Mode) => (score: number) => string} How the score of a mode is written. */
export const scoreFormat = (mode) => mode.scoreText ?? formatNumber;

/** At most this many tiles are named after a move. */
const NAMED = 6;

/** How each kind of board is played, by pointer and by keyboard. */
export const CONTROLS = Object.freeze({
  dirs: { pointer: 'Vuốt trên bàn theo hướng muốn trượt.', keys: [] },
  columns: {
    pointer: 'Chạm một cột để đưa khối vào, hoặc giữ và kéo để ngắm rồi nhấc tay.',
    keys: [
      { keys: ['←', '→'], text: 'chọn cột' },
      { keys: ['Space'], text: 'đưa khối vào cột' },
      { keys: ['1–9'], text: 'chọn thẳng một cột' },
    ],
  },
  tap: {
    pointer: 'Chạm vào ô muốn chọn.',
    keys: [
      { keys: ['←', '↑', '→', '↓'], text: 'đi tới ô' },
      { keys: ['Space'], text: 'chọn ô' },
    ],
  },
  path: {
    pointer: 'Giữ và kéo qua các ô rồi thả tay. Cũng có thể chạm từng ô, xong thì chạm lại ô cuối.',
    keys: [
      { keys: ['←', '↑', '→', '↓'], text: 'đi tới ô' },
      { keys: ['Space'], text: 'nối thêm ô, bấm lại ở ô cuối để gộp' },
      { keys: ['Esc'], text: 'bỏ đường đang nối' },
    ],
  },
  pair: {
    pointer: 'Kéo từ một ô sang ô bên cạnh, hoặc chạm lần lượt hai ô.',
    keys: [
      { keys: ['←', '↑', '→', '↓'], text: 'đi tới ô' },
      { keys: ['Space'], text: 'chọn lần lượt hai ô' },
      { keys: ['Esc'], text: 'bỏ chọn' },
    ],
  },
  place: {
    pointer: 'Chạm ô muốn đặt, hoặc giữ và kéo để ngắm rồi thả tay.',
    keys: [
      { keys: ['←', '↑', '→', '↓'], text: 'đi tới ô' },
      { keys: ['Space'], text: 'đặt vào ô' },
    ],
  },
});

/** @type {Record<string, string>} */
const KEY_NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ' ': 'Space', Escape: 'Esc' };

/**
 * Names a key as it is printed on the keyboard.
 * @param {string} key KeyboardEvent.key.
 * @returns {string} Its name.
 */
export function keyName(key) {
  return KEY_NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key);
}

/**
 * Says how a mode is played by touch or mouse.
 * @param {Mode} mode Mode.
 * @returns {string} Vietnamese text.
 */
export function pointerText({ input, directions = [] }) {
  const { pointer } = CONTROLS[input];
  if (directions.some(({ angle }) => angle === null)) return `${pointer} Các hướng khác có nút bấm cạnh bàn.`;
  if (directions.length > 4) return `${pointer} Cũng có thể bấm các nút hướng cạnh bàn.`;
  return pointer;
}

/**
 * Says what is on a tile.
 * @param {ViewTile | undefined} tile Tile, if any.
 * @returns {string} Spoken text.
 */
export function tileName(tile) {
  if (!tile) return 'trống';
  if (tile.hidden) return 'ô úp';
  return tile.label ?? (tile.note ? `${tile.text} (${tile.note})` : tile.text);
}

/**
 * Describes the whole board, row by row.
 * @param {View} view What is drawn.
 * @returns {string} Spoken text.
 */
export function describeBoard(view) {
  const tiles = new Map(view.tiles.map((tile) => [tile.cell, tile]));
  const walls = (view.walls ?? []).flatMap((wall) => wallSides(view.cells, wall)).map((names) => `Vách giữa ${names.join(' và ')}.`);
  /** @type {{ x: number, y: number, width: number, height: number, label?: string }[]} */
  const parts = view.panels?.length ? view.panels : [{ x: 0, y: 0, width: view.width, height: view.height }];
  const spoken = parts.map((part, at) => {
    /** @type {Map<string, ViewCell[]>} */
    const rows = new Map();
    for (const cell of view.cells) {
      if (cell.x < part.x || cell.x > part.x + part.width || cell.y < part.y || cell.y > part.y + part.height) continue;
      const row = cell.y.toFixed(1);
      rows.set(row, [...(rows.get(row) ?? []), cell]);
    }
    const texts = [...rows.values()].map((row, index) => {
      const names = row.map((cell) => (cell.kind === 'blocked' ? 'ô chặn' : tileName(tiles.get(cell.id))));
      return `Hàng ${index + 1}: ${names.join(', ')}.`;
    });
    // Boards that overlap have no room for a label on screen, but still need a name.
    const label = part.label ?? (parts.length > 1 ? `Bàn ${at + 1}` : null);
    return [...(label ? [`${label}.`] : []), ...texts].join(' ');
  });
  return [...spoken, ...walls].join(' ');
}

/**
 * Finds the cells that a wall keeps apart.
 * @param {readonly ViewCell[]} cells Cells.
 * @param {NonNullable<View['walls']>[number]} wall Line.
 * @returns {[string, string][]} The places on both sides of every part of the wall.
 */
function wallSides(cells, { x1, y1, x2, y2 }) {
  const rows = [...new Set(cells.map(({ y }) => y.toFixed(1)))].sort((a, b) => Number(a) - Number(b));
  const name = (/** @type {ViewCell} */ { y, x }) => {
    const row = y.toFixed(1);
    const place = cells.filter((cell) => cell.y.toFixed(1) === row && cell.x < x).length;
    return `hàng ${rows.indexOf(row) + 1} ô ${place + 1}`;
  };
  /** @type {(ax: number, ay: number, bx: number, by: number, x: number, y: number) => number} Side of a line a point is on. */
  const side = (ax, ay, bx, by, x, y) => Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
  return cells.flatMap((a, index) =>
    cells.slice(index + 1).flatMap((b) => {
      const isNext = Math.hypot(a.x - b.x, a.y - b.y) < 1.1;
      const isBetween =
        side(x1, y1, x2, y2, a.x, a.y) * side(x1, y1, x2, y2, b.x, b.y) < 0 &&
        side(a.x, a.y, b.x, b.y, x1, y1) * side(a.x, a.y, b.x, b.y, x2, y2) < 0;
      return isNext && isBetween ? [/** @type {[string, string]} */ ([name(a), name(b)])] : [];
    }),
  );
}

/** @type {(names: string[]) => string} */
const list = (names) => names.slice(0, NAMED).join(', ') + (names.length > NAMED ? '…' : '');

/**
 * Sums up an action for screen readers.
 * @param {object} turn What happened.
 * @param {Mode} turn.mode Mode.
 * @param {Action} turn.action Action.
 * @param {View} turn.before Board before the action.
 * @param {View} turn.after Board after it.
 * @param {number} turn.gained Points gained, negative when lost.
 * @param {number} [turn.score] Score after it, needed when the score is not points.
 * @returns {string} Spoken text.
 */
export function describeTurn({ mode, action, before, after, gained, score }) {
  const old = new Map(before.tiles.map((tile) => [tile.key, tile]));
  const changed = after.tiles.filter((tile) => old.has(tile.key) && tileName(tile) !== tileName(old.get(tile.key)));
  const added = after.tiles.filter((tile) => !old.has(tile.key));
  const parts = [];
  if (action.type === 'dir') parts.push(`${mode.directions?.find(({ id }) => id === action.dir)?.label}.`);
  if (action.type === 'column') parts.push(`Cột ${action.column + 1}.`);
  if (action.type === 'tool') parts.push(`${before.tools?.find(({ id }) => id === action.tool)?.label}.`);
  if (changed.length > 0) parts.push(`Thành ${list(changed.map(tileName))}.`);
  if (added.length > 0) parts.push(`Khối mới: ${list(added.map(tileName))}.`);
  if (gained !== 0 && score !== undefined && (mode.scoreName || mode.scoreText)) {
    parts.push(`${mode.scoreName ?? 'Điểm'}: ${scoreFormat(mode)(score)}.`);
  } else if (gained !== 0) parts.push(gained > 0 ? `Thêm ${formatNumber(gained)} điểm.` : `Mất ${formatNumber(-gained)} điểm.`);
  if (after.note) parts.push(after.note);
  return parts.join(' ');
}

/**
 * Makes a text easy to search: lower case, without Vietnamese marks, only letters and digits. The sign
 * in 4×4 counts as the letter x, which is what a keyboard has.
 * @param {string} text Any text.
 * @returns {string} Plain words with one space between them.
 */
export function plainText(text) {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').replaceAll('×', 'x');
  return plain.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
