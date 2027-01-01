import { describe, expect, it, vi } from 'vitest';
import { contrast, extractCoverPalette } from '../cover-palette';
import { mixBooks } from '../featured-books';
import {
  getAuthorSurname,
  getGroupGap,
  getSpineSize,
  getSpineText,
  getSpineTitle,
  packFullShelves,
  SHELF_TAG_WIDTH,
} from '../spine-layout';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

const book = {
  externalId: '1',
  title: 'The Hitchhiker’s Guide to the Galaxy',
  author: 'Douglas Adams',
  pages: 224,
};

function parseHex(hex: string): [number, number, number] {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as [
    number,
    number,
    number,
  ];
}

describe('extractCoverPalette', () => {
  it('continues the left edge and picks a readable title colour', () => {
    const width = 48;
    const height = 72;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let index = 0; index < width * height; index++) {
      const x = index % width;
      const y = Math.floor(index / width);
      const isTitle = x > 14 && x < 34 && y > 8 && y < 24;
      data.set(isTitle ? [250, 220, 60, 255] : [20, 30, 80, 255], index * 4);
    }

    const palette = extractCoverPalette(data, width, height);

    expect(palette.background).toBe('#141e50');
    expect(
      contrast(parseHex(palette.ink), parseHex(palette.background)),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('still gives a readable title on a cover of a single colour', () => {
    const data = new Uint8ClampedArray(48 * 72 * 4).fill(255);
    const palette = extractCoverPalette(data, 48, 72);
    expect(contrast(parseHex(palette.ink), [255, 255, 255])).toBeGreaterThan(7);
  });
});

describe('spine layout', () => {
  it('makes longer books thicker', () => {
    const thin = getSpineSize({ ...book, pages: 100 }, 1440);
    const thick = getSpineSize({ ...book, pages: 900 }, 1440);
    expect(thick.width).toBeGreaterThan(thin.width);
    expect(thick.height).toBe(thin.height);
  });

  it('keeps every title inside its spine', () => {
    for (const title of ['It', book.title, 'x'.repeat(200)]) {
      const size = getSpineSize(book, 390);
      const text = getSpineText({ ...book, title }, size, { hasRibbon: true });
      expect(text.fontSize * text.lines.length).toBeLessThanOrEqual(size.width);
      expect(text.authorTop + text.authorLength).toBeLessThanOrEqual(
        size.height,
      );
    }
  });

  it('shortens titles and authors', () => {
    expect(getSpineTitle('Dune: Part One (Deluxe)')).toBe('Dune');
    expect(getSpineTitle('(untitled)')).toBe('(untitled)');
    expect(getAuthorSurname('Kurt Vonnegut Jr.')).toBe('Vonnegut');
    expect(getAuthorSurname(null)).toBe('');
  });

  it('fills every shelf from end to end', () => {
    const items = Array.from({ length: 60 }, (_, index) => 35 + (index % 7) * 6);
    const rows = packFullShelves(items, (width) => width, 1300, 2);
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.reduce((sum, { width }) => sum + width, 0)).toBe(1300);
    }
  });
});

describe('getGroupGap', () => {
  it('leaves room for the name of a group with one thin book', () => {
    const gap = getGroupGap(53, 0);
    expect(53 + gap).toBe(SHELF_TAG_WIDTH);
  });

  it('keeps the usual space after a group wider than its name', () => {
    expect(getGroupGap(400, 0)).toBe(34);
  });
});

describe('mixBooks', () => {
  it('takes one of each list in turn without repeating', () => {
    const make = (externalId: string) => ({
      externalId,
      source: 'openlibrary' as const,
      type: 'book' as const,
      title: externalId,
      originalTitle: null,
      posterUrl: null,
      releaseYear: null,
      totalEpisodes: null,
      overview: null,
    });
    const mixed = mixBooks(
      [['a', 'b', 'c'].map(make), ['x', 'a'].map(make)],
      4,
    );
    expect(mixed.map(({ externalId }) => externalId)).toEqual([
      'a',
      'x',
      'b',
      'c',
    ]);
  });
});
