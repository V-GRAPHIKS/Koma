import { describe, expect, it } from 'vitest';
import { stepsToPreviousPage } from '../leave-messages';

const site = (path: string) => `https://koma.test${path}`;

describe('stepsToPreviousPage', () => {
  it('skips every conversation opened since the previous page', () => {
    const urls = [
      site('/u/ana'),
      site('/library?friends=1'),
      site('/messages'),
      site('/messages?with=ana'),
      site('/messages?with=rui'),
    ];
    expect(stepsToPreviousPage(urls, 4)).toBe(3);
    expect(stepsToPreviousPage(urls, 2)).toBe(1);
  });

  it('ignores the sign-in pages and what is ahead in the history', () => {
    expect(
      stepsToPreviousPage(
        [site('/'), site('/login'), site('/messages'), site('/library')],
        2,
      ),
    ).toBe(2);
  });

  it('returns null when the messages were the first page', () => {
    expect(stepsToPreviousPage([site('/messages')], 0)).toBeNull();
    expect(
      stepsToPreviousPage([null, site('/login'), site('/messages')], 2),
    ).toBeNull();
  });
});
