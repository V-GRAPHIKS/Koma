import type { FriendshipStatus } from '@/types/media';

/**
 * `add` sends a request or accepts the one received; `remove` unfriends,
 * cancels or declines. Resolves to the resulting status.
 */
export async function updateFriendship(
  username: string,
  action: 'add' | 'remove',
): Promise<FriendshipStatus> {
  const response = await fetch(
    `/api/friends/${encodeURIComponent(username)}`,
    { method: action === 'add' ? 'POST' : 'DELETE' },
  );
  if (!response.ok) {
    throw new Error(`Friendship update failed with HTTP ${response.status}.`);
  }
  return ((await response.json()) as { status: FriendshipStatus }).status;
}
