import { describe, expect, it } from 'vitest';
import type { MessageThreadDTO } from '@/types/media';
import { dropCleared, mergeLatestPage } from '../merge-thread';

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

  it('drops messages cleared on another device', () => {
    const merged = mergeLatestPage(thread([1, 2, 3], true), thread([4]));
    expect(ids(merged)).toEqual([4]);
    expect(merged.hasMore).toBe(false);
  });

  it('starts over when there would be a gap', () => {
    const merged = mergeLatestPage(thread([1, 2]), thread([8, 9], true));
    expect(ids(merged)).toEqual([8, 9]);
    expect(merged.hasMore).toBe(true);
  });
});

describe('dropCleared', () => {
  it('keeps only what came after the cleared message', () => {
    const left = dropCleared(thread([1, 2, 3], true), 2);
    expect(ids(left)).toEqual([3]);
    expect(left.hasMore).toBe(false);
  });

  it('leaves a thread without cleared messages alone', () => {
    const untouched = thread([3, 4], true);
    expect(dropCleared(untouched, 2)).toBe(untouched);
  });
});
