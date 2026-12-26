import { describe, expect, it } from 'vitest';
import { getAmbientColor } from '../ambient-color';
import { SHOWCASE_MEDIA_IDS } from '../showcase-media';
import { toShowcaseMediaItem } from '../showcase-sources';

describe('getAmbientColor', () => {
  it('follows the colourful pixels rather than the dark ones', () => {
    const pixels = [
      ...[5, 5, 5, 255, 8, 8, 8, 255, 3, 3, 3, 255],
      ...[20, 60, 220, 255],
    ];

    const color = getAmbientColor(pixels);

    const hue = Number(/^hsl\((\d+) /.exec(color ?? '')?.[1]);
    expect(hue).toBeGreaterThan(200);
    expect(hue).toBeLessThan(250);
  });

  it('stays neutral for a grey image and handles no pixels', () => {
    expect(getAmbientColor([90, 90, 90, 255])).toBe('hsl(0 0% 45%)');
    expect(getAmbientColor([])).toBeNull();
  });
});

describe('toShowcaseMediaItem', () => {
  it('knows the provider record of every catalog title', () => {
    for (const id of SHOWCASE_MEDIA_IDS) {
      const item = toShowcaseMediaItem({
        id,
        formatKey: 'movie',
        title: id,
        year: '2024',
        posterUrl: null,
      });

      expect(item?.externalId).toMatch(/^\d+$/);
    }
  });
});
