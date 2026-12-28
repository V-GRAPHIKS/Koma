import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROFILE_IMAGE_PRESETS, randomPreset } from '../profile-images';

describe('randomPreset', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(['avatar', 'cover'] as const)(
    'gives each of the 8 %s presets the same share',
    (kind) => {
      const picks = PROFILE_IMAGE_PRESETS[kind].map((_, index) => {
        vi.spyOn(Math, 'random').mockReturnValue((index + 0.5) / 8);
        return randomPreset(kind);
      });
      expect(picks).toEqual(PROFILE_IMAGE_PRESETS[kind]);
      expect(new Set(picks).size).toBe(8);
    },
  );
});
