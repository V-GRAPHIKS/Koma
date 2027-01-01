import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../igdb-client', () => ({ queryIgdb: vi.fn() }));

import {
  fetchGames,
  fetchGameSearch,
  mixRankings,
  rankCandidates,
  toGameDetails,
  toGameItem,
  toSearchSlug,
} from '../igdb';
import { queryIgdb } from '../igdb-client';

const queryMock = vi.mocked(queryIgdb);
const item = {
  id: 7346,
  name: 'Breath of the Wild',
  cover: { image_id: 'co3p2d' },
  first_release_date: 1488499200,
  genres: [31, 9],
  themes: [1],
  rating: 91.6,
  rating_count: 2000,
  platforms: [{ id: 130, platform_family: 5 }],
  involved_companies: [
    { developer: false, company: { name: 'Publisher' } },
    { developer: true, company: { name: 'Nintendo EPD' } },
  ],
};

beforeEach(() => queryMock.mockReset());

describe('toGameItem', () => {
  it('reads a game', () => {
    expect(toGameItem(item)).toEqual({
      id: '7346',
      source: 'igdb',
      title: 'Breath of the Wild',
      coverUrl:
        'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co3p2d.jpg',
      studio: 'Nintendo EPD',
      releaseYear: 2017,
      playerScore: 92,
      genres: ['action', 'adventure', 'puzzle'],
      platform: 'nintendo',
      platforms: ['nintendo'],
      console: 'switch',
    });
  });

  it('leaves out erotic games and games without a cover', () => {
    expect(toGameItem({ ...item, themes: [42] })).toBeNull();
    expect(toGameItem({ ...item, cover: undefined })).toBeNull();
  });

  it('does not show the score of a few people', () => {
    expect(toGameItem({ ...item, rating_count: 2 })?.playerScore).toBeNull();
  });
});

describe('fetchGames', () => {
  it('keeps the order that was asked for', async () => {
    queryMock.mockResolvedValue([item, { ...item, id: 5 }]);
    const games = await fetchGames(['5', '9', '7346']);
    expect(games.map((game) => game.id)).toEqual(['5', '7346']);
  });
});

describe('search', () => {
  it('compares without accents or signs', () => {
    expect(toSearchSlug("Pokémon: Let's Go!")).toBe('pokemon-lets-go');
  });

  it('puts the best known first, and the title above other matches', () => {
    const ranked = rankCandidates(
      [
        { id: 1, name: 'Pokemon Topaz' },
        { id: 2, name: 'Pokémon Red Version', total_rating_count: 612 },
        { id: 3, name: 'Digimon', total_rating_count: 700 },
      ],
      'pokemon',
    );
    expect(ranked.map((game) => game.id)).toEqual([2, 3, 1]);
  });

  it('looks for unfinished words only when little was found', async () => {
    queryMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: 1, name: 'The Legend of Zelda' },
        { id: 2, name: 'Elden Ring' },
      ])
      .mockResolvedValueOnce([{ ...item, id: 2 }]);
    const games = await fetchGameSearch('eld');
    expect(games.map((game) => game.id)).toEqual(['2']);
    expect(queryMock.mock.calls[2]?.[1]).toContain('where id = (2);');
  });

  it('does not let the text change the query', async () => {
    queryMock.mockResolvedValue([]);
    await fetchGameSearch('a"; fields *; where id = 1');
    for (const [, body] of queryMock.mock.calls) {
      expect(body).toMatch(/"a fields where id = 1"/);
      expect(body).not.toContain('fields *');
    }
  });

  it('does not ask for a text without letters', async () => {
    expect(await fetchGameSearch('"*')).toEqual([]);
    expect(queryMock).not.toHaveBeenCalled();
  });
});

describe('mixRankings', () => {
  it('favours what is high on both lists', () => {
    expect(
      mixRankings([
        [1, 2, 3],
        [4, 2],
      ])[0],
    ).toBe(2);
  });
});

describe('toGameDetails', () => {
  it('reads the trailer, the age, the platforms and the Steam id', () => {
    const { details, steamId } = toGameDetails({
      ...item,
      url: 'https://www.igdb.com/games/x',
      platforms: [{ id: 130, abbreviation: 'Switch' }],
      videos: [
        { name: 'Gameplay', video_id: 'aaaaaaaaaaa' },
        { name: 'Launch Trailer', video_id: 'bbbbbbbbbbb' },
      ],
      age_ratings: [
        { organization: 1, rating_category: { rating: 'E10+' } },
        { organization: 2, rating_category: { rating: '12' } },
      ],
      external_games: [
        { uid: 'B07X', external_game_source: 20 },
        { uid: '123', external_game_source: 1 },
      ],
    });
    expect(details.trailer).toMatchObject({
      kind: 'youtube',
      url: 'bbbbbbbbbbb',
    });
    expect(details.pegi).toBe('12');
    expect(details.platforms).toEqual(['Switch']);
    expect(details.creditUrl).toBe('https://www.igdb.com/games/x');
    expect(steamId).toBe('123');
  });

  it('refuses a link to another site', () => {
    const { details } = toGameDetails({ ...item, url: 'https://x.test/' });
    expect(details.creditUrl).toBeNull();
  });
});
