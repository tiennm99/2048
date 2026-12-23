import { expect, test } from '@playwright/test';

const KEYS = { game: '2048-shooter:game', best: '2048-shooter:best', settings: '2048-shooter:settings' };
const FULL = [2, 4, 8, 16, 32, 64, 2];
/** One cell is free. An 8 fills it under a 16, and a 32 after that matches no lowest block. */
const LAST_SHOT = {
  lanes: [
    [2, 4, 8, 16, 32, 64, 2],
    [4, 8, 16, 32, 64, 2, 4],
    [8, 16, 32, 64, 2, 4, 8],
    [16, 32, 64, 2, 4, 8, 16],
    [32, 64, 2, 4, 8, 16],
  ],
  current: 8,
  next: 32,
};
const FINAL = LAST_SHOT.lanes.with(4, [32, 64, 2, 4, 8, 16, 8]);

/**
 * Opens the game on an exact board. Without lanes, storage is left as it is. The largest block is null
 * for a game saved before it was kept.
 * @param {import('@playwright/test').Page} page Page.
 * @param {{ lanes?: number[][], current?: number, next?: number, score?: number, over?: boolean, best?: number, largest?: number | null }} [setup] Board.
 */
async function open(
  page,
  { lanes, current = 4, next = 8, score = 0, over = false, best = 0, largest = Math.max(0, ...(lanes ?? []).flat()) } = {},
) {
  const game = lanes && {
    lanes: lanes.map((blocks, lane) => blocks.map((value, row) => ({ id: 10 + lane * 10 + row, value }))),
    current: { id: 1, value: current },
    next: { id: 2, value: next },
    best: largest ?? undefined,
    score,
    rng: 7,
    nextId: 100,
    over,
  };
  await page.goto('/');
  await page.evaluate(
    ({ keys, game, best }) => {
      localStorage.setItem(keys.settings, JSON.stringify({ sound: false, seenHelp: true }));
      localStorage.setItem(keys.best, JSON.stringify(best));
      if (game) localStorage.setItem(keys.game, JSON.stringify(game));
    },
    { keys: KEYS, game, best },
  );
  await page.reload();
  await expect(page.getByTestId('board')).toBeVisible();
}

/**
 * Reads the blocks on screen, lane by lane from the top.
 * @param {import('@playwright/test').Page} page Page.
 * @returns {Promise<string>} The board as JSON, or 'busy' while a shot plays out.
 */
function shownBoard(page) {
  return page.getByTestId('board').evaluate((board) => {
    if (board.dataset.busy !== 'false') return 'busy';
    /** @type {number[][]} */
    const lanes = [[], [], [], [], []];
    for (const tile of /** @type {NodeListOf<HTMLElement>} */ (board.querySelectorAll('[data-testid="tile"]'))) {
      lanes[Number(tile.dataset.lane)][Number(tile.dataset.row)] = Number(tile.dataset.value);
    }
    return JSON.stringify(lanes);
  });
}

/**
 * Waits for the screen to settle on a board, and checks that the same board is saved.
 * @param {import('@playwright/test').Page} page Page.
 * @param {number[][]} lanes Expected values.
 */
async function expectBoard(page, lanes) {
  await expect.poll(() => shownBoard(page)).toBe(JSON.stringify(lanes));
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEYS.game);
  expect(saved.lanes.map((/** @type {any[]} */ lane) => lane.map(({ value }) => value))).toEqual(lanes);
}

/**
 * Presses and releases on a lane with the device's own pointer.
 * @param {import('@playwright/test').Page} page Page.
 * @param {number} lane Lane number from 1.
 * @param {boolean} hasTouch Whether to tap instead of click.
 */
async function shootAt(page, lane, hasTouch) {
  const box = await page.getByRole('button', { name: `Làn ${lane}` }).boundingBox();
  if (!box) throw new Error(`Lane ${lane} is not on screen`);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

test('the first visit explains the game once, over a playable board', async ({ page }) => {
  await page.goto('/');
  const help = page.getByRole('dialog', { name: 'Cách chơi' });
  await expect(help).toBeVisible();
  await page.keyboard.press('3');
  await expectBoard(page, [[], [], [], [], []]);
  await help.getByRole('button', { name: 'Vào chơi' }).click();
  await expect(help).toBeHidden();
  await expect(page.getByTestId('current')).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId('board')).toBeVisible();
  await expect(help).toBeHidden();
});

test('one tap shoots the current block up the lane', async ({ page, hasTouch }) => {
  await open(page, { lanes: [[], [4], [], [], []], current: 8, next: 16 });
  await shootAt(page, 2, hasTouch);
  await expectBoard(page, [[], [4, 8], [], [], []]);
  await expect(page.getByTestId('score')).toHaveText('0');
  await expect(page.getByTestId('current')).toHaveAttribute('data-value', '16');
});

test('dragging aims, and releasing outside the board cancels', async ({ page }) => {
  await open(page, { lanes: [[2], [], [], [], []], current: 8 });
  const first = await page.getByRole('button', { name: 'Làn 1' }).boundingBox();
  const last = await page.getByRole('button', { name: 'Làn 5' }).boundingBox();
  if (!first || !last) throw new Error('Lanes are not on screen');
  const y = last.y + last.height - 5;
  await page.mouse.move(first.x + 5, y);
  await page.mouse.down();
  await expect(page.getByTestId('ghost')).toHaveAttribute('data-row', '1');
  await page.mouse.move(last.x + 5, y);
  await expect(page.getByTestId('current')).toHaveAttribute('data-lane', '4');
  await expect(page.getByTestId('ghost')).toHaveAttribute('data-row', '0');
  await page.mouse.move(last.x + 5, 1);
  await expect(page.getByTestId('ghost')).toHaveCount(0);
  await page.mouse.up();
  await expectBoard(page, [[2], [], [], [], []]);
  await page.mouse.move(first.x + 5, y);
  await page.mouse.down();
  await page.mouse.move(last.x + 5, y);
  await page.mouse.up();
  await expectBoard(page, [[2], [], [], [], [8]]);
});

test('the keyboard aims, shoots once per press and shoots straight up a lane', async ({ page }) => {
  await open(page, { lanes: [[], [], [], [], []], current: 8, next: 16 });
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('current')).toHaveAttribute('data-lane', '1');
  await page.keyboard.press('Space');
  await expectBoard(page, [[], [8], [], [], []]);
  await page.keyboard.press('5');
  await expectBoard(page, [[], [8], [], [], [16]]);
  const spawned = Number(await page.getByTestId('current').getAttribute('data-value'));
  await page.getByRole('button', { name: 'Làn 1' }).focus();
  await page.keyboard.press('Enter');
  // 8 and the new block share row 1, so an equal value merges there.
  await expectBoard(page, spawned === 8 ? [[16], [], [], [], [16]] : [[spawned], [8], [], [], [16]]);
});

test('Enter on a focused button presses it without shooting', async ({ page }) => {
  await open(page, { lanes: [[2], [], [], [], []] });
  const sound = page.getByRole('button', { name: 'Âm thanh' });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.focus();
  await page.keyboard.press('Enter');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expectBoard(page, [[2], [], [], [], []]);
});

test('x2: one equal neighbour doubles the block', async ({ page, hasTouch }) => {
  await open(page, { lanes: [[], [], [16, 4], [], []], current: 4 });
  await shootAt(page, 3, hasTouch);
  await expectBoard(page, [[], [], [16, 8], [], []]);
  await expect(page.getByTestId('score')).toHaveText('8');
  await expect(page.getByTestId('best')).toHaveText('8');
});

test('x4: two equal neighbours merge at once and the lanes close up', async ({ page, hasTouch }) => {
  await open(page, { lanes: [[], [16, 2, 128], [64], [32, 2], []], current: 2, score: 1000, best: 5000 });
  await shootAt(page, 3, hasTouch);
  await expectBoard(page, [[], [16, 128], [64, 8], [32], []]);
  await expect(page.getByTestId('score')).toHaveText('1.008');
  await expect(page.getByTestId('best')).toHaveText('5.000');
  await expect(page.getByTestId('combo')).toHaveCount(0);
});

test('a chain shows a combo and is summed up for screen readers', async ({ page }) => {
  await open(page, { lanes: [[], [16, 4], [4], [], []], current: 4 });
  await page.keyboard.press('3');
  await expect(page.getByTestId('combo')).toHaveText('Liên hoàn 2');
  await expectBoard(page, [[], [], [32], [], []]);
  await expect(page.getByTestId('score')).toHaveText('48');
  await expect(page.getByTestId('summary')).toContainText('Gộp 2 lần thành 16, 32. Thêm 48 điểm.');
});

test('a lane chosen during the animation is shot right after it', async ({ page }) => {
  await open(page, { lanes: [[], [], [32, 16, 8, 4], [], []], current: 4, next: 2 });
  await page.evaluate(() => {
    for (const key of ['3', '1']) window.dispatchEvent(new KeyboardEvent('keydown', { key }));
  });
  await expectBoard(page, [[2], [], [64], [], []]);
});

test('a full lane takes a matching block and refuses any other', async ({ page, hasTouch }) => {
  await open(page, { lanes: [[], [], FULL, [], []], current: 4, next: 2 });
  await shootAt(page, 3, hasTouch);
  await expect(page.getByTestId('summary')).toContainText('Làn 3 đã đầy, không nhận khối 4.');
  await expectBoard(page, [[], [], FULL, [], []]);
  await expect(page.getByTestId('current')).toHaveAttribute('data-value', '4');

  await shootAt(page, 1, hasTouch);
  await expectBoard(page, [[4], [], FULL, [], []]);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('ghost')).toHaveAttribute('data-row', '7');
  await shootAt(page, 3, hasTouch);
  await expectBoard(page, [[4], [], [2, 4, 8, 16, 32, 64, 4], [], []]);
  await expect(page.getByTestId('score')).toHaveText('4');
});

test('reaching 2048 is celebrated and play goes on', async ({ page }) => {
  await open(page, { lanes: [[], [], [1024], [], []], current: 4 });
  await expect(page.getByTestId('celebration')).toHaveCount(0);
  await open(page, { lanes: [[], [], [1024, 512, 256, 128, 64, 32], [], []], current: 32, next: 2 });
  await page.keyboard.press('3');
  await expect(page.getByTestId('celebration')).toBeVisible();
  await page.keyboard.press('1');
  // The 2 that was waiting has become a 4, the smallest block still in play.
  await expectBoard(page, [[4], [], [2048], [], []]);
});

test('making 2048 clears the small blocks away and says so', async ({ page }) => {
  await open(page, { lanes: [[16], [2, 16], [1024, 512, 256, 128, 64, 32], [], []], current: 32, next: 2 });
  // The effect is too short to be polled for, so the page notes the blocks that show it.
  await page.getByTestId('board').evaluate((board) => {
    new MutationObserver(() => {
      const leaving = [...board.querySelectorAll('.retired')].map((tile) => /** @type {HTMLElement} */ (tile).dataset.value);
      if (leaving.length > 0) document.documentElement.dataset.leaving = leaving.join();
    }).observe(board, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.keyboard.press('3');
  await expect(page.locator('html')).toHaveAttribute('data-leaving', '2');
  await expect(page.getByTestId('current')).toHaveAttribute('data-value', '4');
  await expectBoard(page, [[32], [], [2048], [], []]);
  await expect(page.getByTestId('score')).toHaveText('4.064');
  await expect(page.getByTestId('summary')).toContainText('Bạn đã tạo được khối 2048! Mọi khối nhỏ hơn 4 rời cuộc chơi.');
  expect(Number(await page.getByTestId('next').getAttribute('data-value'))).toBeGreaterThanOrEqual(4);
});

test('a game saved before small blocks left the board is played on, and the record stays', async ({ page }) => {
  const lanes = [[16], [2, 16], [4096], [4], []];
  await open(page, { lanes, current: 2, next: 32, score: 500, best: 90000, largest: null });
  await expectBoard(page, [[32], [], [4096], [], []]);
  await expect(page.getByTestId('score')).toHaveText('532');
  await expect(page.getByTestId('best')).toHaveText('90.000');
  await expect(page.getByTestId('current')).toHaveAttribute('data-value', '8');
  await page.keyboard.press('5');
  await expectBoard(page, [[32], [], [4096], [], [8]]);
});

test('a finished game goes on when an update frees a lane, and stays finished when it does not', async ({ page }) => {
  const over = page.getByRole('dialog', { name: 'Hết lượt!' });
  const saved = { current: 32, next: 8, score: 500, best: 900, over: true, largest: null };
  await open(page, { ...saved, lanes: FINAL });
  await expect(over).toBeVisible();
  await expect(over).toContainText('900');

  await open(page, { ...saved, lanes: FINAL.with(4, [32, 64, 2, 4, 8, 16, 2048]) });
  await expect(over).toBeHidden();
  await expect(page.getByTestId('over')).toHaveCount(0);
  const before = await shownBoard(page);
  expect(before).not.toContain('[2,');
  await page.keyboard.press('1');
  await expect.poll(() => shownBoard(page)).not.toBe(before);
  await expect(page.getByTestId('summary')).toContainText('Bắn 32 vào làn 1.');
});

test('a broken game is dropped, while the record and settings stay', async ({ page }) => {
  await open(page, { lanes: [[4], [], [], [], []], score: 100, best: 90000 });
  await page.evaluate((key) => {
    const game = JSON.parse(localStorage.getItem(key) ?? '');
    game.lanes[0][0].value = 3;
    localStorage.setItem(key, JSON.stringify(game));
  }, KEYS.game);
  await page.reload();
  await expectBoard(page, [[], [], [], [], []]);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('score')).toHaveText('0');
  await expect(page.getByTestId('best')).toHaveText('90.000');
  await expect(page.getByRole('button', { name: 'Âm thanh' })).toHaveAttribute('aria-pressed', 'false');
});

test('a reload keeps the game', async ({ page }) => {
  await open(page, { lanes: [[4], [], [], [], []], current: 4, next: 32, score: 100 });
  await page.keyboard.press('1');
  await expectBoard(page, [[8], [], [], [], []]);
  const next = await page.getByTestId('next').getAttribute('data-value');
  await page.reload();
  await expectBoard(page, [[8], [], [], [], []]);
  await expect(page.getByTestId('score')).toHaveText('108');
  await expect(page.getByTestId('best')).toHaveText('108');
  await expect(page.getByTestId('current')).toHaveAttribute('data-value', '32');
  await expect(page.getByTestId('next')).toHaveAttribute('data-value', String(next));
});

test('broken or blocked storage still gives a playable game', async ({ page }) => {
  /** @type {Error[]} */
  const errors = [];
  page.on('pageerror', (error) => errors.push(error));
  await open(page);
  await page.evaluate((keys) => {
    localStorage.setItem(keys.game, '{"lanes":[[],');
    localStorage.setItem(keys.best, '"many"');
  }, KEYS);
  await page.reload();
  await expectBoard(page, [[], [], [], [], []]);
  await expect(page.getByTestId('best')).toHaveText('0');

  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Vào chơi' }).click();
  await page.keyboard.press('1');
  await expect(page.getByTestId('tile')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a new game asks first when one is in progress', async ({ page }) => {
  await open(page, { lanes: [[2], [], [], [], []], score: 40, best: 90 });
  const start = page.getByRole('button', { name: 'Ván mới', exact: true });
  const confirm = page.getByRole('dialog', { name: 'Bỏ ván đang chơi?' });
  await start.click();
  await confirm.getByRole('button', { name: 'Chơi tiếp' }).click();
  await expect(confirm).toBeHidden();
  await expectBoard(page, [[2], [], [], [], []]);

  await start.click();
  await confirm.getByRole('button', { name: 'Bắt đầu ván mới' }).click();
  await expect(confirm).toBeHidden();
  await expectBoard(page, [[], [], [], [], []]);
  await expect(page.getByTestId('score')).toHaveText('0');
  await expect(page.getByTestId('best')).toHaveText('90');

  await start.click();
  await expect(confirm).toBeHidden();
});

test('game over shows the result, also after a reload, and starts again', async ({ page }) => {
  const over = page.getByRole('dialog', { name: 'Hết lượt!' });
  await open(page, { ...LAST_SHOT, score: 500, best: 400 });
  await expect(over).toBeHidden();
  await page.keyboard.press('5');
  await expect(over).toBeVisible();
  await expect(over).toContainText('Kỷ lục mới');
  await expect(over.getByRole('img', { name: '64' })).toBeVisible();

  await page.reload();
  await expect(over).toBeVisible();
  await over.getByRole('button', { name: 'Chơi lại' }).click();
  await expect(over).toBeHidden();
  await expectBoard(page, [[], [], [], [], []]);
  await expect(page.getByTestId('score')).toHaveText('0');
  await expect(page.getByTestId('best')).toHaveText('500');
  await expect(page.locator('.lane:focus')).toHaveCount(1);
});

test('after a replay the board has the focus, whatever had it before', async ({ page }) => {
  await open(page, LAST_SHOT);
  await page.getByRole('button', { name: 'Âm thanh' }).focus();
  await page.keyboard.press('5');
  await page.getByRole('button', { name: 'Chơi lại' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.lane:focus')).toHaveCount(1);
});

for (const key of ['Space', 'Enter']) {
  test(`${key} pressed on after the last shot does not start a new game`, async ({ page }) => {
    const over = page.getByRole('dialog', { name: 'Hết lượt!' });
    const replay = over.getByRole('button', { name: 'Chơi lại' });
    await open(page, LAST_SHOT);
    await page.keyboard.press('5');
    for (let press = 0; press < 5; press += 1) {
      await page.keyboard.press(key);
      await page.waitForTimeout(150);
    }
    await expect(over).toBeVisible();
    await page.keyboard.press(key);
    await expect(over).toBeVisible();
    await expectBoard(page, FINAL);
    await expect(replay).toBeFocused();
    await page.keyboard.press(key);
    await expectBoard(page, [[], [], [], [], []]);
  });

  test(`${key} held through the last shot does not start a new game`, async ({ page }) => {
    await open(page, LAST_SHOT);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.down(key);
    await expect(page.getByRole('button', { name: 'Chơi lại' })).toBeFocused();
    // Pressing a key that is already down sends a repeat, as holding it does.
    await page.keyboard.down(key);
    await page.keyboard.up(key);
    await expect(page.getByRole('dialog', { name: 'Hết lượt!' })).toBeVisible();
    await expectBoard(page, FINAL);
  });
}

test('taps that go on after the last shot leave its result alone', async ({ page, hasTouch }) => {
  await open(page, LAST_SHOT);
  const box = await page.getByRole('button', { name: 'Làn 5' }).boundingBox();
  if (!box) throw new Error('Lane 5 is not on screen');
  /** @param {number} height Part of the board height to press at. */
  const press = async (height) => {
    const [x, y] = [box.x + box.width / 2, box.y + box.height * height];
    if (hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  };
  const over = page.getByRole('dialog', { name: 'Hết lượt!' });
  await press(0.6);
  await expect(page.getByTestId('over')).toBeVisible();
  for (const height of [0.6, 0.65, 0.9]) await press(height);
  await expect(over).toBeVisible();
  for (const height of [0.6, 0.65, 0.9]) await press(height);
  await expect(over).toBeVisible();
  await expectBoard(page, FINAL);

  await expect(over.getByRole('button', { name: 'Chơi lại' })).toBeFocused();
  for (const height of [0.05, 0.6, 0.65, 0.9]) {
    await page.keyboard.press('Escape');
    await expect(over).toBeHidden();
    await expect(page.getByTestId('over')).toBeVisible();
    await press(height);
    await expect(over.getByRole('button', { name: 'Chơi lại' })).toBeFocused();
  }
  await expectBoard(page, FINAL);
});

test('aiming on while a shot waits its turn is kept', async ({ page }) => {
  await open(page, { lanes: [[], [], [32, 16, 8, 4], [], []], current: 4, next: 2 });
  for (const key of ['Space', 'Space', 'ArrowRight']) await page.keyboard.press(key);
  await expectBoard(page, [[], [], [64, 2], [], []]);
  await expect(page.getByTestId('current')).toHaveAttribute('data-lane', '3');
});

/** Replaces Web Audio before the page loads, and lists the frequency of every note in `window.notes`. */
function recordNotes() {
  const notes = /** @type {number[]} */ ([]);
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (/** @type {object} */ extra) => ({ connect: (/** @type {unknown} */ to) => to, ...extra });
  const audio = class {
    state = 'running';
    currentTime = 0;
    destination = {};
    createGain = () => node({ gain: param() });
    createOscillator() {
      const frequency = { ...param(), setValueAtTime: (/** @type {number} */ hz) => notes.push(hz) };
      return node({ frequency, start() {}, stop() {} });
    }
  };
  Object.assign(window, { notes, AudioContext: audio });
}

test('leaving for another mode stops the shot that plays out, and coming back finds it settled', async ({ page }) => {
  await page.addInitScript(recordNotes);
  await open(page, { lanes: [[], [], [1024, 512, 256, 128, 64, 32], [], []], current: 32, next: 2 });
  await page.getByRole('button', { name: 'Âm thanh' }).click();
  const countNotes = () => page.evaluate(() => /** @type {any} */ (window).notes.length);
  await page.keyboard.press('3');
  // The second shot waits for the first, and must not be made on a screen that is gone.
  await page.keyboard.press('1');
  await page.evaluate(() => (location.hash = '#/hex-19'));
  await expect(page.getByTestId('board')).toHaveCount(0);
  const heard = await countNotes();
  expect(heard).toBeGreaterThan(0);
  // Longer than the whole chain and its celebration take.
  await page.waitForTimeout(1800);
  expect(await countNotes()).toBe(heard);

  await page.goBack();
  await expectBoard(page, [[], [], [2048], [], []]);
  await expect(page.getByTestId('score')).toHaveText('4.032');
  await expect(page.getByTestId('best')).toHaveText('4.032');
  await expect(page.getByTestId('current')).toHaveAttribute('data-value', '4');
});

test('a refused shot that waited its turn does not hide the result of the one before', async ({ page }) => {
  await open(page, { lanes: [[], [], FULL, [], []], current: 2, next: 16 });
  await page.evaluate(() => {
    for (const key of ['3', '3']) window.dispatchEvent(new KeyboardEvent('keydown', { key }));
  });
  const summary = page.getByTestId('summary');
  await expect(summary).toContainText('Làn 3 đã đầy, không nhận khối 16.');
  await expect(summary).toContainText('Gộp 1 lần thành 4. Thêm 4 điểm.');
  await expectBoard(page, [[], [], [2, 4, 8, 16, 32, 64, 4], [], []]);
});

test('a new game started during a chain keeps the whole record', async ({ page }) => {
  await open(page, { lanes: [[], [], [1024, 512, 256, 128, 64, 32, 16], [], []], current: 16 });
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
    for (const name of ['Ván mới', 'Bắt đầu ván mới']) {
      const buttons = [...document.querySelectorAll('button')];
      buttons.find((button) => (button.ariaLabel ?? button.textContent) === name)?.click();
    }
  });
  await expectBoard(page, [[], [], [], [], []]);
  await expect(page.getByTestId('best')).toHaveText('4.064');
});

test('each of two overlapping touches shoots its own lane', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'needs a touch screen');
  await open(page, { lanes: [[], [], [], [], []], current: 4, next: 8 });
  const cdp = await page.context().newCDPSession(page);
  /**
   * @param {'touchStart' | 'touchEnd'} type Event.
   * @param {number[]} lanes Lanes touched, or lanes let go of; none lets go of all.
   */
  const touch = async (type, lanes) => {
    const touchPoints = [];
    for (const id of lanes) {
      const box = await page.getByRole('button', { name: `Làn ${id}` }).boundingBox();
      if (box) touchPoints.push({ id, x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
  await touch('touchStart', [1]);
  await touch('touchStart', [1, 4]);
  await touch('touchEnd', [4]);
  await expectBoard(page, [[], [], [], [4], []]);
  await expect(page.getByTestId('current')).toHaveAttribute('data-lane', '0');
  await touch('touchEnd', []);
  await expectBoard(page, [[8], [], [], [4], []]);

  await open(page, { lanes: [[], [], [], [], []], current: 4, next: 8 });
  await touch('touchStart', [1]);
  await touch('touchStart', [1, 4]);
  await touch('touchEnd', [1]);
  await expectBoard(page, [[4], [], [], [], []]);
  await touch('touchEnd', []);
  await expectBoard(page, [[4], [], [], [8], []]);
});

test('the help fits phone screens without scrolling', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the keyboard help adds lines elsewhere');
  await page.goto('/');
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    const hidden = await page.locator('dialog[open] .body').evaluate((body) => body.scrollHeight - body.clientHeight);
    expect(hidden, `${width} x ${height}`).toBe(0);
  }
});

test('a high browser zoom scrolls the page instead of shrinking the board away', async ({ page }) => {
  for (const [width, height] of [
    [320, 256],
    [320, 200],
    [427, 267],
  ]) {
    await page.setViewportSize({ width, height });
    await open(page, { lanes: [[], [4], [], [], []] });
    const lane = await page.getByRole('button', { name: 'Làn 1' }).boundingBox();
    expect(lane?.width).toBeGreaterThanOrEqual(36);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const name of ['Ván mới', 'Cách chơi', 'Âm thanh']) {
      const box = await page.getByRole('button', { name }).boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  }
});

/**
 * Runs in the page: measures how far it overflows, and lists the texts that do not fit their boxes
 * and the scores too small to read.
 * @returns {{ x: number, y: number, clipped: (string | null)[], tiny: string[] }} Overflow.
 */
function measureOverflow() {
  const root = document.documentElement;
  // The shutters are boxes only on wide screens; elsewhere they are not laid out at all.
  const inShutters = [...document.querySelectorAll('.shutter > *')].filter(
    (element) => element.parentElement?.offsetWidth && element.getClientRects().length > 0,
  );
  const clipped = [...document.querySelectorAll('.face span, .scores dd, .tool'), ...inShutters].filter((element) => {
    const inner = element.getBoundingClientRect();
    const outer = /** @type {Element} */ (element.parentElement).getBoundingClientRect();
    return (
      inner.left < outer.left - 0.5 ||
      inner.right > outer.right + 0.5 ||
      inner.bottom > outer.bottom + 0.5 ||
      element.scrollWidth > element.clientWidth + 1
    );
  });
  return {
    x: root.scrollWidth - root.clientWidth,
    y: root.scrollHeight - root.clientHeight,
    clipped: clipped.map((element) => element.textContent),
    tiny: [...document.querySelectorAll('.scores dd span')]
      .map((element) => getComputedStyle(element).fontSize)
      .filter((size) => Number.parseFloat(size) < 9),
  };
}

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [667, 375],
  [568, 320],
  [640, 280],
  [600, 600],
  [1280, 800],
]) {
  test(`fits ${width} x ${height} without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, {
      lanes: [[16384, 1024], [2048], FULL.map((value) => value * 16), [128], []],
      current: 64,
      next: 128,
      score: 12345678,
      best: 123456789,
    });
    const lane = await page.getByRole('button', { name: 'Làn 1' }).boundingBox();
    expect(lane?.width).toBeGreaterThanOrEqual(43);
    expect(await page.evaluate(measureOverflow)).toEqual({ x: 0, y: 0, clipped: [], tiny: [] });
    // System fonts differ in width; DejaVu Sans is about as wide as they get.
    await page.addStyleTag({ content: ":root { font-family: 'DejaVu Sans', Verdana, sans-serif !important; }" });
    expect(await page.evaluate(measureOverflow)).toEqual({ x: 0, y: 0, clipped: [], tiny: [] });
    await expect(page.getByRole('link', { name: 'miti99' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('next')).toBeInViewport({ ratio: 1 });
  });
}
