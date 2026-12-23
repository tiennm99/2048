import { describe, expect, it } from 'vitest';
import { tileLook, tileText } from './tile-colors.js';

const VALUES = Array.from({ length: 16 }, (_, index) => 2 ** (index + 1));

/**
 * @param {string} hex Colour as #rrggbb.
 * @returns {number} WCAG relative luminance.
 */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * @param {string} a First colour.
 * @param {string} b Second colour.
 * @returns {number} WCAG contrast ratio.
 */
function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe('tile looks', () => {
  it.each(VALUES)('keeps the number readable on %i, motif included', (value) => {
    const { tile, motif, ink } = tileLook(value);
    expect(contrast(ink, tile)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, motif)).toBeGreaterThanOrEqual(4.5);
  });

  it('gives every value up to 65536 its own colour', () => {
    expect(new Set(VALUES.map((value) => tileLook(value).tile)).size).toBe(VALUES.length);
  });
});

describe('tile text', () => {
  it('shortens only from 16384 up and never exceeds four characters', () => {
    expect([2048, 8192, 16384, 524288, 2 ** 20, 2 ** 30].map(tileText)).toEqual(['2048', '8192', '16K', '512K', '1M', '1G']);
    for (let power = 1; power <= 52; power += 1) expect(tileText(2 ** power).length).toBeLessThanOrEqual(4);
  });
});
