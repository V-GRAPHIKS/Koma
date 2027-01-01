import { describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

import { cleanEditionTitle } from '@/lib/adapters/openlibrary.adapter';
import { toGameArt } from '@/lib/games/igdb';
import { shortenSummary } from '../banner-books';

describe('texts and pictures of the banners', () => {
  it('leaves only the name of a book in the title of an edition', () => {
    expect(cleanEditionTitle('Dune (Deluxe Edition)')).toBe('Dune');
    expect(cleanEditionTitle("1984: Collector's Edition")).toBe('1984');
    expect(cleanEditionTitle('Duna - Edição especial')).toBe('Duna');
    expect(cleanEditionTitle('(sem nome)')).toBeNull();
  });

  it('cuts a long summary between words', () => {
    expect(shortenSummary('Um  texto\ncurto.')).toBe('Um texto curto.');
    expect(shortenSummary('palavra '.repeat(200))).toMatch(/ palavra…$/);
  });

  it('uses a screenshot when a game has no wide artwork', () => {
    const screenshots = [{ image_id: 'shot' }];
    expect(
      toGameArt({
        id: 1,
        artworks: [{ image_id: 'tall', width: 600, height: 900 }],
        screenshots,
      }).backdropUrl,
    ).toContain('shot');
    expect(toGameArt({ id: 1 })).toMatchObject({
      backdropUrl: null,
      summary: null,
    });
  });
});
