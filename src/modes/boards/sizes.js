import { rectBoard } from '../core/boards.js';
import { pairMode } from './pair-mode.js';

const CYBERZHG = 'https://github.com/CyberZHG/2048';
const VARIANTS = 'https://thereal58.github.io/2048variants-and-more/';
const APP = 'https://apps.apple.com/us/app/2048-ultimate-merge-puzzle/id6756440501';

const ROW_LENGTH = 21;
const ROW_WIDTH = 7;
const ROW = rectBoard(ROW_LENGTH, 1, { directions: ['left', 'right'] });
/** One long row, only drawn as lines under each other like text: its cells would be tiny on a phone. */
const FOLDED_ROW = {
  ...ROW,
  width: ROW_WIDTH,
  height: ROW_LENGTH / ROW_WIDTH,
  cells: ROW.cells.map((cell, index) => ({
    ...cell,
    x: (index % ROW_WIDTH) + 0.5,
    y: Math.floor(index / ROW_WIDTH) + 0.5,
    label: `Ô ${index + 1}`,
  })),
};

/** @type {import('../contract.js').Mode[]} Rectangles of other sizes; every other rule is the classic one. */
export default [
  pairMode({
    id: 'classic-4x4',
    group: 'classic',
    name: 'Cổ điển 4×4',
    tagline: 'Bàn 4×4 quen thuộc, gộp dần tới 2048.',
    sources: ['https://github.com/gabrielecirulli/2048/blob/master/js/game_manager.js'],
    board: rectBoard(4, 4),
    target: 2048,
  }),
  pairMode({
    id: 'size-2x2',
    group: 'classic',
    name: 'Tí hon 2×2',
    tagline: 'Chỉ có 4 ô, gộp được khối 16 là thắng.',
    about: ['Bàn có 2 cột và 2 hàng. Khối lớn nhất có thể tạo ra ở đây là 32.'],
    sources: [CYBERZHG, VARIANTS],
    board: rectBoard(2, 2),
    target: 16,
  }),
  pairMode({
    id: 'size-3x3',
    group: 'classic',
    name: 'Nhỏ 3×3',
    tagline: 'Bàn 9 ô chật chội, mục tiêu 256.',
    about: ['Bàn có 3 cột và 3 hàng.'],
    sources: [VARIANTS, CYBERZHG],
    board: rectBoard(3, 3),
    target: 256,
  }),
  pairMode({
    id: 'size-4x3',
    group: 'classic',
    name: 'Bàn ngang 4×3',
    tagline: 'Bàn cổ điển bớt đi một hàng, mục tiêu 1024.',
    about: ['Bàn có 4 cột và 3 hàng.'],
    sources: ['https://arxiv.org/abs/2510.04580'],
    board: rectBoard(4, 3),
    target: 1024,
  }),
  pairMode({
    id: 'size-5x4',
    group: 'classic',
    name: 'Bàn ngang 5×4',
    tagline: 'Bàn cổ điển thêm một cột, mục tiêu 4096.',
    about: ['Bàn có 5 cột và 4 hàng.'],
    sources: [],
    board: rectBoard(5, 4),
    target: 4096,
  }),
  pairMode({
    id: 'size-5x5',
    group: 'classic',
    name: 'Rộng 5×5',
    tagline: 'Thêm chỗ xoay xở, mục tiêu lên 4096.',
    about: ['Bàn có 5 cột và 5 hàng.'],
    sources: [APP, CYBERZHG],
    board: rectBoard(5, 5),
    target: 4096,
  }),
  pairMode({
    id: 'size-6x6',
    group: 'classic',
    name: 'Lớn 6×6',
    tagline: 'Bàn 36 ô cho ván dài hơi, mục tiêu 8192.',
    about: ['Bàn có 6 cột và 6 hàng.'],
    sources: [APP, CYBERZHG],
    board: rectBoard(6, 6),
    target: 8192,
  }),
  pairMode({
    id: 'size-7x7',
    group: 'classic',
    name: 'Rất lớn 7×7',
    tagline: 'Bàn 49 ô thoải mái, mục tiêu 8192.',
    about: ['Bàn có 7 cột và 7 hàng.'],
    sources: [CYBERZHG],
    board: rectBoard(7, 7),
    target: 8192,
  }),
  pairMode({
    id: 'size-8x8',
    group: 'classic',
    name: 'Khổng lồ 8×8',
    tagline: 'Bàn 64 ô, ván rất dài tới 16384.',
    about: ['Bàn có 8 cột và 8 hàng.'],
    sources: [CYBERZHG, VARIANTS],
    board: rectBoard(8, 8),
    target: 16384,
  }),
  pairMode({
    id: 'size-10x10',
    group: 'classic',
    name: 'Mênh mông 10×10',
    tagline: 'Bàn 100 ô khó mà bí, cần kiên trì tới 16384.',
    about: ['Bàn có 10 cột và 10 hàng.'],
    sources: [],
    board: rectBoard(10, 10),
    target: 16384,
  }),
  pairMode({
    id: 'single-row',
    group: 'shape',
    name: 'Một hàng 21 ô',
    tagline: 'Cả bàn là một hàng dài, chỉ vuốt trái hoặc phải.',
    about: [
      'Bàn là một hàng 21 ô, gập thành 3 dòng 7 ô cho vừa màn hình. Ô cuối mỗi dòng nối liền với ô đầu dòng dưới; hai ô nằm trên dưới nhau thì không kề nhau.',
      'Chỉ vuốt được sang trái, về ô đầu tiên của dòng trên cùng, hoặc sang phải, về ô cuối cùng của dòng dưới cùng.',
    ],
    sources: ['https://github.com/tiansh/2048'],
    board: FOLDED_ROW,
    table: [[2, 1]],
    target: 2048,
  }),
];
