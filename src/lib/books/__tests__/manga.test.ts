import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanDescription,
  fetchMangaDetails,
  MangaUpdatesAdapter,
} from '@/lib/adapters/mangaupdates.adapter';
import { isManga } from '@/lib/books/manga';
import { createEntrySchema } from '@/lib/validation/entries';

const series = {
  series_id: 23393951235,
  title: 'Shingeki no Kyojin',
  type: 'Manga',
  year: '2009',
  description:
    'From Kodansha:\nGiants.\n\n**Note:** Won a [prize](https://a.b).',
  image: { url: { original: 'https://cdn.mangaupdates.com/image/i1.jpg' } },
  bayesian_rating: 8.4,
  rating_votes: 2937,
  genres: [{ genre: 'Action' }],
};
const fetchMock = vi.fn();
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('manga', () => {
  it('comes from MangaUpdates as a book, without novels or adult titles', async () => {
    fetchMock.mockResolvedValue(
      reply({
        results: [
          { record: series, hit_title: 'Attack on Titan' },
          { record: { ...series, series_id: 2, type: 'Novel' } },
          {
            record: { ...series, series_id: 3, genres: [{ genre: 'Hentai' }] },
          },
        ],
      }),
    );

    const candidates = await new MangaUpdatesAdapter().search({
      query: 'attack on titan',
      type: 'book',
      limit: 5,
    });

    expect(candidates).toHaveLength(1);
    expect(candidates[0]!.item).toMatchObject({
      externalId: '23393951235',
      source: 'mangaupdates',
      type: 'book',
      title: 'Attack on Titan',
      originalTitle: 'Shingeki no Kyojin',
      releaseYear: 2009,
      overview: 'Giants.',
    });
    expect(isManga(candidates[0]!.item)).toBe(true);
  });

  it('has a total of chapters only when it is finished', async () => {
    const details = {
      ...series,
      latest_chapter: 139,
      completed: true,
      authors: [{ name: 'ISAYAMA Hajime' }, { name: 'ISAYAMA Hajime' }],
    };
    fetchMock.mockResolvedValueOnce(reply(details));
    await expect(fetchMangaDetails('23393951235')).resolves.toMatchObject({
      episodeCount: 139,
      credits: ['Isayama Hajime'],
      score: 8.4,
    });

    fetchMock.mockResolvedValueOnce(reply({ ...details, completed: false }));
    await expect(fetchMangaDetails('23393951235')).resolves.toMatchObject({
      episodeCount: null,
    });

    fetchMock.mockResolvedValueOnce(reply({}, 404));
    await expect(fetchMangaDetails('1')).resolves.toBeNull();
  });

  it('keeps only the story in the description', () => {
    expect(
      cleanDescription('A [boy](https://a.b) &amp; a dog.\n\n\n##### Note: x'),
    ).toBe('A boy & a dog.');
    expect(cleanDescription('  ')).toBeNull();
  });

  it('can only be saved as a book', () => {
    const save = (type: string) =>
      createEntrySchema.safeParse({
        media: { externalId: '30013', source: 'mangaupdates', type },
      }).success;

    expect(save('book')).toBe(true);
    expect(save('anime')).toBe(false);
  });
});
