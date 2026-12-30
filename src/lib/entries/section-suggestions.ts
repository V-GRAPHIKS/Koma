import { cacheLife } from 'next/cache';
import { fetchPopularManga } from '@/lib/adapters/mangaupdates.adapter';
import { getFeaturedBooks, mixBooks } from '@/lib/books/featured-books';
import { getClassicGames, getMostPlayedGames } from '@/lib/games/featured-games';
import { toMediaItem } from '@/lib/games/media-item';
import type { UnifiedMediaItem } from '@/types/media';

/** Four sets of six: see `SHELF_SUGGESTION_SETS`. */
const POOL_SIZE = 24;

/** The best known manga, refreshed every day. Empty on failure. */
export async function getPopularManga(): Promise<UnifiedMediaItem[]> {
  'use cache';

  try {
    const manga = await fetchPopularManga(POOL_SIZE);
    if (manga.length > 0) {
      cacheLife('days');
      return manga;
    }
  } catch (error) {
    console.error(
      '[getPopularManga] MangaUpdates failed:',
      error instanceof Error ? error.name : 'UnknownError',
    );
  }
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  return [];
}

/** Books and manga in turn. */
export async function getBookSuggestions(): Promise<UnifiedMediaItem[]> {
  const [books, manga] = await Promise.all([
    getFeaturedBooks(),
    getPopularManga(),
  ]);
  return mixBooks(
    [books, manga.filter((item) => item.posterUrl)],
    POOL_SIZE,
  );
}

/** Classics and what people are playing now, in turn. */
export async function getGameSuggestions(): Promise<UnifiedMediaItem[]> {
  const [classics, popular] = await Promise.all([
    getClassicGames(),
    getMostPlayedGames(),
  ]);
  return mixBooks(
    [classics.map(toMediaItem), popular.map(toMediaItem)],
    POOL_SIZE,
  );
}
