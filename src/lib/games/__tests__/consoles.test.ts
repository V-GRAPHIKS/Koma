import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONSOLES, getConsole, OTHER_CASES } from '../consoles';
import { getFirstConsole, getSteamGameConsole } from '../platforms';

const PS4 = { id: 48, platform_family: 1, platform_type: 1 };
const PS5 = { id: 167, platform_family: 1, platform_type: 1 };
const XBOX_ONE = { id: 49, platform_family: 2, platform_type: 1 };
const DREAMCAST = { id: 23, platform_family: 3, platform_type: 1 };
const ARCADE = { id: 52, platform_type: 2 };
const NES = { id: 18, platform_family: 5, platform_type: 1 };
const day = (date: string) => Date.parse(date) / 1000;

describe('CONSOLES', () => {
  it('gives every case its colours, and each machine a single case', () => {
    const css = readFileSync('src/components/games/consoles.css', 'utf8');
    for (const key of [...Object.keys(CONSOLES), ...Object.keys(OTHER_CASES)]) {
      expect(css).toMatch(
        new RegExp(`\\.game-case-spine\\)[^{]*\\[data-console='${key}'\\]`),
      );
    }
    const ids = Object.values(CONSOLES).flatMap(({ igdbIds }) => [...igdbIds]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('getConsole', () => {
  it('uses the kind of machine when it has no case of its own', () => {
    expect(getConsole(DREAMCAST)).toBe('dreamcast');
    expect(getConsole({ id: 67, platform_type: 1 })).toBe('other');
    expect(getConsole({ id: 26, platform_type: 6 })).toBe('computer');
    expect(getConsole({ id: 34, platform_type: 4 })).toBe('mobile');
    expect(getConsole({ id: 9999 })).toBeNull();
  });
});

describe('getFirstConsole', () => {
  it('is the console of the first release', () => {
    expect(
      getFirstConsole(
        [
          { date: day('2020-11-12'), platform: PS5 },
          { date: day('2018-09-07'), platform: PS4 },
        ],
        [PS4, PS5],
      ),
    ).toBe('ps4');
    expect(getFirstConsole([], [DREAMCAST])).toBe('dreamcast');
  });

  it('is the newest console when both came on the same day', () => {
    const date = day('2017-03-03');
    const wiiU = { id: 41, platform_family: 5, platform_type: 1 };
    const nintendoSwitch = { id: 130, platform_family: 5, platform_type: 1 };
    expect(
      getFirstConsole(
        [
          { date, platform: wiiU },
          { date, platform: nintendoSwitch },
        ],
        [],
      ),
    ).toBe('switch');
  });

  it('is several when makers released it together', () => {
    expect(getFirstConsole([], [PS4, XBOX_ONE])).toBe('multi');
  });

  it('prefers a console to an arcade of the same time', () => {
    expect(getFirstConsole([], [ARCADE, NES])).toBe('nes');
    expect(getFirstConsole([], [ARCADE])).toBe('arcade');
    expect(getFirstConsole([], [])).toBeNull();
  });
});

describe('getSteamGameConsole', () => {
  it('knows the games saved from Steam', () => {
    expect(getSteamGameConsole('1593500')).toBe('ps4');
    expect(getSteamGameConsole('359550')).toBe('multi');
    expect(getSteamGameConsole('1')).toBeNull();
  });
});
