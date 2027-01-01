import { describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

import { mixRecent, toTmdbItem } from '../film-rows';

const movie = {
  id: 1,
  title: 'Digger',
  poster_path: '/digger.jpg',
  release_date: '2026-12-18',
  genre_ids: [35],
  original_language: 'en',
};
const anime = {
  id: 2,
  name: 'Spirit Circle',
  poster_path: '/circle.jpg',
  first_air_date: '2026-12-05',
  genre_ids: [16],
  original_language: 'ja',
};

describe('film rows', () => {
  it('leaves out adult titles, the ones without a poster and anime among the series', () => {
    expect(toTmdbItem(movie, 'movie')?.item).toMatchObject({
      externalId: '1',
      title: 'Digger',
      releaseYear: 2026,
    });
    expect(toTmdbItem({ ...movie, adult: true }, 'movie')).toBeNull();
    expect(toTmdbItem({ ...movie, poster_path: null }, 'movie')).toBeNull();
    expect(toTmdbItem(anime, 'tv')).toBeNull();
    expect(toTmdbItem(anime, 'anime')?.item.type).toBe('anime');
  });

  it('puts the newest first, without what has not come out yet', () => {
    const film = toTmdbItem(movie, 'movie')!;
    const show = toTmdbItem(anime, 'anime')!;
    const future = { ...film, releasedOn: '2027-01-08' };
    const undated = { ...film, releasedOn: '' };

    expect(show.releasedOn).toBe('2026-12-05');
    expect(
      mixRecent([[future, undated], [show], [film]], '2026-12-30').map(
        ({ title }) => title,
      ),
    ).toEqual(['Digger', 'Spirit Circle']);
  });
});
