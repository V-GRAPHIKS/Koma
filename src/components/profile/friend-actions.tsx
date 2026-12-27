'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { MessageIcon } from '@/components/shared/account-menu';
import { updateFriendship } from '@/components/shared/friend-request';
import type { FriendshipStatus } from '@/types/media';

const BUTTON_CLASSES =
  'inline-flex h-10 min-w-0 flex-1 items-center justify-center rounded-xl px-4 text-xs font-semibold leading-none whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:cursor-wait disabled:opacity-60 sm:flex-none';
const PRIMARY_CLASSES =
  'bg-accent text-accent-ink shadow-xs hover:bg-accent-hover';
const SECONDARY_CLASSES =
  'border border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/70 hover:bg-elevated';
const DANGER_CLASSES =
  'border border-status-dropped/45 bg-status-dropped-soft/50 text-status-dropped hover:border-status-dropped hover:bg-status-dropped hover:text-white';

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
      <Link href="/login" className={`${BUTTON_CLASSES} ${PRIMARY_CLASSES}`}>
        {t.friends.add}
      </Link>
    );
  }

  const run = async (action: 'add' | 'remove') => {
    setIsSaving(true);
    setHasFailed(false);
    try {
      setStatus(await updateFriendship(username, action));
      router.refresh();
    } catch {
      setHasFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  const renderButton = (
    label: string,
    action: 'add' | 'remove',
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
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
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
          ? renderButton(t.friends.remove, 'remove', DANGER_CLASSES)
          : null}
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
