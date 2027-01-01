import type { GameItem } from '@/types/games';
import type { UnifiedMediaItem } from '@/types/media';

/** A game as the library and its search handle every title. */
export function toMediaItem(game: GameItem): UnifiedMediaItem {
  return {
    externalId: game.id,
    source: game.source,
    type: 'game',
    title: game.title,
    originalTitle: null,
    posterUrl: game.coverUrl,
    releaseYear: game.releaseYear,
    totalEpisodes: null,
    overview: null,
    author: game.studio,
    gamePlatform: game.platform,
    gamePlatforms: game.platforms,
    gameConsole: game.console,
  };
}

/** Null without a cover: there would be no case to show. */
export function toGame(
  media: Pick<
    UnifiedMediaItem,
    | 'externalId'
    | 'source'
    | 'title'
    | 'posterUrl'
    | 'releaseYear'
    | 'author'
    | 'gamePlatform'
    | 'gamePlatforms'
    | 'gameConsole'
  >,
): GameItem | null {
  return media.posterUrl
    ? {
        id: media.externalId,
        source: media.source === 'steam' ? 'steam' : 'igdb',
        title: media.title,
        coverUrl: media.posterUrl,
        studio: media.author ?? null,
        releaseYear: media.releaseYear,
        playerScore: null,
        platform: media.gamePlatform,
        platforms: media.gamePlatforms,
        console: media.gameConsole,
      }
    : null;
}
