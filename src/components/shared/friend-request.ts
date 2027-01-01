import { refreshNotifications } from '@/components/shared/use-notifications';
import type { FriendshipStatus } from '@/types/media';

export type RelationshipAction = 'add' | 'remove' | 'block' | 'unblock';

/**
 * `add` sends a request or accepts the one received; `remove` unfriends,
 * cancels or declines. Resolves to the resulting status.
 */
export async function updateRelationship(
  username: string,
  action: RelationshipAction,
): Promise<FriendshipStatus> {
  const resource = action === 'add' || action === 'remove' ? 'friends' : 'blocks';
  const response = await fetch(
    `/api/${resource}/${encodeURIComponent(username)}`,
    { method: action === 'add' || action === 'block' ? 'POST' : 'DELETE' },
  );
  if (!response.ok) {
    throw new Error(`Relationship update failed with HTTP ${response.status}.`);
  }
  refreshNotifications();
  return ((await response.json()) as { status: FriendshipStatus }).status;
}
