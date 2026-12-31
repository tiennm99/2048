/**
 * Checks and publishes the Google Play listing kept in `store/`.
 *
 *   node scripts/play-store.js check           fails when a text or picture is outside Google's limits
 *   node scripts/play-store.js notes <folder>  writes the release notes as whatsnew-<language> files
 *   node scripts/play-store.js publish         sends what differs from the live listing
 *
 * `publish` needs an OAuth access token with the androidpublisher scope in PLAY_ACCESS_TOKEN.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const PACKAGE = 'com.miti99.twopoweleven';
/** The pictures belong to the default language; Play shows them for the others too. */
const PICTURES_LANGUAGE = 'vi';
const API = 'androidpublisher/v3/applications';
const HOST = 'https://androidpublisher.googleapis.com';

/** File name, field of Google's Listing and the most characters allowed. */
const TEXTS = /** @type {const} */ ([
  ['title.txt', 'title', 30],
  ['short-description.txt', 'shortDescription', 80],
  ['full-description.txt', 'fullDescription', 4000],
]);
const NOTES = 'release-notes.txt';
const NOTES_LIMIT = 500;

/** Where the pictures of each type are, and how many and how large they may be. */
const PICTURES = [
  { type: 'icon', path: 'graphics/icon-512.png', size: [512, 512], maxBytes: 1024 * 1024 },
  { type: 'featureGraphic', path: 'graphics/feature-graphic.jpg', size: [1024, 500], maxBytes: 15 * 1024 * 1024 },
  { type: 'phoneScreenshots', path: 'screenshots/phone', min: 2, max: 8, sides: [320, 3840], maxBytes: 8 * 1024 * 1024 },
  { type: 'sevenInchScreenshots', path: 'screenshots/tablet-7', min: 0, max: 8, sides: [320, 3840], maxBytes: 8 * 1024 * 1024 },
  { type: 'tenInchScreenshots', path: 'screenshots/tablet-10', min: 0, max: 8, sides: [1080, 7680], maxBytes: 8 * 1024 * 1024 },
];

/**
 * @typedef {{ language: string, title: string, shortDescription: string, fullDescription: string }} Listing
 * @typedef {{ name: string, bytes: Buffer, mime: string }} Picture
 * @typedef {{ listings: Listing[], notes: Record<string, string>, pictures: Record<string, Picture[]> }} Store
 */

/**
 * Reads the size of a PNG or JPEG from its header.
 * @param {Buffer} bytes The file.
 * @returns {{ mime: string, width: number, height: number, alpha: boolean } | null} Null when it is neither.
 */
export function pictureInfo(bytes) {
  if (bytes.length > 26 && bytes.readUInt32BE(0) === 0x89504e47) {
    const color = bytes[25];
    return { mime: 'image/png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), alpha: color === 4 || color === 6 };
  }
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return null;
  let at = 2;
  while (at + 9 < bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    // SOF0 to SOF15 hold the size; C4, C8 and CC in that range are other segments.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { mime: 'image/jpeg', width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5), alpha: false };
    }
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

/**
 * Reads the listing and collects everything Google would refuse.
 * @param {string} root The `store` folder.
 * @returns {{ store: Store, problems: string[] }} The listing and its problems.
 */
export function readStore(root) {
  /** @type {string[]} */
  const problems = [];
  /** @type {Store} */
  const store = { listings: [], notes: {}, pictures: {} };

  /**
   * @param {string} path File under the store folder.
   * @param {number} limit Most characters.
   * @returns {string} The text without surrounding blank space.
   */
  const text = (path, limit) => {
    if (!existsSync(join(root, path))) {
      problems.push(`${path}: missing`);
      return '';
    }
    const value = readFileSync(join(root, path), 'utf8').trim();
    const length = [...value].length;
    if (length === 0) problems.push(`${path}: empty`);
    if (length > limit) problems.push(`${path}: ${length} characters, at most ${limit}`);
    return value;
  };

  for (const language of readdirSync(join(root, 'listing')).sort()) {
    const listing = { language, title: '', shortDescription: '', fullDescription: '' };
    for (const [file, field, limit] of TEXTS) listing[field] = text(`listing/${language}/${file}`, limit);
    store.listings.push(listing);
    store.notes[language] = text(`listing/${language}/${NOTES}`, NOTES_LIMIT);
  }

  for (const { type, path, size, sides, min = 1, max = 1, maxBytes } of PICTURES) {
    const names = size
      ? [path]
      : existsSync(join(root, path))
        ? readdirSync(join(root, path)).sort().map((name) => `${path}/${name}`)
        : [];
    if (names.length < min || names.length > max) problems.push(`${path}: ${names.length} pictures, must be ${min} to ${max}`);
    store.pictures[type] = [];
    for (const name of names) {
      if (!existsSync(join(root, name))) {
        problems.push(`${name}: missing`);
        continue;
      }
      const bytes = readFileSync(join(root, name));
      const info = pictureInfo(bytes);
      if (!info) {
        problems.push(`${name}: not a PNG or JPEG`);
        continue;
      }
      const { width, height } = info;
      if (bytes.length > maxBytes) problems.push(`${name}: ${bytes.length} bytes, at most ${maxBytes}`);
      if (size && (width !== size[0] || height !== size[1])) problems.push(`${name}: ${width}×${height}, must be ${size.join('×')}`);
      if (sides) {
        const [short, long] = [Math.min(width, height), Math.max(width, height)];
        if (short < sides[0] || long > sides[1]) problems.push(`${name}: ${width}×${height}, sides must be ${sides.join(' to ')}`);
        if (long > short * 2) problems.push(`${name}: ${width}×${height}, the long side is over twice the short one`);
      }
      if (info.alpha && type !== 'icon') problems.push(`${name}: must not have transparency`);
      store.pictures[type].push({ name, bytes, mime: info.mime });
    }
  }
  return { store, problems };
}

/**
 * Sends the texts and pictures that differ from the live listing, all in one edit.
 * @param {Store} store The listing.
 * @param {string} token OAuth access token.
 * @param {typeof fetch} [request] Replaces fetch in tests.
 * @returns {Promise<string[]>} What was sent; empty when the live listing was already the same.
 */
export async function publish(store, token, request = fetch) {
  /**
   * @param {string} method HTTP method.
   * @param {string} path Path after the app's own, or a full one for uploads.
   * @param {{ json?: object, picture?: Picture }} [body] What to send.
   * @returns {Promise<any>} The answer, null when there is none or for a missing resource.
   */
  const call = async (method, path, { json, picture } = {}) => {
    const url = picture
      ? `${HOST}/upload/${API}/${PACKAGE}/${path}?uploadType=media`
      : `${HOST}/${API}/${PACKAGE}/${path}`;
    const type = picture ? picture.mime : json ? 'application/json' : undefined;
    const response = await request(url, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(type && { 'content-type': type }) },
      body: picture ? new Uint8Array(picture.bytes) : json && JSON.stringify(json),
    });
    if (method === 'GET' && response.status === 404) return null;
    const answer = await response.text();
    if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${answer}`);
    return answer ? JSON.parse(answer) : null;
  };

  const edit = `edits/${(await call('POST', 'edits', { json: {} })).id}`;
  /** @type {string[]} */
  const sent = [];
  try {
    for (const listing of store.listings) {
      const path = `${edit}/listings/${listing.language}`;
      const live = await call('GET', path);
      if (live && TEXTS.every(([, field]) => (live[field] ?? '').trim() === listing[field])) continue;
      // A patch keeps what is not in the repo, such as a video; a new language has nothing to keep.
      await call(live ? 'PATCH' : 'PUT', path, { json: listing });
      sent.push(`texts ${listing.language}`);
    }
    for (const [type, pictures] of Object.entries(store.pictures)) {
      const path = `${edit}/listings/${PICTURES_LANGUAGE}/${type}`;
      const live = ((await call('GET', path))?.images ?? []).map((/** @type {{ sha256: string }} */ image) => image.sha256);
      const local = pictures.map(({ bytes }) => createHash('sha256').update(bytes).digest('hex'));
      if (live.join() === local.join()) continue;
      await call('DELETE', path);
      for (const picture of pictures) await call('POST', path, { picture });
      sent.push(`${type} (${pictures.length})`);
    }
    if (sent.length > 0) await call('POST', `${edit}:commit`);
    else await call('DELETE', edit);
  } catch (error) {
    // An edit left open does no harm, so its removal must not hide the real error.
    await call('DELETE', edit).catch(() => {});
    throw error;
  }
  return sent;
}

/**
 * @param {string[]} args Command line.
 * @returns {Promise<void>}
 */
async function main([command, folder]) {
  const { store, problems } = readStore(fileURLToPath(new URL('../store', import.meta.url)));
  if (!['check', 'notes', 'publish'].includes(command) || (command === 'notes' && !folder)) {
    throw new Error('usage: play-store.js check | notes <folder> | publish');
  }
  if (problems.length > 0) throw new Error(`The store listing has problems:\n${problems.join('\n')}`);
  if (command === 'notes') {
    mkdirSync(folder, { recursive: true });
    for (const [language, notes] of Object.entries(store.notes)) writeFileSync(join(folder, `whatsnew-${language}`), notes);
  }
  if (command === 'publish') {
    const token = process.env.PLAY_ACCESS_TOKEN;
    if (!token) throw new Error('PLAY_ACCESS_TOKEN is not set');
    const sent = await publish(store, token);
    console.log(sent.length > 0 ? `Sent to Google Play: ${sent.join(', ')}` : 'Google Play already shows this listing.');
    return;
  }
  console.log('The store listing is within the limits.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
