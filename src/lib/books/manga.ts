import type { MediaSource, MediaType } from '@/types/media';

/** What a title is called and coloured as: manga stands apart from books. */
export type MediaFormat = MediaType | 'manga';

/**
 * Manga is shelved with the books, but comes from MangaUpdates and is read in
 * chapters instead of pages.
 */
export function isManga({
  type,
  source,
}: {
  type: MediaType;
  source: MediaSource;
}): boolean {
  return type === 'book' && source !== 'openlibrary';
}

export function getMediaFormat(media: {
  type: MediaType;
  source: MediaSource;
}): MediaFormat {
  return isManga(media) ? 'manga' : media.type;
}
