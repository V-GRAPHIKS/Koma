import { afterEach, describe, expect, it, vi } from 'vitest';
import { AniListAdapter } from '@/lib/adapters/anilist.adapter';
import { isManga } from '@/lib/books/manga';
import { createEntrySchema } from '@/lib/validation/entries';

afterEach(() => vi.unstubAllGlobals());

describe('manga', () => {
  it('comes from AniList as a book counted in chapters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            Page: {
              media: [
                {
                  id: 30013,
                  title: { english: 'One Piece' },
                  episodes: 12,
                  staff: {
                    edges: [
                      {
                        role: 'Story & Art',
                        node: { name: { full: 'Eiichirou Oda' } },
                      },
                    ],
                  },
                },
              ],
            },
          },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const [candidate] = await new AniListAdapter().search({
      query: 'one piece',
      type: 'book',
      limit: 5,
    });

    expect(candidate?.item).toMatchObject({
      externalId: '30013',
      source: 'anilist',
      type: 'book',
      totalEpisodes: 12,
      author: 'Eiichirou Oda',
    });
    expect(isManga(candidate!.item)).toBe(true);

    const { query } = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(query).toContain('type: MANGA');
    expect(query).toContain('episodes: chapters');
  });

  it('can only be saved as a book or an anime from AniList', () => {
    const save = (type: string) =>
      createEntrySchema.safeParse({
        media: { externalId: '30013', source: 'anilist', type },
      }).success;

    expect(save('anime')).toBe(true);
    expect(save('movie')).toBe(false);
  });
});
