import type { GameItem } from '@/types/games';
import type { UnifiedMediaItem } from '@/types/media';

/** A game as the library and its search handle every title. */
export function toMediaItem(game: GameItem): UnifiedMediaItem {
  return {
    externalId: game.id,
    source: 'steam',
    type: 'game',
    title: game.title,
    originalTitle: null,
    posterUrl: game.coverUrl,
    releaseYear: game.releaseYear,
    totalEpisodes: null,
    overview: null,
    author: game.studio,
  };
}

/** Null without a cover: there would be no case to show. */
export function toGame(
  media: Pick<
    UnifiedMediaItem,
    'externalId' | 'title' | 'posterUrl' | 'releaseYear' | 'author'
  >,
): GameItem | null {
  return media.posterUrl
    ? {
        id: media.externalId,
        title: media.title,
        coverUrl: media.posterUrl,
        studio: media.author ?? null,
        releaseYear: media.releaseYear,
        positiveShare: null,
      }
    : null;
}
