import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.fn();
const findEntry = vi.fn();

vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: getSession }));
vi.mock('@/lib/entries/entries.service', () => ({
  findUserEntryByMedia: findEntry,
}));

const { GET } = await import('../route');

const request = (query: string) =>
  new NextRequest(`http://localhost/api/entries/lookup?${query}`);

describe('GET /api/entries/lookup', () => {
  beforeEach(() => {
    getSession.mockReset();
    findEntry.mockReset();
  });

  it('rejects visitors without a session', async () => {
    getSession.mockResolvedValue(null);

    const response = await GET(request('source=tmdb&type=movie&externalId=1'));

    expect(response.status).toBe(401);
    expect(findEntry).not.toHaveBeenCalled();
  });

  it('validates the title being looked up', async () => {
    getSession.mockResolvedValue({ user: { id: 'user-1' } });

    const response = await GET(request('source=imdb&type=movie&externalId=1'));

    expect(response.status).toBe(400);
    expect(findEntry).not.toHaveBeenCalled();
  });

  it('returns only the signed-in user entry, uncached', async () => {
    getSession.mockResolvedValue({ user: { id: 'user-1' } });
    findEntry.mockResolvedValue(null);

    const response = await GET(
      request('source=anilist&type=anime&externalId=154587'),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ entry: null });
    expect(findEntry).toHaveBeenCalledWith('user-1', {
      source: 'anilist',
      type: 'anime',
      externalId: '154587',
    });
  });
});
