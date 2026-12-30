import { describe, expect, it } from 'vitest';
import {
  getTmdbImage,
  isDirectImage,
  isTmdbImage,
  toSmallCover,
} from '../media-image';

const TMDB = 'https://image.tmdb.org/t/p/w500/abc.jpg';

describe('media-image', () => {
  it('asks TMDB for the smallest size that fills the width', () => {
    expect(getTmdbImage(TMDB, 160)).toContain('/w185/abc.jpg');
    expect(getTmdbImage(TMDB, 342)).toContain('/w342/abc.jpg');
    expect(getTmdbImage(TMDB, 3840)).toContain('/w1280/abc.jpg');
  });

  it('only trusts the exact hosts', () => {
    expect(isTmdbImage('https://image.tmdb.org.evil.com/t/p/w500/a.jpg')).toBe(
      false,
    );
    expect(isDirectImage('https://cdn.mangaupdates.com/image/a.jpg')).toBe(true);
    expect(isDirectImage('https://covers.openlibrary.org/b/id/1-L.jpg')).toBe(
      false,
    );
  });

  it('uses the lighter MangaUpdates cover', () => {
    const thumb = 'https://cdn.mangaupdates.com/image/thumb/i1.jpg';
    expect(toSmallCover('https://cdn.mangaupdates.com/image/i1.jpg')).toBe(
      thumb,
    );
    expect(toSmallCover(thumb)).toBe(thumb);
    expect(toSmallCover(TMDB)).toBe(TMDB);
  });
});
