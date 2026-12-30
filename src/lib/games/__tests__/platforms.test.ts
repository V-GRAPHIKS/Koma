import { describe, expect, it } from 'vitest';
import {
  getFirstPlatform,
  getPlatformFamilies,
  getSteamGamePlatform,
  matchesPlatform,
} from '../platforms';

const PS4 = { id: 48, platform_family: 1 };
const XBOX_ONE = { id: 49, platform_family: 2 };
const SWITCH = { id: 130, platform_family: 5 };
const WINDOWS = { id: 6 };
const LINUX = { id: 3, platform_family: 4 };
const DREAMCAST = { id: 23, platform_family: 3, platform_type: 1 };
const ANDROID = { id: 34, platform_family: 4 };
const day = (date: string) => Date.parse(date) / 1000;

describe('getPlatformFamilies', () => {
  it('names each maker once and leaves out phones', () => {
    expect(
      getPlatformFamilies([PS4, { id: 167, platform_family: 1 }, ANDROID]),
    ).toEqual(['playstation']);
    expect(getPlatformFamilies([WINDOWS, LINUX, SWITCH])).toEqual([
      'pc',
      'nintendo',
    ]);
  });
});

describe('getFirstPlatform', () => {
  it('is where the game came out first, not where it arrived later', () => {
    expect(
      getFirstPlatform(
        [
          { date: day('2022-01-14'), platform: WINDOWS },
          { date: day('2018-04-20'), platform: PS4 },
        ],
        [PS4, WINDOWS],
      ),
    ).toBe('playstation');
  });

  it('is several when they came out together', () => {
    expect(
      getFirstPlatform(
        [
          { date: day('2015-05-19'), platform: PS4 },
          { date: day('2015-05-19'), platform: XBOX_ONE },
        ],
        [],
      ),
    ).toBe('multi');
  });

  it('keeps consoles of other makers apart, without a case of their own', () => {
    expect(getPlatformFamilies([DREAMCAST])).toEqual(['other']);
    expect(getFirstPlatform([], [DREAMCAST])).toBeNull();
    expect(getFirstPlatform([], [DREAMCAST, PS4])).toBe('multi');
  });

  it('uses the list of platforms without dates, and does not guess', () => {
    expect(getFirstPlatform([], [SWITCH])).toBe('nintendo');
    expect(getFirstPlatform([], [ANDROID])).toBeNull();
    expect(getFirstPlatform([], [])).toBeNull();
  });
});

describe('getSteamGamePlatform', () => {
  it('knows the games saved from Steam', () => {
    expect(getSteamGamePlatform('1593500')).toBe('playstation');
    expect(getSteamGamePlatform('730')).toBe('pc');
    expect(getSteamGamePlatform('359550')).toBe('multi');
    expect(getSteamGamePlatform('1')).toBeNull();
  });
});

describe('matchesPlatform', () => {
  it('finds a game on every platform it can be played on', () => {
    const game = {
      platform: 'multi' as const,
      platforms: ['xbox' as const, 'pc' as const],
    };
    expect(matchesPlatform(game, 'all')).toBe(true);
    expect(matchesPlatform(game, 'multi')).toBe(true);
    expect(matchesPlatform(game, 'xbox')).toBe(true);
    expect(matchesPlatform(game, 'nintendo')).toBe(false);
    expect(matchesPlatform({}, 'pc')).toBe(false);
  });
});
