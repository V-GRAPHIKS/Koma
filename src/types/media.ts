import type { GameConsole } from '@/lib/games/consoles';
import type { Locale } from '@/lib/i18n/types';
import type { GamePlatform, PlatformFamily } from '@/types/games';

export type MediaSource = 'tmdb' | 'anilist' | 'openlibrary' | 'steam' | 'igdb';

export type MediaType = 'movie' | 'tv' | 'anime' | 'book' | 'game';

/** The tabs of the site, which also divide the library. */
export type SiteSection = 'entertainment' | 'games' | 'books';

export type EntryStatus = 'watching' | 'completed' | 'planned' | 'dropped';

export interface UnifiedMediaItem {
  externalId: string;
  source: MediaSource;
  type: MediaType;
  title: string;
  /** The title in each language, when it is already known. */
  titles?: Partial<Record<Locale, string>>;
  originalTitle: string | null;
  posterUrl: string | null;
  releaseYear: number | null;
  /** Pages, for a book. */
  totalEpisodes: number | null;
  overview: string | null;
  /** Books, and the studio of a game. */
  author?: string | null;
  /** Games only. Missing when it is not known yet. */
  gamePlatform?: GamePlatform | null;
  /** Games only: everywhere it can be played. */
  gamePlatforms?: PlatformFamily[];
  /** Games only: the case it shows in. */
  gameConsole?: GameConsole | null;
}

export interface TvSeasonDTO {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airYear: number | null;
}

export interface TvSeasonsResponse {
  externalId: string;
  totalEpisodes: number | null;
  seasons: TvSeasonDTO[];
}

export interface MediaPersonDTO {
  name: string;
  imageUrl: string | null;
}

export interface MediaCastMemberDTO extends MediaPersonDTO {
  /** Character played by a live-action actor (movies and TV only). */
  character: string | null;
  /** Japanese voice actor of an anime character. */
  voiceActor: MediaPersonDTO | null;
}

export interface MediaDetailsDTO {
  externalId: string;
  source: MediaSource;
  type: MediaType;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  /** Movie length, or typical episode length for TV and anime. */
  runtimeMinutes: number | null;
  seasonCount: number | null;
  /** Pages, for a book. */
  episodeCount: number | null;
  /** Average audience score on a 0–10 scale. */
  score: number | null;
  /** How many people the score comes from, when the provider says so. */
  voteCount?: number | null;
  genres: string[];
  overview: string | null;
  overviewLanguage: 'pt' | 'en' | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  trailerYoutubeId: string | null;
  /** Director (movie), creators (TV), main studios (anime) or authors (book). */
  credits: string[];
  cast: MediaCastMemberDTO[];
  images: string[];
}

export interface UserEntryMediaDTO {
  id: string;
  externalId: string;
  source: MediaSource;
  type: MediaType;
  title: string;
  posterUrl: string | null;
  releaseYear: number | null;
  /** Pages, for a book. */
  totalEpisodes: number | null;
  /** Books only. */
  author?: string | null;
}

export interface UserEntryDTO {
  id: string;
  status: EntryStatus;
  progress: number;
  score: number | null;
  review: string | null;
  isFavorite: boolean;
  /** ISO-8601 timestamp string */
  updatedAt: string;
  media: UserEntryMediaDTO;
}

export interface PublicUserProfileDTO {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  /** Vertical focus of the cover photo: 0 is the top, 100 the bottom. */
  coverPosition: number;
  bio: string | null;
  /** Only friends see the library, scores and stats. */
  isPrivate: boolean;
  /** ISO-8601 timestamp string */
  createdAt: string;
}

/** Public identity shown in search results. */
export type UserSearchResultDTO = Pick<
  PublicUserProfileDTO,
  'name' | 'username' | 'avatarUrl'
>;

/**
 * `outgoing`: the viewer asked. `incoming`: the viewer was asked.
 * `blocked`: the viewer blocked the other person.
 */
export type FriendshipStatus =
  | 'none'
  | 'outgoing'
  | 'incoming'
  | 'friends'
  | 'blocked';

export type FriendListsDTO = Record<
  Exclude<FriendshipStatus, 'none'>,
  UserSearchResultDTO[]
>;

/** What is waiting for the signed-in user. */
export interface NotificationCountsDTO {
  unreadMessages: number;
  friendRequests: number;
}

export interface MessageDTO {
  id: number;
  isMine: boolean;
  body: string;
  /** ISO-8601 timestamp string */
  createdAt: string;
}

/** A friend, or someone from an older conversation. */
export interface ConversationDTO {
  user: UserSearchResultDTO;
  lastMessage: MessageDTO | null;
  unreadCount: number;
}

export interface MessageThreadDTO {
  user: UserSearchResultDTO;
  /** Only friends can write; older messages stay readable. */
  canSend: boolean;
  /** Oldest first. */
  messages: MessageDTO[];
  hasMore: boolean;
}

export interface ScoreDistributionItem {
  score: number;
  count: number;
}

export interface UserProfileStatsDTO {
  totalEntries: number;
  totalMoviesWatched: number;
  /** Finished series and anime. */
  totalSeriesWatched: number;
  /** Of series and anime, finished or not. */
  totalEpisodesWatched: number;
  /** Without manga, which has its own totals below. */
  totalBooksRead: number;
  totalPagesRead: number;
  /** How many of `byType.book` are manga. */
  mangaCount: number;
  totalMangaRead: number;
  totalChaptersRead: number;
  totalGamesPlayed: number;
  averageScore: number | null;
  ratedCount: number;
  scoreSum: number;
  byStatus: Record<EntryStatus, number>;
  byType: Record<MediaType, number>;
  scoreDistribution: ScoreDistributionItem[];
}

/** A cover shown next to a number of the profile. */
export type StatCoverDTO = Pick<
  UserEntryMediaDTO,
  'externalId' | 'title' | 'posterUrl'
>;

export type StatCoverKey =
  | 'titles'
  | 'completed'
  | 'movies'
  | 'series'
  | 'games'
  | 'books'
  | 'manga'
  | 'score';

/** Some of the titles behind each number of the profile, latest first. */
export type StatCoversDTO = Record<StatCoverKey, StatCoverDTO[]>;

export interface PublicProfileResponse {
  profile: PublicUserProfileDTO;
  stats: UserProfileStatsDTO;
  highlights: UserEntryDTO[];
  entries: {
    items: UserEntryDTO[];
    nextCursor: string | null;
  };
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'TOO_MANY_REQUESTS'
  | 'UPSTREAM_ERROR'
  | 'INTERNAL_ERROR';

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: Record<string, string[]>;
  };
}
