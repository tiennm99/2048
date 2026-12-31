import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pictureInfo, publish, readStore } from './play-store.js';

const STORE = join(import.meta.dirname, '../store');
const sha256 = (/** @type {Buffer} */ bytes) => createHash('sha256').update(bytes).digest('hex');

describe('readStore', () => {
  /** @type {string} */
  let root;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'store-'));
    for (const part of ['listing', 'graphics', 'screenshots']) cpSync(join(STORE, part), join(root, part), { recursive: true });
  });
  afterEach(() => rmSync(root, { recursive: true }));

  it('accepts the listing in the repo', () => {
    expect(readStore(root).problems).toEqual([]);
  });

  it('counts characters and not bytes', () => {
    writeFileSync(join(root, 'listing/vi/title.txt'), 'ộ'.repeat(30));
    expect(readStore(root).problems).toEqual([]);
    writeFileSync(join(root, 'listing/vi/title.txt'), 'ộ'.repeat(31));
    expect(readStore(root).problems).toEqual(['listing/vi/title.txt: 31 characters, at most 30']);
  });

  it('names a missing text, a wrong size and a file that is no picture', () => {
    rmSync(join(root, 'listing/en-US/release-notes.txt'));
    cpSync(join(root, 'graphics/feature-graphic.jpg'), join(root, 'graphics/icon-512.png'));
    writeFileSync(join(root, 'screenshots/phone/01-home.jpg'), 'text');
    expect(readStore(root).problems).toEqual([
      'listing/en-US/release-notes.txt: missing',
      'graphics/icon-512.png: 1024×500, must be 512×512',
      'screenshots/phone/01-home.jpg: not a PNG or JPEG',
    ]);
  });
});

it('pictureInfo reads both formats', () => {
  const { pictures } = readStore(STORE).store;
  expect(pictureInfo(pictures.icon[0].bytes)).toMatchObject({ mime: 'image/png', width: 512, height: 512 });
  expect(pictureInfo(pictures.featureGraphic[0].bytes)).toMatchObject({ mime: 'image/jpeg', width: 1024, height: 500 });
});

describe('publish', () => {
  const { store } = readStore(STORE);

  /**
   * Stands in for Google: answers with the live listing and writes the calls down.
   * @param {{ listings: any[], pictures: Record<string, string[]> }} live What Google shows.
   * @param {string} [refuse] Part of the URL that gets HTTP 403.
   * @returns {{ calls: string[], request: any }} The calls and the fetch to use.
   */
  const google = (live, refuse) => {
    /** @type {string[]} */
    const calls = [];
    const request = async (/** @type {string} */ url, /** @type {any} */ { method }) => {
      const path = url.replace(/^.*twopoweleven\//, '').replace('?uploadType=media', '');
      calls.push(`${method} ${path}`);
      const answer = (/** @type {any} */ body, status = 200) => new Response(JSON.stringify(body), { status });
      if (refuse && path.includes(refuse) && method !== 'GET') return answer({ error: 'no permission' }, 403);
      if (path === 'edits') return answer({ id: '7' });
      const [, , , language, type] = path.split('/');
      if (method !== 'GET') return new Response(method === 'DELETE' ? null : '{}', { status: method === 'DELETE' ? 204 : 200 });
      if (type) return answer({ images: (live.pictures[type] ?? []).map((hash) => ({ sha256: hash })) });
      const listing = live.listings.find((one) => one.language === language);
      return listing ? answer(listing) : answer({}, 404);
    };
    return { calls, request };
  };
  const same = () => ({
    listings: structuredClone(store.listings),
    pictures: Object.fromEntries(Object.entries(store.pictures).map(([type, all]) => [type, all.map(({ bytes }) => sha256(bytes))])),
  });
  const changes = (/** @type {string[]} */ calls) => calls.filter((call) => !call.startsWith('GET'));

  it('commits nothing when Google shows the same listing', async () => {
    const { calls, request } = google(same());
    expect(await publish(store, 'token', request)).toEqual([]);
    expect(changes(calls)).toEqual(['POST edits', 'DELETE edits/7']);
  });

  it('sends only what differs, in one edit', async () => {
    const live = same();
    live.listings[1].title = 'Old';
    live.pictures.icon = ['old'];
    const { calls, request } = google(live);
    const { language } = store.listings[1];
    expect(await publish(store, 'token', request)).toEqual([`texts ${language}`, 'icon (1)']);
    expect(changes(calls)).toEqual([
      'POST edits',
      `PATCH edits/7/listings/${language}`,
      'DELETE edits/7/listings/vi/icon',
      'POST edits/7/listings/vi/icon',
      'POST edits/7:commit',
    ]);
  });

  it('adds a language that Google does not have yet', async () => {
    const live = same();
    live.listings = live.listings.filter(({ language }) => language !== 'en-US');
    const { calls, request } = google(live);
    await publish(store, 'token', request);
    expect(calls).toContain('PUT edits/7/listings/en-US');
  });

  it('drops the edit and tells why when Google refuses', async () => {
    const live = same();
    live.pictures.icon = ['old'];
    const { calls, request } = google(live, 'listings/vi/icon');
    await expect(publish(store, 'token', request)).rejects.toThrow(/HTTP 403.*no permission/);
    expect(calls.at(-1)).toBe('DELETE edits/7');
    expect(calls).not.toContain('POST edits/7:commit');
  });
});
