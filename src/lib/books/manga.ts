import type { MediaSource, MediaType } from '@/types/media';

/**
 * Manga is shelved with the books, but comes from AniList and is read in
 * chapters instead of pages.
 */
export function isManga({
  type,
  source,
}: {
  type: MediaType;
  source: MediaSource;
}): boolean {
  return type === 'book' && source === 'anilist';
}
