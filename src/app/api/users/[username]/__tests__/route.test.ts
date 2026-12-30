import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EntryValidationError } from '@/lib/entries/entries.service';
import type { AuthSession } from '@/lib/auth';
import {
  PrivateProfileError,
  UserNotFoundError,
} from '@/lib/users/profile.service';
import type { PublicProfileResponse } from '@/types/media';

vi.mock('@/db', () => ({
  db: {},
}));

vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: vi.fn() }));

vi.mock('@/lib/users/profile.service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/users/profile.service')>();
  return {
    ...actual,
    getPublicUserProfile: vi.fn(),
  };
});

import { getSessionFromHeaders } from '@/lib/auth';
import { getPublicUserProfile } from '@/lib/users/profile.service';
import { GET } from '../route';

const getPublicUserProfileMock = vi.mocked(getPublicUserProfile);

const samplePublicProfile: PublicProfileResponse = {
  profile: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Koma Curator',
    username: 'koma_curator',
    avatarUrl: null,
    coverUrl: null,
    coverPosition: 50,
    isPrivate: false,
    bio: 'Curador de filmes, séries e anime.',
    createdAt: '2026-01-15T10:00:00.000Z',
  },
  stats: {
    totalEntries: 3,
    totalMoviesWatched: 1,
    totalSeriesWatched: 1,
    totalEpisodesWatched: 91,
    totalBooksRead: 0,
    totalPagesRead: 0,
    mangaCount: 0,
    totalMangaRead: 0,
    totalChaptersRead: 0,
    totalGamesPlayed: 0,
    averageScore: 9,
    ratedCount: 2,
    scoreSum: 18,
    byStatus: {
      watching: 1,
      completed: 2,
      planned: 0,
      dropped: 0,
    },
    byType: {
      movie: 1,
      tv: 1,
      anime: 1,
      book: 0,
      game: 0,
    },
    scoreDistribution: [
      { score: 1, count: 0 },
      { score: 2, count: 0 },
      { score: 3, count: 0 },
      { score: 4, count: 0 },
      { score: 5, count: 0 },
      { score: 6, count: 0 },
      { score: 7, count: 0 },
      { score: 8, count: 1 },
      { score: 9, count: 0 },
      { score: 10, count: 1 },
    ],
  },
  highlights: [
    {
      id: '33333333-3333-4333-8333-333333333333',
      status: 'completed',
      progress: 28,
      score: 10,
      review: 'Obra-prima.',
      isFavorite: false,
      updatedAt: '2026-03-01T12:00:00.000Z',
      media: {
        id: '44444444-4444-4444-8444-444444444444',
        externalId: '154587',
        source: 'anilist',
        type: 'anime',
        title: 'Sousou no Frieren',
        posterUrl:
          'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/frieren.jpg',
        releaseYear: 2023,
        totalEpisodes: 28,
      },
    },
  ],
  entries: {
    items: [
      {
        id: '33333333-3333-4333-8333-333333333333',
        status: 'completed',
        progress: 28,
        score: 10,
        review: 'Obra-prima.',
        isFavorite: false,
        updatedAt: '2026-03-01T12:00:00.000Z',
        media: {
          id: '44444444-4444-4444-8444-444444444444',
          externalId: '154587',
          source: 'anilist',
          type: 'anime',
          title: 'Sousou no Frieren',
          posterUrl: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/frieren.jpg',
          releaseYear: 2023,
          totalEpisodes: 28,
        },
      },
    ],
    nextCursor: null,
  },
};

describe('GET /api/users/[username]', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('returns 400 VALIDATION_ERROR for invalid username parameter', async () => {
    const request = new NextRequest('http://localhost:3000/api/users/a!');
    const response = await GET(request, {
      params: Promise.resolve({ username: 'a!' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(getPublicUserProfileMock).not.toHaveBeenCalled();
  });

  it('returns 400 VALIDATION_ERROR for invalid query parameters', async () => {
    const request = new NextRequest(
      'http://localhost:3000/api/users/koma_curator?limit=999&cursor=not-a-uuid',
    );
    const response = await GET(request, {
      params: Promise.resolve({ username: 'koma_curator' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(getPublicUserProfileMock).not.toHaveBeenCalled();
  });

  it('returns 400 VALIDATION_ERROR when service throws EntryValidationError on unknown cursor', async () => {
    getPublicUserProfileMock.mockRejectedValueOnce(
      new EntryValidationError('Cursor de paginação inválido.', {
        cursor: ['O cursor fornecido não corresponde a nenhuma entrada.'],
      }),
    );

    const request = new NextRequest(
      'http://localhost:3000/api/users/koma_curator?cursor=66666666-6666-4666-8666-666666666666',
    );
    const response = await GET(request, {
      params: Promise.resolve({ username: 'koma_curator' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 NOT_FOUND when user does not exist', async () => {
    getPublicUserProfileMock.mockRejectedValueOnce(new UserNotFoundError());

    const request = new NextRequest(
      'http://localhost:3000/api/users/missing_user',
    );
    const response = await GET(request, {
      params: Promise.resolve({ username: 'missing_user' }),
    });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('returns 200 OK with Cache-Control: no-store, profile, stats, entries and never leaks email', async () => {
    getPublicUserProfileMock.mockResolvedValueOnce(samplePublicProfile);
    vi.mocked(getSessionFromHeaders).mockResolvedValueOnce({
      user: { id: 'viewer-1' },
    } as AuthSession);

    const request = new NextRequest(
      'http://localhost:3000/api/users/koma_curator?status=completed&sort=score&order=desc&limit=12',
    );
    const response = await GET(request, {
      params: Promise.resolve({ username: 'koma_curator' }),
    });
    const rawText = await response.text();
    const body = JSON.parse(rawText) as PublicProfileResponse;

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body).toEqual(samplePublicProfile);
    expect(body.profile).not.toHaveProperty('email');
    expect(body.profile).not.toHaveProperty('emailVerified');
    expect(rawText).not.toContain('"email"');

    expect(getPublicUserProfileMock).toHaveBeenCalledWith(
      'koma_curator',
      {
        status: 'completed',
        type: undefined,
        sort: 'score',
        order: 'desc',
        limit: 12,
        cursor: undefined,
      },
      'viewer-1',
    );
  });

  it('answers 403 without any profile data when the library is private', async () => {
    getPublicUserProfileMock.mockRejectedValueOnce(
      new PrivateProfileError(samplePublicProfile.profile),
    );
    const response = await GET(
      new NextRequest('http://localhost:3000/api/users/koma_curator'),
      { params: Promise.resolve({ username: 'koma_curator' }) },
    );

    expect(response.status).toBe(403);
    expect(Object.keys(await response.json())).toEqual(['error']);
  });
});
