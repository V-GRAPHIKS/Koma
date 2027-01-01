import { describe, expect, it } from 'vitest';
import { toSteamExtras, toGameItem } from '../steam';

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
