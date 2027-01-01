import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanBookDescription,
  fetchTrendingBooks,
  OpenLibraryAdapter,
  parsePublishDate,
  pickBookGenres,
  selectNewBooks,
} from '../openlibrary.adapter';

const doc = {
  key: '/works/OL893415W',
  title: 'Dune',
  author_name: ['Frank Herbert'],
  first_publish_year: 1965,
  number_of_pages_median: 608,
  cover_i: 11481354,
};

function mockResponse(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('OpenLibraryAdapter', () => {
  it('turns search results into books and skips broken ones', async () => {
    mockResponse({ docs: [doc, { key: '/authors/OL1A', title: 'x' }, 3] });
    const results = await new OpenLibraryAdapter().search({
      query: 'dune',
      type: 'book',
      limit: 5,
    });
    expect(results.map(({ item }) => item)).toEqual([
      {
        externalId: '893415',
        source: 'openlibrary',
        type: 'book',
        title: 'Dune',
        originalTitle: null,
        posterUrl: 'https://covers.openlibrary.org/b/id/11481354-L.jpg',
        releaseYear: 1965,
        totalEpisodes: 608,
        overview: null,
        author: 'Frank Herbert',
      },
    ]);
  });

  it('does not ask for books when searching another format', async () => {
    const fetchMock = mockResponse({ docs: [] });
    await new OpenLibraryAdapter().search({
      query: 'dune',
      type: 'movie',
      limit: 5,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when Open Library fails', async () => {
    mockResponse({}, 503);
    await expect(
      new OpenLibraryAdapter().search({ query: 'x', type: 'book', limit: 5 }),
    ).rejects.toThrow('503');
  });
});

describe('shelves', () => {
  it('leaves adult books out of what everyone sees', async () => {
    mockResponse({ works: [doc, { ...doc, subject: ['Erotic fiction'] }] });
    expect(await fetchTrendingBooks(10)).toHaveLength(1);
  });

  it('keeps only books already out, newest first', () => {
    const make = (id: number, publish_date: string[]) => ({
      ...doc,
      key: `/works/OL${id}W`,
      first_publish_year: 2026,
      publish_date,
    });
    const books = selectNewBooks(
      [
        make(1, ['2026-03-02']),
        make(2, ['2026']),
        make(3, ['December 24, 2026', '2026-11-10']),
        make(4, ['2027-02-01']),
        make(5, ['20/12/2026']),
      ],
      '2026-12-28',
      20,
    );
    expect(books.map((book) => [book.externalId, book.releasedOn])).toEqual([
      ['5', '2026-12-20'],
      ['3', '2026-11-10'],
      ['1', '2026-03-02'],
    ]);
  });
});

describe('text clean-up', () => {
  it('reads only complete, unambiguous dates', () => {
    expect(parsePublishDate('Apr 7, 2026')).toBe('2026-04-07');
    expect(parsePublishDate('20 January 2026')).toBe('2026-01-20');
    expect(parsePublishDate('13.10.2026')).toBe('2026-10-13');
    for (const text of ['2026', 'April 2026', '03/04/2026', '2026-0-18', '2026-02-31']) {
      expect(parsePublishDate(text)).toBeNull();
    }
  });

  it('cleans descriptions and names genres', () => {
    expect(
      cleanBookDescription('A **great** [book](https://x.pt).\r\n\r\n----\r\nAlso'),
    ).toBe('A great book.');
    expect(cleanBookDescription('  ')).toBeNull();
    expect(pickBookGenres(['Manga', 'Fiction, fantasy'])).toEqual([
      'Fantasy',
      'Manga',
    ]);
  });
});
