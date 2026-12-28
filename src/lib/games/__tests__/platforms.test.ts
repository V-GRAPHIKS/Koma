import { describe, expect, it } from 'vitest';
import { getGamePlatform } from '../platforms';

describe('getGamePlatform', () => {
  it('knows where a game first came out', () => {
    expect(getGamePlatform('1593500')).toBe('playstation');
    expect(getGamePlatform('730')).toBe('pc');
    expect(getGamePlatform('359550')).toBe('multi');
  });

  it('does not guess for a game it does not know', () => {
    expect(getGamePlatform('1')).toBeNull();
  });
});
