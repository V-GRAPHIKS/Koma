import { describe, expect, it } from 'vitest';
import { selectRecentGames } from '../steam';

const SINCE = new Date('2026-10-01T00:00:00Z');

function item(appid: number, date: string, reviews: number, extra = {}) {
  return {
    appid,
    name: `Game ${appid}`,
    type: 0,
    assets: {
      asset_url_format: `a/${appid}/\${FILENAME}`,
      library_capsule: 'c.jpg',
    },
    release: { steam_release_date: Date.parse(date) / 1000 },
    reviews: {
      summary_filtered: { percent_positive: 90, review_count: reviews },
    },
    ...extra,
  };
}

describe('selectRecentGames', () => {
  it('keeps the talked-about releases, newest first', () => {
    const games = selectRecentGames(
      [
        item(1, '2026-10-05', 5000),
        item(2, '2026-12-01', 2000),
        item(3, '2026-09-30', 9000),
        item(4, '2026-12-10', 1999),
      ],
      SINCE,
      2000,
    );
    expect(games.map((game) => game.id)).toEqual(['2', '1']);
  });

  it('leaves out nudity, other products and broken items', () => {
    const games = selectRecentGames(
      [
        item(1, '2026-12-01', 5000, { content_descriptorids: [1] }),
        item(2, '2026-12-01', 5000, { type: 4 }),
        { appid: 3 },
      ],
      SINCE,
      2000,
    );
    expect(games).toEqual([]);
  });
});
