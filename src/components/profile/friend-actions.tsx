'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { MessageIcon } from '@/components/shared/account-menu';
import {
  updateRelationship,
  type RelationshipAction,
} from '@/components/shared/friend-request';
import { UserSafetyDialog } from '@/components/shared/user-safety-dialog';
import type { FriendshipStatus } from '@/types/media';

const BUTTON_CLASSES =
  'inline-flex h-11 flex-auto items-center justify-center rounded-xl px-4 text-xs font-semibold leading-none whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:cursor-wait disabled:opacity-60 sm:flex-none';
const PRIMARY_CLASSES =
  'bg-accent text-accent-ink shadow-xs hover:bg-accent-hover';
const SECONDARY_CLASSES =
  'border border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/70 hover:bg-elevated';

/** Friendship buttons on someone else's profile. */
export function FriendActions({
  username,
  initialStatus,
  isSignedIn,
}: {
  username: string;
  initialStatus: FriendshipStatus;
  isSignedIn: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  // The server value changes when the friendship was edited somewhere else.
  const [syncedStatus, setSyncedStatus] = useState(initialStatus);
  if (syncedStatus !== initialStatus) {
    setSyncedStatus(initialStatus);
    setStatus(initialStatus);
  }

  if (!isSignedIn) {
    return (
      // The row keeps `flex-1` from stretching the button's height.
      <div className="flex min-w-0">
        <Link href="/login" className={`${BUTTON_CLASSES} ${PRIMARY_CLASSES}`}>
          {t.friends.add}
        </Link>
      </div>
    );
  }

  const run = async (action: RelationshipAction) => {
    setIsSaving(true);
    setHasFailed(false);
    try {
      setStatus(await updateRelationship(username, action));
      router.refresh();
    } catch {
      setHasFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  const renderButton = (
    label: string,
    action: RelationshipAction,
    classes: string,
  ) => (
    <button
      type="button"
      disabled={isSaving}
      onClick={() => void run(action)}
      className={`${BUTTON_CLASSES} ${classes}`}
    >
      {label}
    </button>
  );

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {status === 'friends' || status === 'outgoing' ? (
          <span
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
              status === 'friends'
                ? 'border-status-completed/40 bg-status-completed-soft text-status-completed'
                : 'border-line-strong bg-elevated text-ink-secondary'
            }`}
          >
            {status === 'friends' ? (
              <>
                <span aria-hidden="true">✓</span>
                {t.friends.isFriend}
              </>
            ) : (
              t.friends.requestSent
            )}
          </span>
        ) : null}
        {status === 'none'
          ? renderButton(t.friends.add, 'add', PRIMARY_CLASSES)
          : null}
        {status === 'outgoing'
          ? renderButton(t.friends.cancelRequest, 'remove', SECONDARY_CLASSES)
          : null}
        {status === 'incoming' ? (
          <>
            {renderButton(t.friends.accept, 'add', PRIMARY_CLASSES)}
            {renderButton(t.friends.decline, 'remove', SECONDARY_CLASSES)}
          </>
        ) : null}
        {status === 'friends' ? (
          <Link
            href={`/messages?with=${encodeURIComponent(username)}`}
            className={`${BUTTON_CLASSES} ${PRIMARY_CLASSES} gap-2`}
          >
            <MessageIcon />
            {t.messages.write}
          </Link>
        ) : null}
        {status === 'friends'
          ? renderButton(t.friends.remove, 'remove', SECONDARY_CLASSES)
          : null}
        {status === 'blocked'
          ? renderButton(t.friends.unblock, 'unblock', SECONDARY_CLASSES)
          : null}
        <UserSafetyDialog
          username={username}
          isBlocked={status === 'blocked'}
          onBlocked={() => {
            setStatus('blocked');
            router.refresh();
          }}
        />
      </div>
      <p
        role="status"
        className={hasFailed ? 'text-xs text-status-dropped' : 'sr-only'}
      >
        {hasFailed ? t.friends.actionError : ''}
      </p>
    </div>
  );
}
