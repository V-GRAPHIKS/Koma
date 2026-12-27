import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RATE_LIMIT_PRESETS, resetRateLimitStore } from '@/lib/security/rate-limit';

const { selectMock } = vi.hoisted(() => ({ selectMock: vi.fn() }));

vi.mock('@/db', () => ({ db: { select: selectMock } }));
vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: async () => null }));

import { GET } from '../route';

const rows = [{ name: 'João Koma', username: 'joao_koma', avatarUrl: null }];

function search(q?: string) {
  const query = q === undefined ? '' : `?${new URLSearchParams({ q })}`;
  return GET(new NextRequest(`http://localhost:3000/api/users${query}`));
}

describe('GET /api/users', () => {
  beforeEach(() => {
    resetRateLimitStore();
    selectMock.mockReturnValue({
      from: () => ({
        where: () => ({ orderBy: () => ({ limit: async () => rows }) }),
      }),
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('returns matches, reading only public identity columns', async () => {
    const response = await search('@joao');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: rows });
    expect(Object.keys(selectMock.mock.calls[0][0])).toEqual([
      'name',
      'username',
      'avatarUrl',
    ]);
  });

  it.each([undefined, '', ' a ', '@a', 'x'.repeat(101)])(
    'rejects an invalid query (%s) without touching the database',
    async (q) => {
      expect((await search(q)).status).toBe(400);
      expect(selectMock).not.toHaveBeenCalled();
    },
  );

  it('limits repeated searches', async () => {
    for (let i = 0; i < RATE_LIMIT_PRESETS.search.limit; i += 1) {
      await search('joao');
    }
    expect((await search('joao')).status).toBe(429);
  });

  it('hides database errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    selectMock.mockImplementation(() => {
      throw new Error('secret connection string');
    });

    const response = await search('joao');
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secret');
  });
});
