import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchPortugueseSummaries,
  toGameItem,
  toSteamExtras,
} from '../steam';

const item = {
  appid: 10,
  name: 'Game™ Two',
  type: 0,
  assets: {
    asset_url_format: 'steam/apps/10/${FILENAME}?t=1',
    library_capsule: 'a.jpg',
    library_capsule_2x: 'b.jpg',
  },
  release: { steam_release_date: 1642175940 },
};
const CDN = 'https://shared.akamai.steamstatic.com';

describe('toGameItem', () => {
  it('builds the cover address and cleans the title', () => {
    expect(toGameItem(item)).toMatchObject({
      id: '10',
      source: 'steam',
      title: 'Game Two',
      coverUrl: `${CDN}/store_item_assets/steam/apps/10/b.jpg?t=1`,
      releaseYear: 2022,
      studio: null,
    });
  });

  it('leaves out software, adult games and games without a cover', () => {
    expect(toGameItem({ ...item, type: 6 })).toBeNull();
    expect(toGameItem({ ...item, content_descriptorids: [3] })).toBeNull();
    expect(toGameItem({ ...item, assets: {} })).toBeNull();
  });
});

describe('toSteamExtras', () => {
  it('picks the first trailer that can be played', () => {
    const details = toSteamExtras({
      short_description: 'Tom &amp; Jerry',
      movies: [
        { thumbnail: `${CDN}/1.jpg` },
        { thumbnail: `${CDN}/2.jpg`, hls_h264: `${CDN}/2.m3u8` },
      ],
    });
    expect(details.summary).toBe('Tom & Jerry');
    expect(details.trailer?.url).toBe(`${CDN}/2.m3u8`);
    expect(details.images).toEqual([]);
  });

  it('refuses addresses outside Steam', () => {
    expect(() =>
      toSteamExtras({
        screenshots: [
          { path_thumbnail: 'https://x.test/a', path_full: `${CDN}/a.jpg` },
        ],
      }),
    ).toThrow();
  });
});

describe('fetchPortugueseSummaries', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prefers Portugal, then Brazil, and leaves out texts in English', async () => {
    const texts: Record<string, string[]> = {
      portuguese: ['De Portugal', 'English 2', 'English 3'],
      brazilian: ['Do Brasil', 'Do Brasil', 'English 3'],
      english: ['English 1', 'English 2', 'English 3'],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const input = JSON.parse(
          new URL(url).searchParams.get('input_json') ?? '',
        );
        return Response.json({
          response: {
            store_items: texts[input.context.language].map((text, index) => ({
              appid: index + 1,
              basic_info: { short_description: text },
            })),
          },
        });
      }),
    );

    expect([...(await fetchPortugueseSummaries([1, 2, 3]))]).toEqual([
      ['1', 'De Portugal'],
      ['2', 'Do Brasil'],
    ]);
  });
});
