import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/lib/games/featured-games', () => ({ searchGames: vi.fn() }));

import { searchGames } from '@/lib/games/featured-games';
import { GET } from '../route';

const searchGamesMock = vi.mocked(searchGames);
const request = (query: string) =>
  new NextRequest(`http://localhost:3000/api/games/search?q=${query}`);

describe('GET /api/games/search', () => {
  beforeEach(() => {
    resetRateLimitStore();
    searchGamesMock.mockReset();
  });

  it('answers with the games that were found', async () => {
    searchGamesMock.mockResolvedValueOnce([]);
    const response = await GET(request('zelda'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [] });
    expect(searchGamesMock).toHaveBeenCalledWith('zelda');
  });

  it('refuses a query that is too short', async () => {
    expect((await GET(request('z'))).status).toBe(400);
    expect(searchGamesMock).not.toHaveBeenCalled();
  });

  it('reports a catalogue failure', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    searchGamesMock.mockRejectedValueOnce(new Error('down'));
    expect((await GET(request('zelda'))).status).toBe(502);
  });
});
