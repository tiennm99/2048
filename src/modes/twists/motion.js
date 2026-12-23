import { DIAGONAL_WAYS, FOUR_WAYS, isJammed, neighbours, rectBoard } from '../core/boards.js';
import { equalTiles, packing } from '../core/recipes.js';
import { goalText, LOSS_TEXT, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { pairMode } from '../boards/pair-mode.js';
import { CLASSIC_TEXT, COMPENDIUM, CYBERZHG, isWay, SQUARE, VARIANTS, wayText } from './common.js';

/** @typedef {import('../core/recipes.js').Placement} Placement */
/** @typedef {import('../core/recipes.js').Resolver} Resolver */
/** @typedef {import('../core/turn.js').Tile} Tile */

const NEAR = neighbours(SQUARE);
const MERGING = packing([equalTiles()]);
const SLIDING = packing([]);

/**
 * The diagonal board with every other cell tinted, because a tile never leaves its colour.
 * @returns {import('../core/boards.js').Board} The board.
 */
function diagonalBoard() {
  const board = rectBoard(4, 4, { directions: DIAGONAL_WAYS });
  const cells = board.cells.map((cell) => (Math.round(cell.x + cell.y) % 2 === 0 ? cell : { ...cell, kind: /** @type {const} */ ('mark') }));
  return { ...board, cells };
}

/** @type {(a: number, b: number) => boolean} Whether two values merge into one that is still exact. */
const canMerge = (a, b) => a === b && a + b <= Number.MAX_SAFE_INTEGER;

/**
 * Handles the slots from the far end to the wall. A tile goes only when the next slot is empty or holds
 * its equal, so gaps can stay behind it.
 * @type {Resolver}
 */
function rippling(slots) {
  /** @type {(Placement | null)[]} */
  const line = slots.map((tile, at) => tile && { at, parts: [tile] });
  for (let from = line.length - 1; from > 0; from -= 1) {
    const mover = line[from];
    // The product of a merge rests for the turn.
    if (!mover || mover.make !== undefined) continue;
    const [tile] = mover.parts;
    let to = from;
    while (to > 0 && !line[to - 1]) to -= 1;
    const wall = line[to - 1];
    line[from] = null;
    if (wall && canMerge(wall.parts[0].value, tile.value)) {
      line[to - 1] = { at: to - 1, parts: [wall.parts[0], tile], make: tile.value * 2 };
    } else line[to] = { at: to, parts: [tile] };
  }
  return line.filter((placement) => placement !== null);
}

/**
 * Packs the line and lets a merged tile merge again at once, each step with its own points.
 * @type {Resolver}
 */
function chaining(slots) {
  /** @type {{ parts: Tile[], value: number, points: number }[]} */
  const stack = [];
  for (const tile of slots) {
    if (!tile) continue;
    let top = { parts: [tile], value: tile.value, points: 0 };
    for (let below = stack.at(-1); below && canMerge(below.value, top.value); below = stack.at(-1)) {
      stack.pop();
      const value = top.value * 2;
      top = { parts: [...below.parts, ...top.parts], value, points: below.points + top.points + value };
    }
    stack.push(top);
  }
  return stack.map(({ parts, value, points }, at) => (parts.length > 1 ? { at, parts, make: value, points } : { at, parts }));
}

/** @type {import('../contract.js').Mode[]} Modes that change how tiles slide and when they merge. */
export default [
  pairMode({
    id: 'diagonal-4x4',
    group: 'motion',
    name: 'Chỉ trượt chéo',
    tagline: 'Bốn hướng chéo thay cho lên, xuống, trái, phải.',
    about: [
      'Bàn 4×4 chỉ vuốt được theo bốn đường chéo. Khối không bao giờ đổi màu ô đang đứng, nên bàn thực ra là hai nửa đan xen: khối trên ô sậm không gộp được với khối trên ô nhạt.',
    ],
    sources: ['https://github.com/Icaro-Lima/2048-diagonal', VARIANTS],
    board: diagonalBoard(),
    table: [[2, 1]],
    target: 128,
  }),
  pairMode({
    id: 'eight-way-4x4',
    group: 'motion',
    name: 'Tám hướng',
    tagline: 'Vuốt thẳng hay vuốt chéo đều được.',
    about: ['Bàn 4×4 vuốt được theo cả bốn hướng thẳng và bốn hướng chéo, nên dễ thở hơn và mục tiêu cũng cao hơn.'],
    sources: [COMPENDIUM],
    board: rectBoard(4, 4, { directions: [...FOUR_WAYS, ...DIAGONAL_WAYS] }),
    target: 4096,
  }),
  makeSlideMode({
    id: 'falling-down',
    group: 'motion',
    name: 'Khối luôn rơi xuống',
    tagline: 'Sau mỗi lần vuốt, cả bàn tự rơi xuống đáy.',
    rules: [
      'Mỗi lượt có hai bước liền nhau: mọi khối trượt theo hướng bạn vuốt cho tới khi chạm mép hoặc chạm khối khác, rồi mọi khối tự rơi xuống. Ở mỗi bước, hai khối cùng số chạm nhau theo hướng trượt sẽ gộp thành một khối gấp đôi, cặp ở gần mép đích gộp trước.',
      'Khối vừa gộp không gộp thêm trong bước đó, nhưng có thể gộp lần nữa ở bước rơi. Nếu hướng vuốt không làm gì thay đổi nhưng khối còn rơi được thì lượt vẫn được tính.',
      `Ván mới có sẵn 2 khối. Sau mỗi bước có thay đổi, một khối mới hiện ở ô trống ngẫu nhiên, mang số 2 (90%) hoặc 4 (10%), nên một lượt có thể thêm hai khối. ${SCORE_TEXT}`,
      goalText(1024),
    ],
    goal: '1024',
    sources: [CYBERZHG, 'https://apps.apple.com/us/app/2048-super-plus/id885319274'],
    board: SQUARE,
    target: 1024,
    slide: (turn) => turn.slide() || (turn.dir !== 'down' && turn.trial('down') !== null),
    spawn(turn) {
      if (turn.changed) turn.spawn();
      turn.snap();
      const before = turn.shifts.length;
      turn.slide(turn.board.lines.down);
      turn.snap();
      // Every merge moves at least one tile, so the shifts tell whether anything fell.
      if (turn.shifts.length > before) turn.spawn();
    },
  }),
  makeSlideMode({
    id: 'ripple-slide',
    group: 'motion',
    name: 'Đầu xa trượt trước',
    tagline: 'Khối ở xa mép đi trước, nên hay để lại khoảng trống.',
    rules: [
      'Vuốt để đẩy khối về một phía. Trên mỗi hàng hoặc cột, khối xa mép đích nhất được xét trước, rồi lần lượt tới khối gần mép.',
      'Tới lượt mình, khối chỉ đi khi ô ngay phía trước trống hoặc chứa khối cùng số. Nó trượt qua các ô trống rồi gộp với khối cùng số gặp đầu tiên thành khối gấp đôi, hoặc dừng sát khối khác số, hoặc dừng ở mép. Vì khối phía trước đi sau nên khoảng trống có thể còn lại.',
      'Khối vừa gộp đứng yên cho tới hết lượt. Ví dụ vuốt trái: 2 2 2 thành 2 4, và ô trống, 2, ô trống, 4 thành 2, ô trống, 4.',
      CLASSIC_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://ar5iv.labs.arxiv.org/html/1505.04274'],
    board: SQUARE,
    target: 2048,
    resolve: rippling,
  }),
  makeSlideMode({
    id: 'chain-merge',
    group: 'merge',
    name: 'Gộp dây chuyền',
    tagline: 'Khối vừa gộp có thể gộp tiếp ngay trong lượt.',
    rules: [
      'Vuốt để đẩy mọi khối về một phía. Hai khối cùng số chạm nhau theo hướng vuốt sẽ gộp thành một khối gấp đôi.',
      'Các khối đi vào từng khối một, khối gần mép đích đi trước. Khối vừa gộp có thể gộp tiếp ngay với khối đứng trước nó nếu cùng số. Ví dụ vuốt trái: 8 4 2 2 thành 16.',
      'Mỗi lần gộp trong dây chuyền đều được cộng điểm bằng số trên khối vừa tạo.',
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, mang số 2 (90%) hoặc 4 (10%).',
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://github.com/voidc/3D2048/blob/master/src/Logic/GameLogic.cs', COMPENDIUM],
    board: SQUARE,
    target: 2048,
    resolve: chaining,
  }),
  makeSlideMode({
    id: 'double-tap',
    group: 'motion',
    name: 'Vuốt hai lần mới gộp',
    tagline: 'Lần đầu chỉ trượt, lặp lại cùng hướng mới gộp.',
    rules: [
      'Vuốt một hướng lần đầu chỉ dồn khối về phía đó: khối cùng số nằm sát nhau chứ không gộp. Vuốt lại đúng hướng đó ngay sau, các cặp cùng số mới gộp thành khối gấp đôi; mỗi khối gộp nhiều nhất một lần, cặp ở gần mép đích gộp trước.',
      'Sau lần vuốt gộp, hướng cũ được quên đi, nên vuốt tiếp cùng hướng lại chỉ trượt. Đổi hướng cũng bắt đầu lại từ lần trượt. Dòng dưới bàn cho biết hướng nào sẽ gộp.',
      'Vuốt mà không khối nào nhúc nhích vẫn được ghi nhớ, nên khi bàn kín bạn vẫn gộp được bằng cách vuốt hai lần.',
      'Ván mới có sẵn 2 khối. Sau mỗi lần vuốt có thay đổi, 1 khối mới hiện ở ô trống ngẫu nhiên, mang số 2 (90%) hoặc 4 (10%). ' + SCORE_TEXT,
      'Gộp được khối 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi bàn kín mà không còn hai khối cùng số kề nhau.',
    ],
    goal: '2048',
    sources: [COMPENDIUM],
    board: SQUARE,
    target: 2048,
    fields: { ready: { start: () => null, check: isWay } },
    // Every swipe changes at least the remembered direction, so all are legal.
    slide(turn) {
      const merges = turn.state.ready === turn.dir;
      turn.slide(undefined, merges ? MERGING : SLIDING);
      turn.state.ready = merges ? null : turn.dir;
      return true;
    },
    spawn: (turn) => (turn.changed ? 1 : 0),
    ends: (state) => isJammed(NEAR, state.tiles),
    note: ({ ready }) => (ready ? `Vuốt ${wayText(ready)} lần nữa để gộp.` : 'Lần vuốt tới chỉ trượt, chưa gộp.'),
  }),
  makeSlideMode({
    id: 'no-repeat',
    group: 'motion',
    name: 'Không lặp hướng',
    tagline: 'Hướng vừa vuốt bị khóa trong lượt kế tiếp.',
    rules: [
      PAIRS_TEXT,
      'Hướng vừa vuốt bị khóa trong lượt kế tiếp, nên không thể vuốt hai lượt liền cùng một hướng. Dòng dưới bàn cho biết hướng đang khóa.',
      CLASSIC_TEXT,
      'Gộp được khối 1024 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi không vuốt được theo hướng nào trong ba hướng còn mở.',
    ],
    goal: '1024',
    sources: [COMPENDIUM],
    board: SQUARE,
    target: 1024,
    fields: { locked: { start: () => null, check: isWay } },
    slide: (turn) => turn.dir !== turn.state.locked && turn.slide(),
    beforeSpawn(turn) {
      turn.state.locked = turn.dir;
    },
    note: ({ locked }) => (locked ? `Hướng đang khóa: ${wayText(locked)}.` : 'Chưa có hướng nào bị khóa.'),
  }),
  makeSlideMode({
    id: 'pass-allowed',
    group: 'motion',
    name: 'Được đứng yên',
    tagline: 'Có thể bỏ lượt để chờ khối mới.',
    rules: [
      PAIRS_TEXT,
      CLASSIC_TEXT,
      'Khi không muốn vuốt, bấm Đứng yên: các khối giữ nguyên chỗ và một khối mới vẫn hiện ra như sau một lượt. Được đứng yên bao nhiêu lần tùy thích, miễn là bàn còn ô trống.',
      `Gộp được khối 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: '2048',
    sources: [COMPENDIUM],
    board: SQUARE,
    target: 2048,
    tools: [
      {
        id: 'pass',
        label: 'Đứng yên',
        key: 'x',
        targets: (state) => (state.tiles.length < SQUARE.open.length ? [[]] : []),
        use: (turn) => void turn.spawn(),
      },
    ],
  }),
];
