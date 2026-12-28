'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  updateRelationship,
  type RelationshipAction,
} from '@/components/shared/friend-request';
import { EmptyStateArt } from '@/components/shared/motion-primitives';
import { useNotifications } from '@/components/shared/use-notifications';
import { UserAvatar } from '@/components/shared/user-search-results';
import type { FriendListsDTO, UserSearchResultDTO } from '@/types/media';

interface FriendsState {
  lists: FriendListsDTO | null;
  hasLoadFailed: boolean;
  hasActionFailed: boolean;
  savingUsername: string | null;
  reload: () => void;
  update: (username: string, action: RelationshipAction) => Promise<void>;
}

async function fetchFriends(signal?: AbortSignal): Promise<FriendListsDTO> {
  const response = await fetch('/api/friends', { signal });
  if (!response.ok) {
    throw new Error(`Friends failed with HTTP ${response.status}.`);
  }
  return (await response.json()) as FriendListsDTO;
}

/**
 * Friends of the signed-in user, read again each time the library opens and
 * when a request arrives.
 */
export function useFriends(): FriendsState {
  const [lists, setLists] = useState<FriendListsDTO | null>(null);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [hasActionFailed, setHasActionFailed] = useState(false);
  const [savingUsername, setSavingUsername] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { friendRequests } = useNotifications();

  useEffect(() => {
    const controller = new AbortController();
    fetchFriends(controller.signal)
      .then((next) => {
        setLists(next);
        setHasLoadFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHasLoadFailed(true);
        }
      });
    return () => controller.abort();
  }, [attempt, friendRequests]);

  const reload = useCallback(() => {
    setHasLoadFailed(false);
    setAttempt((value) => value + 1);
  }, []);

  const update = useCallback(
    async (username: string, action: RelationshipAction) => {
      setSavingUsername(username);
      setHasActionFailed(false);
      try {
        await updateRelationship(username, action);
        setLists(await fetchFriends());
      } catch {
        setHasActionFailed(true);
      } finally {
        setSavingUsername(null);
      }
    },
    [],
  );

  return {
    lists,
    hasLoadFailed,
    hasActionFailed,
    savingUsername,
    reload,
    update,
  };
}

const ACTION_CLASSES =
  'inline-flex h-11 shrink-0 items-center justify-center rounded-xl px-3 text-xs font-semibold leading-none whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:cursor-wait disabled:opacity-60 sm:h-10';
const PRIMARY_CLASSES =
  'bg-accent text-accent-ink shadow-xs hover:bg-accent-hover';
const SECONDARY_CLASSES =
  'border border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/70 hover:bg-elevated';

export function FriendsPanel({
  friends,
  onSearch,
}: {
  friends: FriendsState;
  onSearch: () => void;
}) {
  const { t } = useI18n();
  const { lists, hasLoadFailed, hasActionFailed, savingUsername } = friends;

  const renderAction = (
    user: UserSearchResultDTO,
    label: string,
    action: RelationshipAction,
    classes: string,
  ) => (
    <button
      type="button"
      disabled={savingUsername !== null}
      onClick={() => void friends.update(user.username, action)}
      aria-label={`${label}: ${user.name}`}
      className={`${ACTION_CLASSES} ${classes}`}
    >
      {label}
    </button>
  );

  const renderList = (
    title: string,
    users: UserSearchResultDTO[],
    renderActions: (user: UserSearchResultDTO) => ReactNode,
  ) =>
    users.length > 0 ? (
      <section className="min-w-0 space-y-2.5">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
          {title}
          <span className="text-xs tabular-nums text-ink-muted">
            {users.length}
          </span>
        </h2>
        <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
          {users.map((user) => (
            <li
              key={user.username}
              className="velvet-surface flex min-w-0 flex-wrap items-center gap-2.5 rounded-2xl p-3"
            >
              <Link
                href={`/u/${encodeURIComponent(user.username)}`}
                className="group flex min-w-40 flex-1 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
              >
                <UserAvatar key={user.avatarUrl} user={user} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink transition group-hover:text-accent-bright">
                    {user.name}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">
                    @{user.username}
                  </span>
                </span>
              </Link>
              <div className="flex shrink-0 items-center gap-2">
                {renderActions(user)}
              </div>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  const isEmpty =
    lists !== null &&
    lists.friends.length + lists.incoming.length + lists.outgoing.length === 0;

  return (
    <div className="min-w-0 space-y-6">
      <div className="velvet-surface flex min-w-0 items-center gap-2.5 rounded-2xl px-4 py-3">
        <h1 className="flex h-9 items-center font-display text-base font-extrabold tracking-tight text-ink sm:text-lg">
          {t.friends.title}
        </h1>
      </div>

      {hasActionFailed ? (
        <p role="alert" className="text-xs font-medium text-status-dropped">
          {t.friends.actionError}
        </p>
      ) : null}

      {hasLoadFailed && lists === null ? (
        <div
          role="alert"
          className="rounded-2xl border border-status-dropped/35 bg-status-dropped-soft px-4 py-3 text-xs font-medium text-status-dropped"
        >
          <p>{t.friends.loadError}</p>
          <button
            type="button"
            onClick={friends.reload}
            className="mt-2 font-semibold underline underline-offset-2"
          >
            {t.friends.retry}
          </button>
        </div>
      ) : lists === null ? (
        <div className="grid gap-2.5 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="velvet-shimmer h-16 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {isEmpty ? (
        <div className="velvet-surface flex flex-col items-center rounded-3xl border-dashed border-line-strong px-6 py-16 text-center">
          <EmptyStateArt variant="frame" className="h-24 w-24" />
          <p className="mt-4 font-display text-base font-bold text-ink sm:text-lg">
            {t.friends.emptyTitle}
          </p>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
            {t.friends.emptyHint}
          </p>
          <button
            type="button"
            onClick={onSearch}
            className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-xs font-semibold text-accent-ink shadow-xs transition hover:bg-accent-hover"
          >
            {t.friends.emptyCta}
          </button>
        </div>
          ) : null}
          {renderList(t.friends.incomingTitle, lists.incoming, (user) => (
            <>
              {renderAction(user, t.friends.acceptShort, 'add', PRIMARY_CLASSES)}
              {renderAction(
                user,
                t.friends.decline,
                'remove',
                SECONDARY_CLASSES,
              )}
            </>
          ))}
          {renderList(t.friends.listTitle, lists.friends, (user) => (
            <>
              <Link
                href={`/messages?with=${encodeURIComponent(user.username)}`}
                aria-label={`${t.messages.write}: ${user.name}`}
                className={`${ACTION_CLASSES} ${PRIMARY_CLASSES}`}
              >
                {t.messages.write}
              </Link>
              {renderAction(
                user,
                t.friends.remove,
                'remove',
                SECONDARY_CLASSES,
              )}
            </>
          ))}
          {renderList(t.friends.outgoingTitle, lists.outgoing, (user) =>
            renderAction(
              user,
              t.friends.cancelRequest,
              'remove',
              SECONDARY_CLASSES,
            ),
          )}
          {renderList(t.friends.blockedTitle, lists.blocked, (user) =>
            renderAction(user, t.friends.unblock, 'unblock', SECONDARY_CLASSES),
          )}
        </>
      )}
    </div>
  );
}
