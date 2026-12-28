import { describe, expect, it } from 'vitest';
import { toLargeImage } from '../large-image';

describe('toLargeImage', () => {
  it('asks each service for its larger version', () => {
    expect(toLargeImage('https://image.tmdb.org/t/p/w780/a.jpg')).toBe(
      'https://image.tmdb.org/t/p/w1280/a.jpg',
    );
    expect(toLargeImage('https://lh3.googleusercontent.com/a/Abc=s96-c')).toBe(
      'https://lh3.googleusercontent.com/a/Abc=s512-c',
    );
    expect(toLargeImage('https://cdn.discordapp.com/avatars/1/a.png')).toBe(
      'https://cdn.discordapp.com/avatars/1/a.png?size=512',
    );
  });

  it('leaves every other address as it is', () => {
    for (const src of [
      '/avatars/3.svg',
      '/api/images/33333333-3333-4333-8333-333333333333',
      'https://cdn.discordapp.com/embed/avatars/0.png',
      'https://lh3.googleusercontent.com/a/Abc',
    ]) {
      expect(toLargeImage(src)).toBe(src);
    }
  });
});
