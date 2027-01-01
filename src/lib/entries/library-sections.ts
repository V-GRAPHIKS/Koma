import { BOOKS_IN_LIBRARY } from '@/lib/books/library-support';
import { GAMES_IN_LIBRARY } from '@/lib/games/library-support';
import type { EntryStatus, MediaType, SiteSection } from '@/types/media';

export const SECTION_TYPES: Record<SiteSection, readonly MediaType[]> = {
  entertainment: ['movie', 'tv', 'anime'],
  games: ['game'],
  books: ['book'],
};

/** The sections that can hold titles, in the order of the site's tabs. */
export const LIBRARY_SECTIONS: readonly SiteSection[] = [
  'entertainment',
  ...(GAMES_IN_LIBRARY ? (['games'] as const) : []),
  ...(BOOKS_IN_LIBRARY ? (['books'] as const) : []),
];

export function getSection(type: MediaType): SiteSection {
  return type === 'game'
    ? 'games'
    : type === 'book'
      ? 'books'
      : 'entertainment';
}

/** The entries of one type and status, added up. */
export interface LibraryCountRow {
  type: MediaType;
  status: EntryStatus;
  count: number;
  progress: number;
  ratedCount: number;
  scoreSum: number;
}

export interface LibraryStatsSummary {
  totalMoviesWatched: number;
  totalEpisodesWatched: number;
  totalBooksRead: number;
  totalPagesRead: number;
  averageScore: number | null;
  ratedCount: number;
  scoreSum: number;
}

export interface SectionSummary {
  statusCounts: Record<'all' | EntryStatus, number>;
  stats: LibraryStatsSummary;
}

export type SectionSummaries = Record<SiteSection, SectionSummary>;

export function computeAverageScore(
  scoreSum: number,
  ratedCount: number,
): number | null {
  if (ratedCount <= 0 || scoreSum <= 0) {
    return null;
  }
  return Math.round((scoreSum / ratedCount) * 100) / 100;
}

function emptySummary(): SectionSummary {
  return {
    statusCounts: { all: 0, watching: 0, completed: 0, planned: 0, dropped: 0 },
    stats: {
      totalMoviesWatched: 0,
      totalEpisodesWatched: 0,
      totalBooksRead: 0,
      totalPagesRead: 0,
      averageScore: null,
      ratedCount: 0,
      scoreSum: 0,
    },
  };
}

export function summarizeLibrary(rows: readonly LibraryCountRow[]): {
  sections: SectionSummaries;
  typeCounts: Record<MediaType, number>;
} {
  const sections: SectionSummaries = {
    entertainment: emptySummary(),
    games: emptySummary(),
    books: emptySummary(),
  };
  const typeCounts = { movie: 0, tv: 0, anime: 0, book: 0, game: 0 };

  for (const { type, status, count, progress, ratedCount, scoreSum } of rows) {
    const { statusCounts, stats } = sections[getSection(type)];
    const completed = status === 'completed' ? count : 0;
    typeCounts[type] += count;
    statusCounts.all += count;
    statusCounts[status] += count;
    stats.ratedCount += ratedCount;
    stats.scoreSum += scoreSum;
    stats.averageScore = computeAverageScore(stats.scoreSum, stats.ratedCount);
    if (type === 'movie') {
      stats.totalMoviesWatched += completed;
    } else if (type === 'book') {
      stats.totalBooksRead += completed;
      stats.totalPagesRead += progress;
    } else if (type !== 'game') {
      stats.totalEpisodesWatched += progress;
    }
  }

  return { sections, typeCounts };
}
