import { describe, expect, it } from 'vitest';
import { updateProfileSchema } from '../profile';

describe('updateProfileSchema', () => {
  it('accepts a valid trimmed name without avatarUrl or bio', () => {
    const parsed = updateProfileSchema.parse({
      name: '  David Lopes  ',
    });

    expect(parsed).toEqual({
      name: 'David Lopes',
      avatarUrl: undefined,
      bio: undefined,
    });
  });

  it('rejects empty, whitespace-only, or overly long names', () => {
    expect(updateProfileSchema.safeParse({ name: '' }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(
      updateProfileSchema.safeParse({ name: 'a'.repeat(81) }).success,
    ).toBe(false);
  });

  it('accepts the ready-made images or none, and a cover position', () => {
    const input = {
      avatarUrl: '/avatars/8.svg',
      coverUrl: '/covers/1.svg',
      coverPosition: 100,
    };
    expect(updateProfileSchema.parse(input)).toEqual(input);
    expect(
      updateProfileSchema.parse({ avatarUrl: null, coverUrl: null }),
    ).toEqual({ avatarUrl: null, coverUrl: null });
  });

  it('accepts bio up to 160 chars, normalizes blank bio to null, and rejects > 160 chars', () => {
    expect(
      updateProfileSchema.parse({
        bio: '  Cinema asiático, sci-fi e anime.  ',
      }),
    ).toEqual({
      name: undefined,
      avatarUrl: undefined,
      bio: 'Cinema asiático, sci-fi e anime.',
    });

    expect(updateProfileSchema.parse({ bio: '   ' })).toEqual({
      name: undefined,
      avatarUrl: undefined,
      bio: null,
    });

    expect(updateProfileSchema.parse({ bio: null })).toEqual({
      name: undefined,
      avatarUrl: undefined,
      bio: null,
    });

    expect(
      updateProfileSchema.safeParse({ bio: 'x'.repeat(161) }).success,
    ).toBe(false);
  });

  it('rejects any other image address and positions out of range', () => {
    for (const avatarUrl of [
      '',
      '/avatars/9.svg',
      '/covers/1.svg',
      'https://example.com/a.png',
      '/api/images/11111111-1111-4111-8111-111111111111',
      'javascript:alert(1)',
    ]) {
      expect(updateProfileSchema.safeParse({ avatarUrl }).success).toBe(false);
    }
    for (const coverPosition of [-1, 101, 1.5]) {
      expect(updateProfileSchema.safeParse({ coverPosition }).success).toBe(
        false,
      );
    }
  });

  it('rejects empty payloads with neither name, avatarUrl, nor bio', () => {
    const result = updateProfileSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
