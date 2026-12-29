/** Where a game first came out; `multi` when it was several at once. */
export type GamePlatform = 'playstation' | 'pc' | 'multi';

export type GameGenre =
  | 'action'
  | 'adventure'
  | 'rpg'
  | 'shooter'
  | 'strategy'
  | 'simulation'
  | 'sports'
  | 'racing'
  | 'horror'
  | 'fighting';

export interface GameItem {
  /** Steam app id. */
  id: string;
  title: string;
  coverUrl: string;
  studio: string | null;
  releaseYear: number | null;
  /** From 0 to 100: positive reviews on Steam. */
  positiveShare: number | null;
  /** Missing on a game that comes from the library. */
  genres?: GameGenre[];
}

/** A game on the banner. */
export interface GameBanner extends GameItem {
  backdropUrl: string;
  summary: Record<'pt' | 'en', string>;
}

export interface GameDetails {
  summary: string | null;
  genres: string[];
  studio: string | null;
  metacritic: number | null;
  pegi: string | null;
  trailer: { url: string; thumbnailUrl: string } | null;
  images: { thumbnailUrl: string; url: string }[];
}
