'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { computeUserInitials } from '@/components/library/profile-settings-modal';
import { useI18n } from '@/components/providers/preferences-provider';
import type { UserSearchResultDTO } from '@/types/media';

const SEARCH_DEBOUNCE_MS = 300;
const NO_USERS: UserSearchResultDTO[] = [];

/** People matching `query`. Empty while disabled, loading or on failure. */
export function useUserSearch(
  query: string,
  enabled: boolean,
): UserSearchResultDTO[] {
  const term = query.trim().replace(/^@/, '');
  const activeTerm = enabled && term.length >= 2 ? term : null;
  const [outcome, setOutcome] = useState<{
    term: string;
    items: UserSearchResultDTO[];
  } | null>(null);

  useEffect(() => {
    if (activeTerm === null) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/users?${new URLSearchParams({ q: activeTerm }).toString()}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as {
          items: UserSearchResultDTO[];
        };
        setOutcome({ term: activeTerm, items: data.items });
      } catch {
        // Titles are the main result: they still show without the people.
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [activeTerm]);

  return outcome && outcome.term === activeTerm ? outcome.items : NO_USERS;
}

export function UserAvatar({ user }: { user: UserSearchResultDTO }) {
  const [hasFailed, setHasFailed] = useState(false);

  return user.avatarUrl && !hasFailed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={user.avatarUrl}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setHasFailed(true)}
      className="h-10 w-10 shrink-0 rounded-xl border border-line object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent/35 bg-accent-soft font-display text-sm font-bold text-accent-bright"
    >
      {computeUserInitials(user.name, user.username)}
    </span>
  );
}

/** Links to the public profiles found by `useUserSearch`. */
export function UserSearchResults({
  users,
  onNavigate,
}: {
  users: UserSearchResultDTO[];
  onNavigate: () => void;
}) {
  const { t } = useI18n();

  if (users.length === 0) {
    return null;
  }

  return (
    <section className="mb-5 min-w-0">
      <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-ink">
        <span aria-hidden="true" className="h-4 w-1 rounded-full bg-accent" />
        {t.library.search.peopleTitle}
      </h3>
      <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
        {users.map((user) => (
          <li key={user.username} className="min-w-0">
            <Link
              href={`/u/${encodeURIComponent(user.username)}`}
              onClick={(event) => {
                // Opening in a new tab keeps the search where it is.
                if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
                  onNavigate();
                }
              }}
              className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-canvas/85 p-2.5 transition hover:border-accent-bright/70 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
            >
              <UserAvatar key={user.avatarUrl} user={user} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">
                  {user.name}
                </span>
                <span className="block truncate font-mono text-xs text-ink-muted">
                  @{user.username}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
