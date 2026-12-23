import { expect, test } from '@playwright/test';
import { GROUPS, MODES, modeById } from '../../src/modes/index.js';

/** @typedef {import('@playwright/test').Page} Page */
/** @typedef {import('../../src/modes/contract.js').Action} Action */
/** @typedef {import('../../src/modes/contract.js').Mode} Mode */

const IDS = ['shooter', ...MODES.map(({ id }) => id)];

/**
 * Opens a mode on an exact game. Rules that were seen before do not open by themselves.
 * @param {Page} page Page.
 * @param {string} id Mode id.
 * @param {{ game?: object, best?: number, helped?: string[], recent?: string[] }} [setup] What is stored.
 */
async function open(page, id, { game, best, helped = IDS, recent = [] } = {}) {
  await page.goto('/');
  await page.evaluate(
    ([id, game, best, helped, recent]) => {
      localStorage.setItem('2048-shooter:settings', JSON.stringify({ sound: false, seenHelp: true }));
      localStorage.setItem('2048:settings', JSON.stringify({ recent, helped }));
      if (game) localStorage.setItem(`2048:${id}:game`, JSON.stringify(game));
      if (best !== undefined) localStorage.setItem(`2048:${id}:best`, JSON.stringify(best));
      location.hash = `#/${id}`;
    },
    /** @type {const} */ ([id, game, best, helped, recent]),
  );
  await page.reload();
  await expect(page.getByTestId('mode-board')).toBeVisible();
}

/**
 * Makes a game of a sliding mode of ordinary 2048 tiles.
 * @param {Record<string, number>} values Tile values by cell.
 * @param {object} [fields] Other fields of the state.
 * @returns {object} The state.
 */
function sliding(values, fields = {}) {
  const tiles = Object.entries(values).map(([cell, value], index) => ({ key: index + 1, cell, value }));
  return { score: 0, rng: 7, nextId: tiles.length + 1, won: false, over: false, moves: 0, tiles, ...fields };
}

/** @type {(rows: number[][]) => Record<string, number>} Values of a square board, 0 for an empty cell. */
const rows = (values) =>
  Object.fromEntries(
    values.flatMap((row, y) => row.flatMap((value, x) => (value ? [/** @type {const} */ ([`${x},${y}`, value])] : []))),
  );

/** One swipe to the left ends this game, whatever tile comes: it lands beside 64 and 256. */
const LAST_MOVE = rows([
  [8, 8, 32, 64],
  [32, 64, 128, 256],
  [16, 32, 64, 128],
  [32, 64, 128, 256],
]);

/**
 * @param {Page} page Page.
 * @param {string} id Mode id.
 * @returns {Promise<any>} Its saved game.
 */
const saved = (page, id) => page.evaluate((id) => JSON.parse(localStorage.getItem(`2048:${id}:game`) ?? 'null'), id);

/**
 * Finds the text of the tile in a cell once the animation is over.
 * @param {Page} page Page.
 * @param {string} cell Cell id.
 * @returns {import('@playwright/test').Locator} The tile.
 */
const tileIn = (page, cell) => page.locator(`[data-testid="mode-board"][data-busy="false"] [data-testid="mode-tile"][data-cell="${cell}"]`);

/**
 * @param {Page} page Page.
 * @param {string} cell Cell id.
 * @returns {Promise<{ x: number, y: number }>} The middle of a cell on screen.
 */
async function middle(page, cell) {
  const box = await page.locator(`path[data-cell="${cell}"]`).boundingBox();
  if (!box) throw new Error(`Cell ${cell} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Drags the mouse through points.
 * @param {Page} page Page.
 * @param {{ x: number, y: number }[]} points Points on screen.
 */
async function drag(page, points) {
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  for (const { x, y } of points.slice(1)) await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
}

/**
 * Swipes over the middle of the board.
 * @param {Page} page Page.
 * @param {number} angle Direction in degrees, 0 right and 90 down.
 */
async function swipe(page, angle) {
  const box = await page.getByTestId('mode-board').boundingBox();
  if (!box) throw new Error('The board is not on screen');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const turn = (angle * Math.PI) / 180;
  await drag(page, [{ x, y }, { x: x + Math.cos(turn) * 70, y: y + Math.sin(turn) * 70 }]);
}

test('the first visit opens the shooter, and the address names it', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/#\/shooter$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bắn 2048');
  await expect(page.getByTestId('board')).toBeVisible();
});

test('the picker opens another mode, and going back returns', async ({ page }) => {
  await open(page, 'classic-4x4', { helped: ['classic-4x4'] });
  await page.getByRole('button', { name: 'Chế độ' }).click();
  const picker = page.getByRole('dialog', { name: 'Chế độ chơi' });
  await expect(picker.getByRole('link').first()).toContainText('Bắn 2048');
  await picker.getByRole('link', { name: 'Lục giác 19 ô' }).first().click();
  await expect(page).toHaveURL(/#\/hex-19$/);
  await expect(page).toHaveTitle('Lục giác 19 ô – 2048');
  await expect(picker).toBeHidden();
  const help = page.getByRole('dialog', { name: 'Lục giác 19 ô' });
  await help.getByRole('button', { name: 'Vào chơi' }).click();
  await expect(help).toBeHidden();

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cổ điển 4×4');
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lục giác 19 ô');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Chế độ' }).click();
  await picker.getByRole('link', { name: 'Lục giác 19 ô' }).first().click();
  await expect(picker).toBeHidden();
  await expect(page).toHaveURL(/#\/hex-19$/);
});

test('the search needs no Vietnamese marks and says when nothing fits', async ({ page }) => {
  await open(page, 'classic-4x4');
  await page.getByRole('button', { name: 'Chế độ' }).click();
  const picker = page.getByRole('dialog', { name: 'Chế độ chơi' });
  const all = await picker.getByRole('link').count();
  expect(all).toBeGreaterThanOrEqual(IDS.length);
  await picker.getByRole('searchbox').fill('LUC giac 19');
  await expect(picker.getByRole('link', { name: 'Lục giác 19 ô' })).toBeVisible();
  await expect(picker.getByRole('link', { name: 'Cổ điển 4×4' })).toHaveCount(0);
  await picker.getByRole('searchbox').press('ArrowDown');
  await expect(picker.getByRole('link').first()).toBeFocused();
  await picker.getByRole('searchbox').fill('xyz');
  await expect(picker.getByText('Không có chế độ nào khớp')).toBeVisible();
  // The first Escape clears the search box, as in every browser.
  await page.keyboard.press('Escape');
  await expect(picker.getByRole('searchbox')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
});

test('the picker jumps to every section that has modes', async ({ page }) => {
  await open(page, 'classic-4x4');
  await page.getByRole('button', { name: 'Chế độ' }).click();
  const picker = page.getByRole('dialog', { name: 'Chế độ chơi' });
  for (const { id, name } of GROUPS) {
    const heading = picker.locator(`h3[data-section="${id}"]`);
    const jump = picker.getByRole('button', { name, exact: true });
    if (!MODES.some(({ group }) => group === id)) {
      await expect(jump).toHaveCount(0);
      continue;
    }
    await jump.click();
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
  }
});

test('a wide window shows every section button of the picker at once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'classic-4x4');
  await page.getByRole('button', { name: 'Chế độ' }).click();
  const jumps = page.getByRole('dialog', { name: 'Chế độ chơi' }).getByRole('navigation').getByRole('button');
  await expect(jumps.last()).toBeInViewport({ ratio: 1 });
  await expect(jumps.first()).toBeInViewport({ ratio: 1 });
});

test('the picker shows records, games in progress and the modes played last', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding({ '0,0': 2 }), best: 1234, recent: ['hex-19', 'gone-mode'] });
  await page.evaluate(() => (location.hash = '#/hex-19'));
  await page.getByRole('button', { name: 'Chế độ' }).click();
  const recent = page.locator('h3[data-section="recent"] + ul').getByRole('link');
  await expect(recent).toHaveCount(2);
  await expect(recent.nth(0)).toContainText('Lục giác 19 ô');
  await expect(recent.nth(0)).toHaveAttribute('aria-current', 'page');
  await expect(recent.nth(1)).toContainText('Đang chơi dở');
  await expect(recent.nth(1)).toContainText('Kỷ lục: 1.234');
});

test('the last mode opens again without an address or with an unknown one', async ({ page }) => {
  await open(page, 'cube-27');
  for (const address of ['/', '/#/no-such-mode']) {
    await page.goto('about:blank');
    await page.goto(address);
    await expect(page).toHaveURL(/#\/cube-27$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Khối lập phương 3×3×3');
  }
});

test('arrow keys slide and merge the tiles', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding({ '1,0': 2, '3,0': 2, '2,3': 8 }) });
  await page.keyboard.press('ArrowLeft');
  await expect(tileIn(page, '0,0')).toHaveAttribute('data-text', '4');
  await expect(tileIn(page, '0,3')).toHaveAttribute('data-text', '8');
  await expect(page.getByTestId('mode-tile')).toHaveCount(3);
  await expect(page.getByTestId('score')).toHaveText('4');
  await expect(page.getByTestId('best')).toHaveText('4');
  await expect(page.getByTestId('summary')).toContainText('Trái. Thành 4. Khối mới: ');
});

test('keys pressed during an animation all count, once each', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('classic-4x4'));
  const game = /** @type {any} */ (sliding({ '0,0': 2, '2,1': 4, '3,3': 8 }));
  await open(page, 'classic-4x4', { game });
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];
  await page.evaluate((keys) => keys.forEach((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key }))), keys);
  const end = keys.reduce(
    (state, key) => mode.play(state, { type: 'dir', dir: key.slice(5).toLowerCase() })?.state ?? state,
    game,
  );
  expect(await saved(page, 'classic-4x4')).toEqual(end);
  for (const { cell, text } of mode.view(end).tiles) await expect(tileIn(page, cell)).toHaveAttribute('data-text', text);
  await expect(page.getByTestId('mode-tile')).toHaveCount(end.tiles.length);
});

test('a swipe that moves nothing changes nothing', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding({ '0,0': 2 }) });
  await swipe(page, 180);
  await expect(page.getByTestId('summary')).toContainText('Không trượt được theo hướng này.');
  expect((await saved(page, 'classic-4x4')).moves).toBe(0);
});

test('a finger swipes once per touch and never scrolls the page', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'needs a touch screen');
  await open(page, 'classic-4x4', { game: sliding({ '1,1': 2 }) });
  const { x, y } = await middle(page, '1,1');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 8; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 3, y: y - step * 15 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(tileIn(page, '1,0')).toHaveAttribute('data-text', '2');
  expect((await saved(page, 'classic-4x4')).moves).toBe(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('six directions take swipes to the nearest angle and have buttons', async ({ page }) => {
  await open(page, 'hex-19', { game: sliding({ '0,0': 2 }) });
  await swipe(page, 310);
  await expect.poll(async () => (await saved(page, 'hex-19')).tiles[0].cell).toBe('2,-2');
  await page.getByRole('button', { name: 'Chéo xuống trái' }).click();
  await expect.poll(async () => (await saved(page, 'hex-19')).moves).toBe(2);
  const [left, high] = await Promise.all(
    ['Trái', 'Chéo lên trái'].map((name) => page.getByRole('button', { name, exact: true }).boundingBox()),
  );
  expect(left?.x).toBeLessThan(Number(high?.x));
  expect(left?.y).toBeGreaterThan(Number(high?.y));
});

test('directions that no swipe gives have buttons and keys', async ({ page }) => {
  await open(page, 'cube-27', { game: sliding({ '1,1,1': 2 }) });
  const extra = modeById('cube-27')?.directions?.filter(({ angle }) => angle === null) ?? [];
  expect(extra).toHaveLength(2);
  await page.getByRole('button', { name: extra[1].label }).click();
  await expect.poll(async () => (await saved(page, 'cube-27')).tiles[0].cell).toBe('1,1,2');
  await page.keyboard.press(extra[0].keys[0]);
  await expect.poll(async () => (await saved(page, 'cube-27')).tiles[0].cell).toBe('1,1,0');
});

test('a reload keeps the game and the record', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding({ '0,0': 4, '1,0': 4 }, { score: 100 }), best: 50 });
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('score')).toHaveText('108');
  const before = await saved(page, 'classic-4x4');
  await page.reload();
  await expect(tileIn(page, '0,0')).toHaveAttribute('data-text', '8');
  await expect(page.getByTestId('score')).toHaveText('108');
  await expect(page.getByTestId('best')).toHaveText('108');
  expect(await saved(page, 'classic-4x4')).toEqual(before);
});

test('a finished game shows its result, also after a reload, and starts again', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding(LAST_MOVE), best: 10 });
  await page.keyboard.press('ArrowLeft');
  const result = page.getByRole('dialog', { name: 'Hết ván!' });
  await expect(result).toBeVisible();
  await expect(result).toContainText('Kỷ lục mới');
  await page.reload();
  await expect(result).toBeVisible();
  await expect(result).toContainText('Kỷ lục mới');
  const again = result.getByRole('button', { name: 'Chơi lại' });
  await expect(again).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(result).toBeHidden();
  await page.keyboard.press('ArrowLeft');
  await expect(result).toBeVisible();
  await again.click();
  await expect(result).toBeHidden();
  await expect(page.getByTestId('mode-tile')).toHaveCount(2);
  await expect(page.getByTestId('score')).toHaveText('0');
  await expect(page.getByTestId('best')).toHaveText('16');
});

test('a game that ended with a win is still won after a reload', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('total-2048'));
  let game = mode.newGame(3);
  /** @type {Action} */
  let action = { type: 'tick' };
  for (let next = game, turn = 0; !next.over; turn += 1) {
    const actions = mode.actions(next);
    [game, action] = [next, actions[(turn * 7) % actions.length]];
    if (turn > 5000) throw new Error('The game does not end');
    next = /** @type {any} */ (mode.play(game, action)).state;
  }
  await open(page, mode.id, { game });
  await perform(page, mode, action);
  const result = page.getByRole('dialog', { name: 'Thắng rồi!' });
  await expect(result).toBeVisible();
  await page.reload();
  await expect(result).toBeVisible();
  await expect(result).toContainText('Bạn đã đạt mục tiêu');
  await page.waitForTimeout(600);
  await result.getByRole('button', { name: 'Chơi lại' }).click();
  await expect(result).toBeHidden();
});

test('a game lost after its goal is no win, also after a reload', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding(LAST_MOVE, { won: true }) });
  await page.keyboard.press('ArrowLeft');
  const result = page.getByRole('dialog', { name: 'Hết ván!' });
  await expect(result).toContainText('Ván này đã đạt mục tiêu');
  await page.reload();
  await expect(result).toContainText('Ván này đã đạt mục tiêu');
});

test('a score equal to the record is not called a new one', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding(LAST_MOVE), best: 16 });
  await page.keyboard.press('ArrowLeft');
  const result = page.getByRole('dialog', { name: 'Hết ván!' });
  await expect(result).toContainText('Kỷ lục');
  await expect(result).not.toContainText('Kỷ lục mới');
});

test('a mode whose first tiles score keeps a record before the goal is reached', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('triangle-25'));
  const game = mode.newGame(7);
  expect(game.score).toBeGreaterThan(0);
  await open(page, mode.id, { game });
  const action = mode.actions(game)[0];
  await perform(page, mode, action);
  await expect(page.getByTestId('best')).toHaveText(String(mode.play(game, action)?.state.score));
});

test('there is no record before anything has scored', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding({ '1,0': 2, '3,3': 2 }) });
  await expect(page.getByTestId('best')).toHaveText('–');
  await page.keyboard.press('ArrowLeft');
  await expect(tileIn(page, '0,0')).toHaveAttribute('data-text', '2');
  await expect(page.getByTestId('best')).toHaveText('–');
  expect(await page.evaluate(() => localStorage.getItem('2048:classic-4x4:best'))).toBeNull();
});

test('a long note stays on one line under a narrow window', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const ceiling = /** @type {Mode} */ (modeById('shooter-ceiling'));
  await open(page, ceiling.id, { game: ceiling.newGame(7) });
  const note = page.getByTestId('mode-note');
  await note.evaluate((element) => {
    element.classList.add('said');
    element.prepend('Không làn nào nhận khối 128. Hãy đổi khối hoặc dùng búa.');
  });
  const box = await note.boundingBox();
  expect(box?.height).toBeLessThan(24);
  expect(Number(box?.y) + Number(box?.height)).toBeLessThanOrEqual(390);
});

test('wide letters keep clear of the edges of their tile', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('fusion'));
  const game = /** @type {any} */ (mode.newGame(7));
  let state = game;
  for (let turn = 0; turn < 900 && !mode.view(state).tiles.some(({ text }) => text === 'Mg24'); turn += 1) {
    const actions = mode.actions(state);
    if (actions.length === 0) break;
    state = mode.play(state, actions[turn % actions.length])?.state;
  }
  await open(page, mode.id, { game: state });
  const share = await page.locator('[data-testid="mode-tile"][data-text="Mg24"]').first().evaluate((tile) => {
    const text = document.createRange();
    text.selectNodeContents(/** @type {Element} */ (tile.querySelector('span')));
    return text.getBoundingClientRect().width / tile.getBoundingClientRect().width;
  });
  expect(share).toBeLessThan(0.87);
});

test('reaching the goal is celebrated without stopping the game', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding({ '0,0': 1024, '1,0': 1024 }) });
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('mode-celebration')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await saved(page, 'classic-4x4')).moves).toBe(2);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the rules open once for each mode, and again on request', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('classic-4x4'));
  await open(page, mode.id, { helped: [] });
  const help = page.getByRole('dialog', { name: mode.name });
  for (const text of [mode.goal, ...mode.rules]) await expect(help).toContainText(text);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  expect(await saved(page, mode.id)).toBe(null);
  await help.getByRole('button', { name: 'Vào chơi' }).click();
  await page.reload();
  await expect(page.getByTestId('mode-board')).toBeVisible();
  await expect(help).toBeHidden();
  await page.getByRole('button', { name: 'Cách chơi' }).click();
  await expect(help).toBeVisible();
});

test('a new game asks first when one is in progress', async ({ page }) => {
  await open(page, 'classic-4x4', { game: sliding({ '0,0': 2 }) });
  const start = page.getByRole('button', { name: 'Ván mới', exact: true });
  const confirm = page.getByRole('dialog', { name: 'Bỏ ván đang chơi?' });
  await start.click();
  await confirm.getByRole('button', { name: 'Chơi tiếp' }).click();
  await expect(page.getByTestId('mode-tile')).toHaveCount(1);
  await start.click();
  await confirm.getByRole('button', { name: 'Bắt đầu ván mới' }).click();
  await expect(page.getByTestId('mode-tile')).toHaveCount(2);
  await start.click();
  await expect(confirm).toBeHidden();
});

test('broken or blocked storage still gives a playable game', async ({ page }) => {
  /** @type {Error[]} */
  const errors = [];
  page.on('pageerror', (error) => errors.push(error));
  await open(page, 'classic-4x4', { game: { ...sliding({ '0,0': 2 }), tiles: [null] } });
  await expect(page.getByTestId('mode-tile')).toHaveCount(2);

  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Vào chơi' }).click();
  for (const key of ['ArrowLeft', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key);
  await expect(page.getByTestId('summary')).not.toBeEmpty();
  await page.getByRole('button', { name: 'Chế độ' }).click();
  await page.getByRole('link', { name: 'Lục giác 19 ô' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lục giác 19 ô');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cổ điển 4×4');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** @type {(page: Page) => Promise<string[]>} Ids of the cells marked as possible choices, sorted. */
const options = (page) => page.locator('[data-option]').evaluateAll((marks) => marks.map((mark) => mark.getAttribute('data-option') ?? '').sort());

/** @type {(cells: string[]) => string[]} */
const sorted = (cells) => [...new Set(cells)].sort();

test('the board marks the cells of a legal pair, then the partners of the first', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('swap-three'));
  const game = mode.newGame(7);
  await open(page, mode.id, { game });
  const pairs = mode.actions(game).flatMap((action) => (action.type === 'cells' ? [action.cells] : []));
  expect(await options(page)).toEqual(sorted(pairs.map(([first]) => first)));

  const [[first]] = pairs;
  const partners = sorted(pairs.flatMap(([a, b]) => (a === first ? b : [])));
  const click = async (/** @type {string} */ cell) => {
    const { x, y } = await middle(page, cell);
    await page.mouse.click(x, y);
  };
  await click(first);
  expect(await options(page)).toEqual(partners);
  await expect(page.getByRole('button', { name: /, chọn được$/ })).toHaveCount(partners.length);

  // A cell far away is a new first choice, not a refused pair.
  const [x, y] = first.split(',').map(Number);
  const far = pairs.map(([a]) => a).find((id) => Math.hypot(Number(id.split(',')[0]) - x, Number(id.split(',')[1]) - y) > 3) ?? '';
  await click(far);
  await expect(page.getByTestId('summary')).toContainText('Đã chọn 1 ô.');
  expect(await options(page)).toEqual(sorted(pairs.flatMap(([a, b]) => (a === far ? b : []))));
  expect(await saved(page, mode.id)).toEqual(game);
  await page.keyboard.press('Escape');
  expect(await options(page)).toEqual(sorted(pairs.map(([a]) => a)));
});

test('the board marks where a path can start and go on, and the targets of a tool', async ({ page }) => {
  const path = /** @type {Mode} */ (modeById('path-equal'));
  const game = path.newGame(7);
  await open(page, path.id, { game });
  const pairs = path.actions(game).flatMap((action) => (action.type === 'cells' ? [action.cells] : []));
  expect(await options(page)).toEqual(sorted(pairs.flat()));
  const { x, y } = await middle(page, pairs[0][0]);
  await page.mouse.click(x, y);
  const next = path.view(game).cells.map(({ id }) => id).filter((id) => path.play(game, { type: 'cells', cells: [pairs[0][0], id] }));
  expect(await options(page)).toEqual(sorted(next));

  const mode = MODES.find((one) => one.view(one.newGame(7)).tools?.some(({ enabled, picks }) => enabled && picks === 1));
  if (!mode) throw new Error('No mode has a tool to try');
  const start = mode.newGame(7);
  const tool = mode.view(start).tools?.find(({ enabled, picks }) => enabled && picks === 1);
  await open(page, mode.id, { game: start });
  if (['dirs', 'columns'].includes(mode.input)) expect(await options(page)).toEqual([]);
  await page.getByRole('button', { name: tool?.label }).click();
  const targets = mode.actions(start).flatMap((action) => (action.type === 'tool' && action.tool === tool?.id ? (action.cells ?? []) : []));
  expect(await options(page)).toEqual(sorted(targets));
});

test('walls and scores that are not points are shown as the mode says', async ({ page }) => {
  for (const mode of MODES) {
    const game = mode.newGame(7);
    const { walls = [] } = mode.view(game);
    if (walls.length === 0 && !mode.scoreName && !mode.scoreText) continue;
    await open(page, mode.id, { game, best: 83 });
    await expect(page.getByTestId('mode-wall'), mode.id).toHaveCount(walls.length);
    if (mode.scoreName) await expect(page.locator('.scores dt').first()).toHaveText(mode.scoreName);
    if (mode.scoreText) await expect(page.getByTestId('best')).toHaveText(mode.scoreText(83));
  }
});

test('a very narrow phone does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  for (const id of ['classic-4x4', 'toolbox']) {
    await open(page, id);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), id).toBe(280);
  }
});

test('a clock waits for the first move and stands still under a dialog and in the background', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('time-rush'));
  await page.clock.install();
  await open(page, mode.id, { game: mode.newGame(7) });
  const time = async () => JSON.stringify(mode.view(await saved(page, mode.id)).stats);
  const start = await time();
  await page.clock.runFor(3000);
  expect(await time()).toBe(start);
  const key = mode.directions?.find(({ id }) => mode.play(mode.newGame(7), { type: 'dir', dir: id }))?.keys[0] ?? '';
  await page.keyboard.press(key);
  await page.clock.runFor(2000);
  const later = await time();
  expect(later).not.toBe(start);

  await page.getByRole('button', { name: 'Cách chơi' }).click();
  await page.clock.runFor(3000);
  expect(await time()).toBe(later);
  await page.getByRole('button', { name: 'Vào chơi' }).click();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(3000);
  expect(await time()).toBe(later);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(1000);
  expect(await time()).not.toBe(later);
});

test('the ticks of a clock do not hurry the animation', async ({ page }) => {
  const mode = /** @type {Mode} */ (modeById('time-rush'));
  await page.clock.install();
  await open(page, mode.id, { game: mode.newGame(7) });
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await page.evaluate(() => {
    const board = /** @type {HTMLElement} */ (document.querySelector('.board'));
    const speeds = /** @type {any} */ (window).speeds = /** @type {string[]} */ ([]);
    new MutationObserver(() => speeds.push(board.style.getPropertyValue('--move'))).observe(board, { attributeFilter: ['style', 'class'] });
  });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await page.clock.runFor(95);
  // The next move waits behind the last one, and ticks wait behind it.
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(1000);
  const speeds = await page.evaluate(() => /** @type {any} */ (window).speeds);
  expect(speeds.length).toBeGreaterThan(0);
  expect(speeds.at(-1)).toBe('110ms');
});

/**
 * Plays an action the way a player does.
 * @param {Page} page Page.
 * @param {Mode} mode Mode.
 * @param {Action} action Action.
 */
async function perform(page, mode, action) {
  if (action.type === 'dir') {
    const direction = mode.directions?.find(({ id }) => id === action.dir);
    if (direction?.angle === null || direction?.angle === undefined) await page.keyboard.press(direction?.keys[0] ?? '');
    else await swipe(page, direction.angle);
  } else if (action.type === 'column') {
    await page.getByRole('button', { name: `Cột ${action.column + 1},` }).press('Enter');
  } else if (action.type === 'cells') {
    const points = await Promise.all(action.cells.map((cell) => middle(page, cell)));
    if (points.length > 1) await drag(page, points);
    else await page.mouse.click(points[0].x, points[0].y);
  }
}

for (const { id: group, name } of GROUPS) {
  const modes = MODES.filter((mode) => mode.group === group);
  if (modes.length === 0) continue;

  test(`every mode in "${name}" fits its page and plays by its rules`, async ({ page }) => {
    test.setTimeout(20_000 + modes.length * 6_000);
    /** @type {string[]} */
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const size = page.viewportSize();
    for (const mode of modes) {
      const game = mode.newGame(7);
      await open(page, mode.id, { game });
      for (const [width, height] of [
        [320, 568],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        const over = await page.evaluate(() => {
          const root = document.documentElement;
          return [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight];
        });
        expect(over, `${mode.id} at ${width} x ${height}`).toEqual([0, 0]);
      }
      if (size) await page.setViewportSize(size);

      const action = mode.actions(game).find(({ type }) => type !== 'tool');
      if (!action) continue;
      const next = mode.play(game, action)?.state;
      await perform(page, mode, action);
      // Time may pass between the action and the check, and only the rules know what it does.
      if (mode.clock) await expect.poll(() => saved(page, mode.id), mode.id).not.toEqual(game);
      else await expect.poll(() => saved(page, mode.id), mode.id).toEqual(next);
    }
    expect(errors).toEqual([]);
  });
}
