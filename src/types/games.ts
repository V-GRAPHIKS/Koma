import type { GameConsole } from '@/lib/games/consoles';

/** A maker of consoles, or the computer. `other` is any other maker. */
export type PlatformFamily =
  | 'playstation'
  | 'xbox'
  | 'nintendo'
  | 'pc'
  | 'other';

/**
 * Where a game first came out; `multi` when it was several at once. Here `other`
 * is also an arcade, a phone, a browser or an old computer.
 */
export type GamePlatform = PlatformFamily | 'multi';

/** `steam` only on games saved before the catalogue came from IGDB. */
export type GameSource = 'igdb' | 'steam';

export type GameGenre =
  | 'action'
  | 'adventure'
  | 'rpg'
  | 'shooter'
  | 'platformer'
  | 'puzzle'
  | 'strategy'
  | 'simulation'
  | 'sports'
  | 'racing'
  | 'horror'
  | 'fighting';

export interface GameItem {
  /** The id in `source`. */
  id: string;
  source: GameSource;
  title: string;
  coverUrl: string;
  studio: string | null;
  releaseYear: number | null;
  /** From 0 to 100: the average score of players on IGDB. */
  playerScore: number | null;
  /** Missing on a game that comes from the library. */
  genres?: GameGenre[];
  /** Null when nobody knows; missing when it is not known yet. */
  platform?: GamePlatform | null;
  /** Everywhere it can be played. */
  platforms?: PlatformFamily[];
  /** The case it shows in. Null and missing as in `platform`. */
  console?: GameConsole | null;
}

/** A game on the banner. */
export interface GameBanner extends GameItem {
  backdropUrl: string;
  summary: Record<'pt' | 'en', string>;
}

export interface GameDetails {
  summary: string | null;
  genres: GameGenre[];
  studio: string | null;
  /** Short names: "PS5", "Switch". */
  platforms: string[];
  /** From 0 to 100. */
  criticScore: number | null;
  playerScore: number | null;
  pegi: string | null;
  /** `url` is the id of the video when `kind` is "youtube". */
  trailer: { kind: 'hls' | 'youtube'; url: string; thumbnailUrl: string } | null;
  images: { thumbnailUrl: string; url: string }[];
  /** The page of the game on IGDB, which its terms ask us to link to. */
  creditUrl: string | null;
}
