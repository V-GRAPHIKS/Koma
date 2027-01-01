import { describe, expect, it } from 'vitest';
import {
  buildUsernameBase,
  resolveAvailableUsername,
  USERNAME_REGEX,
} from '../username';

describe('buildUsernameBase', () => {
  it('normalizes Portuguese accents and diacritics from display names', () => {
    expect(buildUsernameBase('João Sá')).toBe('joao_sa');
    expect(buildUsernameBase('  Águeda Conceição  ')).toBe(
      'agueda_conceicao',
    );
  });

  it('expands very short inputs to at least 3 valid characters', () => {
    const result = buildUsernameBase('A');
    expect(result.length).toBeGreaterThanOrEqual(3);
    expect(USERNAME_REGEX.test(result)).toBe(true);
    expect(result).toBe('user_a');
  });

  it('truncates long names to at most 22 characters without trailing separators', () => {
    const result = buildUsernameBase(
      'Extremely Long Cinema Enthusiast Name Here',
    );
    expect(result.length).toBeLessThanOrEqual(22);
    expect(USERNAME_REGEX.test(result)).toBe(true);
    expect(result.endsWith('_')).toBe(false);
  });

  it('falls back to koma_user when the name is missing or unusable', () => {
    expect(buildUsernameBase('')).toBe('koma_user');
    expect(buildUsernameBase('!!!')).toBe('koma_user');
  });
});

describe('resolveAvailableUsername', () => {
  it('returns the base immediately when it is available', async () => {
    const candidate = await resolveAvailableUsername('joao_sa', async () => false);
    expect(candidate).toBe('joao_sa');
    expect(USERNAME_REGEX.test(candidate)).toBe(true);
  });

  it('increments numeric suffixes on collision (_2, _3)', async () => {
    const taken = new Set(['joao_sa', 'joao_sa_2']);
    const candidate = await resolveAvailableUsername('joao_sa', async (value) =>
      taken.has(value.toLowerCase()),
    );

    expect(candidate).toBe('joao_sa_3');
    expect(USERNAME_REGEX.test(candidate)).toBe(true);
  });

  it('falls back to a random 4-digit suffix when _2 through _10 are all taken and stays <= 30 chars', async () => {
    const base = 'a'.repeat(28);
    const taken = new Set([
      base,
      ...Array.from({ length: 9 }, (_, index) => `${base}_${index + 2}`),
    ]);

    const candidate = await resolveAvailableUsername(base, async (value) => {
      if (taken.has(value)) {
        return true;
      }
      return /_(?:[2-9]|10)$/.test(value);
    });

    expect(candidate.length).toBeLessThanOrEqual(30);
    expect(USERNAME_REGEX.test(candidate)).toBe(true);
    expect(/_\d{4}$/.test(candidate)).toBe(true);
  });
});
