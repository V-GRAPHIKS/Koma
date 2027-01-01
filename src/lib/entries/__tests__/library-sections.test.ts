import { describe, expect, it } from 'vitest';
import { summarizeLibrary } from '../library-sections';

describe('summarizeLibrary', () => {
  it('keeps the counts of each section apart', () => {
    const row = { progress: 0, ratedCount: 0, scoreSum: 0 };
    const { sections, typeCounts } = summarizeLibrary([
      { ...row, type: 'movie', status: 'completed', count: 2, progress: 2 },
      { ...row, type: 'tv', status: 'watching', count: 1, progress: 34 },
      {
        type: 'book',
        status: 'completed',
        count: 3,
        progress: 900,
        ratedCount: 2,
        scoreSum: 17,
      },
      { ...row, type: 'game', status: 'completed', count: 4, progress: 4 },
    ]);

    expect(typeCounts).toEqual({ movie: 2, tv: 1, anime: 0, book: 3, game: 4 });
    expect(sections.entertainment.statusCounts.all).toBe(3);
    expect(sections.entertainment.stats).toMatchObject({
      totalMoviesWatched: 2,
      totalEpisodesWatched: 34,
      averageScore: null,
    });
    expect(sections.books.stats).toMatchObject({
      totalBooksRead: 3,
      totalPagesRead: 900,
      averageScore: 8.5,
    });
    expect(sections.games.statusCounts).toMatchObject({ all: 4, completed: 4 });
    expect(sections.games.stats.totalEpisodesWatched).toBe(0);
  });
});
