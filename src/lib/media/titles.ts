import type { Locale } from '@/lib/i18n/types';
import type { UnifiedMediaItem } from '@/types/media';

export type TitleRef = Pick<UnifiedMediaItem, 'source' | 'type' | 'externalId'>;

/** The most that `/api/media/titles` takes in one request. */
export const MAX_TITLES = 40;

export function getTitleKey({ source, type, externalId }: TitleRef): string {
  return `${source}:${type}:${externalId}`;
}

/**
 * Titles are kept in English, except the ones of books, which are in the
 * language they were written in. MangaUpdates and IGDB have none in Portuguese.
 */
export function hasTitleIn({ source }: TitleRef, locale: Locale): boolean {
  return source === 'openlibrary' || (source === 'tmdb' && locale === 'pt');
}
