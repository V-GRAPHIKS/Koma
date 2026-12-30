import { afterEach, describe, expect, it, vi } from 'vitest';

const { selectMock, listUserEntriesMock } = vi.hoisted(() => ({
  selectMock: vi.fn(),
  listUserEntriesMock: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    select: selectMock,
  },
}));

vi.mock('@/lib/entries/entries.service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/entries/entries.service')>();
  return {
    ...actual,
    listUserEntries: listUserEntriesMock,
  };
});

import {
  buildUserProfileStatsDTO,
  findPublicUserByUsername,
  getPublicUserProfile,
  getUserProfileHighlights,
  getUserProfileStats,
  groupStatCovers,
  normalizeAverageScore,
  PrivateProfileError,
  type StatCoverRow,
  UserNotFoundError,
} from '../profile.service';

describe('profile.service', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('normalizeAverageScore', () => {
    it('returns rounded number to 2 decimal places when ratedCount > 0', () => {
      expect(normalizeAverageScore('8.456', 5)).toBe(8.46);
      expect(normalizeAverageScore(9.1, 2)).toBe(9.1);
    });

    it('returns null when ratedCount is 0 or average is null', () => {
      expect(normalizeAverageScore(null, 0)).toBeNull();
      expect(normalizeAverageScore('8.50', 0)).toBeNull();
    });
  });

  describe('findPublicUserByUsername', () => {
    it('resolves user case-insensitively with bio and never exposes email or sensitive columns', async () => {
      const createdAt = new Date('2026-01-10T15:00:00.000Z');
      let capturedProjection: Record<string, unknown> | undefined;

      selectMock.mockImplementationOnce(
        (projection: Record<string, unknown>) => {
          capturedProjection = projection;
          return {
            from: () => ({
              where: () => ({
                limit: async () => [
                  {
                    id: 'user-uuid-1',
                    name: 'David Koma',
                    username: 'David_Koma',
                    avatarUrl: null,
                    coverUrl: '/covers/2.svg',
                    coverPosition: 50,
                    bio: 'Cinema de autor e anime.',
                    isPrivate: false,
                    createdAt,
                  },
                ],
              }),
            }),
          };
        },
      );

      const result = await findPublicUserByUsername('  david_koma  ');

      expect(capturedProjection).toBeDefined();
      expect(Object.keys(capturedProjection ?? {})).toEqual([
        'id',
        'name',
        'username',
        'avatarUrl',
        'coverUrl',
        'coverPosition',
        'bio',
        'isPrivate',
        'createdAt',
      ]);
      expect(capturedProjection).not.toHaveProperty('email');
      expect(capturedProjection).not.toHaveProperty('emailVerified');

      expect(result).toEqual({
        id: 'user-uuid-1',
        name: 'David Koma',
        username: 'David_Koma',
        avatarUrl: null,
        coverUrl: '/covers/2.svg',
        coverPosition: 50,
        bio: 'Cinema de autor e anime.',
        isPrivate: false,
        createdAt: '2026-01-10T15:00:00.000Z',
      });
      expect(JSON.stringify(result)).not.toContain('email');
    });

    it('returns null when user does not exist or username is blank', async () => {
      expect(await findPublicUserByUsername('   ')).toBeNull();
      expect(selectMock).not.toHaveBeenCalled();

      selectMock.mockImplementationOnce(() => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }));

      expect(await findPublicUserByUsername('ghost_user')).toBeNull();
    });
  });

  describe('getUserProfileStats & buildUserProfileStatsDTO', () => {
    it('executes the 4 SQL aggregations including scoreSum and normalizes missing buckets to zero', async () => {
      let queryCall = 0;
      selectMock.mockImplementation(() => {
        queryCall += 1;
        if (queryCall === 1) {
          return {
            from: () => ({
              where: async () => [
                {
                  totalEntries: 12,
                  ratedCount: 5,
                  scoreSum: 42,
                  averageScore: '8.40',
                },
              ],
            }),
          };
        }

        if (queryCall === 2) {
          return {
            from: () => ({
              where: () => ({
                groupBy: async () => [
                  { status: 'completed', count: 7 },
                  { status: 'watching', count: 5 },
                ],
              }),
            }),
          };
        }

        if (queryCall === 3) {
          return {
            from: () => ({
              innerJoin: () => ({
                where: () => ({
                  groupBy: async () => [
                    { type: 'anime', count: 8, completed: 4, progress: 148 },
                    // Movies are not episodes, so they stay out of the total.
                    { type: 'movie', count: 4, completed: 3, progress: 4 },
                    // Neither are the pages of a book.
                    { type: 'book', source: 'openlibrary', count: 2, completed: 1, progress: 640 },
                    // Manga counts apart from books, in chapters.
                    { type: 'book', source: 'mangaupdates', count: 3, completed: 2, progress: 95 },
                    { type: 'game', source: 'steam', count: 5, completed: 4, progress: 4 },
                  ],
                }),
              }),
            }),
          };
        }

        return {
          from: () => ({
            where: () => ({
              groupBy: () => ({
                orderBy: async () => [
                  { score: 8, count: 3 },
                  { score: 9, count: 2 },
                ],
              }),
            }),
          }),
        };
      });

      const stats = await getUserProfileStats('user-uuid-1');

      expect(selectMock).toHaveBeenCalledTimes(4);
      expect(stats).toEqual({
        totalEntries: 12,
        totalMoviesWatched: 3,
        totalSeriesWatched: 4,
        totalEpisodesWatched: 148,
        totalBooksRead: 1,
        totalPagesRead: 640,
        mangaCount: 3,
        totalMangaRead: 2,
        totalChaptersRead: 95,
        totalGamesPlayed: 4,
        averageScore: 8.4,
        ratedCount: 5,
        scoreSum: 42,
        byStatus: {
          watching: 5,
          completed: 7,
          planned: 0,
          dropped: 0,
        },
        byType: {
          movie: 4,
          tv: 0,
          anime: 8,
          book: 5,
          game: 5,
        },
        scoreDistribution: [
          { score: 1, count: 0 },
          { score: 2, count: 0 },
          { score: 3, count: 0 },
          { score: 4, count: 0 },
          { score: 5, count: 0 },
          { score: 6, count: 0 },
          { score: 7, count: 0 },
          { score: 8, count: 3 },
          { score: 9, count: 2 },
          { score: 10, count: 0 },
        ],
      });
    });

    it('handles an empty library with null averageScore, zero scoreSum and 10 zeroed score buckets', () => {
      const emptyStats = buildUserProfileStatsDTO({
        totalsRow: {
          totalEntries: 0,
          ratedCount: 0,
          scoreSum: 0,
          averageScore: null,
        },
        statusRows: [],
        typeRows: [],
        scoreRows: [],
      });

      expect(emptyStats.totalEntries).toBe(0);
      expect(emptyStats.totalMoviesWatched).toBe(0);
      expect(emptyStats.totalSeriesWatched).toBe(0);
      expect(emptyStats.totalEpisodesWatched).toBe(0);
      expect(emptyStats.averageScore).toBeNull();
      expect(emptyStats.ratedCount).toBe(0);
      expect(emptyStats.scoreSum).toBe(0);
      expect(emptyStats.byStatus).toEqual({
        watching: 0,
        completed: 0,
        planned: 0,
        dropped: 0,
      });
      expect(emptyStats.byType).toEqual({
        movie: 0,
        tv: 0,
        anime: 0,
        book: 0,
        game: 0,
      });
      expect(emptyStats.scoreDistribution).toHaveLength(10);
      expect(emptyStats.scoreDistribution.every((b) => b.count === 0)).toBe(
        true,
      );
    });
  });

  describe('groupStatCovers', () => {
    const row = (
      externalId: string,
      changes: Partial<StatCoverRow>,
    ): StatCoverRow => ({
      externalId,
      title: externalId,
      posterUrl: null,
      type: 'movie',
      source: 'tmdb',
      status: 'planned',
      score: null,
      ...changes,
    });

    it('puts each title only under the numbers it counts for', () => {
      const covers = groupStatCovers([
        row('planned-movie', {}),
        row('movie', { status: 'completed', score: 7 }),
        row('series', { type: 'tv', status: 'completed' }),
        row('anime', { type: 'anime', status: 'completed' }),
        row('unfinished-series', { type: 'tv', status: 'watching' }),
        row('manga', {
          type: 'book',
          source: 'mangaupdates',
          status: 'completed',
          score: 9,
        }),
        row('book', {
          type: 'book',
          source: 'openlibrary',
          status: 'completed',
          score: 9,
        }),
        row('game', { type: 'game', source: 'steam', status: 'dropped' }),
      ]);
      const ids = Object.fromEntries(
        Object.entries(covers).map(([key, items]) => [
          key,
          items.map(({ externalId }) => externalId),
        ]),
      );

      expect(ids).toEqual({
        titles: ['planned-movie', 'movie', 'series', 'anime'],
        completed: ['movie', 'series', 'anime', 'manga'],
        movies: ['movie'],
        series: ['series', 'anime'],
        games: [],
        books: ['book'],
        manga: ['manga'],
        score: ['manga', 'book', 'movie'],
      });
    });
  });

  describe('getUserProfileHighlights', () => {
    it('returns the favourites the user chose, whatever their score', async () => {
      const updatedAt = new Date('2026-04-01T12:00:00.000Z');
      selectMock.mockImplementationOnce(() => ({
        from: () => ({
          innerJoin: () => ({
            where: () => ({
              orderBy: () => ({
                limit: async () => [
                  {
                    entry: {
                      id: 'entry-1',
                      status: 'completed',
                      progress: 28,
                      score: null,
                      review: 'Obra luminosa.',
                      favoritedAt: updatedAt,
                      updatedAt,
                    },
                    media: {
                      id: 'media-1',
                      externalId: '154587',
                      source: 'tmdb',
                      type: 'anime',
                      title: 'Sousou no Frieren',
                      posterUrl: 'https://image.tmdb.org/t/p/w500/frieren.jpg',
                      releaseYear: 2023,
                      totalEpisodes: 28,
                    },
                  },
                ],
              }),
            }),
          }),
        }),
      }));

      const highlights = await getUserProfileHighlights('user-uuid-1');
      expect(highlights).toHaveLength(1);
      expect(highlights[0]?.isFavorite).toBe(true);
      expect(highlights[0]?.media.title).toBe('Sousou no Frieren');
    });
  });

  describe('getPublicUserProfile', () => {
    it('throws UserNotFoundError when username does not exist', async () => {
      selectMock.mockImplementationOnce(() => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }));

      await expect(
        getPublicUserProfile(
          'unknown_user',
          { sort: 'updated_at', order: 'desc', limit: 24 },
          null,
        ),
      ).rejects.toBeInstanceOf(UserNotFoundError);

      expect(listUserEntriesMock).not.toHaveBeenCalled();
    });

    it('looks like a missing profile to someone its owner blocked', async () => {
      selectMock.mockImplementationOnce(() => ({
        from: () => ({
          where: () => ({
            limit: async () => [
              { id: 'owner', isPrivate: false, createdAt: new Date() },
            ],
          }),
        }),
      }));
      // The block itself.
      selectMock.mockImplementationOnce(() => ({
        from: () => ({
          where: () => ({ limit: async () => [{ blockerId: 'owner' }] }),
        }),
      }));

      await expect(
        getPublicUserProfile(
          'anasilva',
          { sort: 'updated_at', order: 'desc', limit: 24 },
          'viewer',
        ),
      ).rejects.toBeInstanceOf(UserNotFoundError);

      expect(selectMock).toHaveBeenCalledTimes(2);
      expect(listUserEntriesMock).not.toHaveBeenCalled();
    });

    it('combines public profile, SQL stats, top highlights, and paginated entries', async () => {
      const createdAt = new Date('2026-02-01T10:00:00.000Z');
      const updatedAt = new Date('2026-03-10T10:00:00.000Z');
      let callIndex = 0;

      selectMock.mockImplementation(() => {
        callIndex += 1;
        if (callIndex === 1) {
          return {
            from: () => ({
              where: () => ({
                limit: async () => [
                  {
                    id: 'user-uuid-42',
                    name: 'Ana Silva',
                    username: 'anasilva',
                    avatarUrl: 'https://example.com/avatar.png',
                    coverUrl: '/covers/2.svg',
                    coverPosition: 50,
                    bio: 'Sci-fi e animação japonesa.',
                    isPrivate: false,
                    createdAt,
                  },
                ],
              }),
            }),
          };
        }
        if (callIndex === 2) {
          return {
            from: () => ({
              where: async () => [
                {
                  totalEntries: 1,
                  ratedCount: 1,
                  scoreSum: 10,
                  averageScore: '10.00',
                },
              ],
            }),
          };
        }
        if (callIndex === 3) {
          return {
            from: () => ({
              where: () => ({
                groupBy: async () => [{ status: 'completed', count: 1 }],
              }),
            }),
          };
        }
        if (callIndex === 4) {
          return {
            from: () => ({
              innerJoin: () => ({
                where: () => ({
                  groupBy: async () => [
                    { type: 'anime', count: 1, progress: 28 },
                  ],
                }),
              }),
            }),
          };
        }
        if (callIndex === 5) {
          return {
            from: () => ({
              where: () => ({
                groupBy: () => ({
                  orderBy: async () => [{ score: 10, count: 1 }],
                }),
              }),
            }),
          };
        }
        return {
          from: () => ({
            innerJoin: () => ({
              where: () => ({
                orderBy: () => ({
                  limit: async () => [
                    {
                      entry: {
                        id: 'entry-42',
                        status: 'completed',
                        progress: 28,
                        score: 10,
                        review: 'Inesquecível.',
                        updatedAt,
                      },
                      media: {
                        id: 'media-42',
                        externalId: '154587',
                        source: 'tmdb',
                        type: 'anime',
                        title: 'Sousou no Frieren',
                        posterUrl: null,
                        releaseYear: 2023,
                        totalEpisodes: 28,
                      },
                    },
                  ],
                }),
              }),
            }),
          }),
        };
      });

      listUserEntriesMock.mockResolvedValueOnce({
        items: [],
        nextCursor: null,
      });

      const response = await getPublicUserProfile(
        'anasilva',
        { sort: 'updated_at', order: 'desc', limit: 24 },
        null,
      );

      expect(response.profile.username).toBe('anasilva');
      expect(response.profile.bio).toBe('Sci-fi e animação japonesa.');
      expect(response.stats.averageScore).toBe(10);
      expect(response.stats.scoreSum).toBe(10);
      expect(response.highlights).toHaveLength(1);
      expect(response.highlights[0]?.media.title).toBe('Sousou no Frieren');
      expect(response.entries).toEqual({ items: [], nextCursor: null });
      expect(listUserEntriesMock).toHaveBeenCalledWith('user-uuid-42', {
        sort: 'updated_at',
        order: 'desc',
        limit: 24,
      });
    });

    it('keeps a private library from strangers and signed-out visitors', async () => {
      const read = async (viewerId: string | null) => {
        listUserEntriesMock.mockClear();
        selectMock.mockReset();
        selectMock.mockImplementationOnce(() => ({
          from: () => ({
            where: () => ({
              limit: async () => [
                {
                  id: 'owner',
                  name: 'Ana Silva',
                  username: 'anasilva',
                  isPrivate: true,
                  createdAt: new Date(),
                },
              ],
            }),
          }),
        }));
        // No block and no accepted friendship.
        selectMock.mockImplementation(() => ({
          from: () => ({ where: () => ({ limit: async () => [] }) }),
        }));
        return getPublicUserProfile(
          'anasilva',
          { sort: 'updated_at', order: 'desc', limit: 24 },
          viewerId,
        );
      };

      await expect(read(null)).rejects.toBeInstanceOf(PrivateProfileError);
      expect(selectMock).toHaveBeenCalledTimes(1);
      await expect(read('stranger')).rejects.toBeInstanceOf(
        PrivateProfileError,
      );
      expect(selectMock).toHaveBeenCalledTimes(3);
      expect(listUserEntriesMock).not.toHaveBeenCalled();
    });
  });
});
