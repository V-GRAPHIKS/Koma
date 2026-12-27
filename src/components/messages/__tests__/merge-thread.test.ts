import { describe, expect, it } from 'vitest';
import type { MessageThreadDTO } from '@/types/media';
import { mergeLatestPage } from '../merge-thread';

function thread(ids: number[], hasMore = false): MessageThreadDTO {
  return {
    user: { name: 'Ana', username: 'ana', avatarUrl: null },
    canSend: true,
    messages: ids.map((id) => ({
      id,
      isMine: false,
      body: `${id}`,
      createdAt: '2026-01-01T00:00:00.000Z',
    })),
    hasMore,
  };
}

const ids = (value: MessageThreadDTO) => value.messages.map(({ id }) => id);

describe('mergeLatestPage', () => {
  it('keeps older pages and their "hasMore"', () => {
    const merged = mergeLatestPage(thread([1, 2, 3, 4]), thread([3, 4, 5], true));
    expect(ids(merged)).toEqual([1, 2, 3, 4, 5]);
    expect(merged.hasMore).toBe(false);
  });

  it('keeps a message sent after the page was read', () => {
    expect(ids(mergeLatestPage(thread([1, 2, 3]), thread([1, 2])))).toEqual([
      1, 2, 3,
    ]);
  });

  it('starts over when there would be a gap', () => {
    const merged = mergeLatestPage(thread([1, 2]), thread([8, 9], true));
    expect(ids(merged)).toEqual([8, 9]);
    expect(merged.hasMore).toBe(true);
  });
});
