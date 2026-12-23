import { describe, expect, it } from 'vitest';
import { modeById } from '../modes/index.js';
import { CONTROLS, describeBoard, describeTurn, formatNumber, keyName, plainText, pointerText, tileName } from './board-text.js';

/** @typedef {import('../modes/contract.js').View} View */
/** @type {(key: number, cell: string, text: string) => import('../modes/contract.js').ViewTile} */
const tile = (key, cell, text) => ({ key, cell, text, look: 0 });
/** @type {View} */
const VIEW = {
  width: 2,
  height: 2,
  cells: [
    { id: 'a', x: 0.5, y: 0.5 },
    { id: 'b', x: 1.5, y: 0.5 },
    { id: 'c', x: 0.5, y: 1.5 },
    { id: 'd', x: 1.5, y: 1.5, kind: 'blocked' },
  ],
  tiles: [tile(1, 'a', '2'), tile(2, 'c', '4')],
};

describe('spoken board', () => {
  it('reads the rows', () => {
    expect(describeBoard(VIEW)).toBe('Hàng 1: 2, trống. Hàng 2: 4, ô chặn.');
  });

  it('reads panel by panel', () => {
    const panels = [
      { x: 0, y: 0, width: 1, height: 2, label: 'Lớp 1' },
      { x: 1, y: 0, width: 1, height: 2, label: 'Lớp 2' },
    ];
    expect(describeBoard({ ...VIEW, panels })).toBe('Lớp 1. Hàng 1: 2. Hàng 2: 4. Lớp 2. Hàng 1: trống. Hàng 2: ô chặn.');
  });

  it('names boards that show no label', () => {
    const mode = /** @type {import('../modes/contract.js').Mode} */ (modeById('crossed-boards-1'));
    expect(describeBoard(mode.view(mode.newGame(1)))).toMatch(/^Bàn 1\. Hàng 1: .* Bàn 2\. Hàng 1: /);
    const panels = [{ x: 0, y: 0, width: 2, height: 2 }];
    expect(describeBoard({ ...VIEW, panels })).toBe(describeBoard(VIEW));
  });

  it('keeps a covered tile secret', () => {
    expect(tileName({ ...tile(1, 'a', '8'), hidden: true })).toBe('ô úp');
    expect(tileName({ ...tile(1, 'a', '8'), note: '3' })).toBe('8 (3)');
    expect(tileName({ ...tile(1, 'a', '8'), label: 'tám đỏ' })).toBe('tám đỏ');
  });

  it('sums up a move', () => {
    const mode = /** @type {any} */ ({ directions: [{ id: 'left', label: 'Trái', angle: 180, keys: [] }] });
    const after = { ...VIEW, tiles: [tile(1, 'a', '4'), tile(3, 'b', '2')], note: 'Lượt cuối.' };
    expect(describeTurn({ mode, action: { type: 'dir', dir: 'left' }, before: VIEW, after, gained: 4 })).toBe(
      'Trái. Thành 4. Khối mới: 2. Thêm 4 điểm. Lượt cuối.',
    );
  });
});

describe('numbers', () => {
  it('are written as on the tiles', () => {
    expect([1234, 351.5, -56].map(formatNumber)).toEqual(['1.234', '351,5', '−56']);
    const turn = { mode: /** @type {any} */ ({}), action: /** @type {const} */ ({ type: 'tick' }), before: VIEW, after: VIEW };
    expect(describeTurn({ ...turn, gained: 1.5 })).toBe('Thêm 1,5 điểm.');
  });
});

describe('walls and other scores', () => {
  it('names the places that a wall keeps apart, however long it is', () => {
    const cells = Array.from({ length: 9 }, (_, i) => ({ id: String(i), x: (i % 3) + 0.5, y: Math.floor(i / 3) + 0.5 }));
    /** @type {View} */
    const view = { width: 3, height: 3, cells, tiles: [], walls: [{ x1: 1, y1: 0, x2: 1, y2: 2 }, { x1: 2, y1: 2, x2: 3, y2: 2 }] };
    expect(describeBoard(view)).toMatch(
      / Vách giữa hàng 1 ô 1 và hàng 1 ô 2\. Vách giữa hàng 2 ô 1 và hàng 2 ô 2\. Vách giữa hàng 2 ô 3 và hàng 3 ô 3\.$/,
    );
  });

  it('does not call a time points', () => {
    const mode = /** @type {any} */ ({ scoreName: 'Thời gian', scoreText: (/** @type {number} */ score) => `${score / 10} giây` });
    expect(describeTurn({ mode, action: { type: 'tick' }, before: VIEW, after: VIEW, gained: 5, score: 25 })).toBe('Thời gian: 2.5 giây.');
  });
});

describe('controls', () => {
  it('does not say which way a chosen column moves the piece', () => {
    expect(JSON.stringify(CONTROLS.columns)).not.toMatch(/thả vào|thả thẳng|rơi|để thả/);
  });

  it('names keys as printed', () => {
    expect(['ArrowLeft', ' ', 'q', 'Enter'].map(keyName)).toEqual(['←', 'Space', 'Q', 'Enter']);
  });

  it('mentions the buttons only where they help', () => {
    /** @type {(...angles: (number | null)[]) => any} */
    const mode = (...angles) => ({ input: 'dirs', directions: angles.map((angle) => ({ angle })) });
    expect(pointerText(mode(0, 90, 180, 270))).not.toContain('nút');
    expect(pointerText(mode(0, 60, 120, 180, 240, 300))).toContain('các nút hướng');
    expect(pointerText(mode(0, 90, null))).toContain('có nút bấm');
  });
});

describe('search text', () => {
  it('drops marks, case and signs, also of đ, and types × as x', () => {
    expect(plainText(' Lục giác – ĐƯỜNG đi, 4×4!')).toBe('luc giac duong di 4x4');
  });
});
