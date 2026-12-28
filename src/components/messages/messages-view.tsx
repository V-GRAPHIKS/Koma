'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { goToPreviousPage } from '@/components/messages/leave-messages';
import { MessageThread } from '@/components/messages/message-thread';
import { usePolling } from '@/components/messages/use-polling';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  AccountMenu,
  type AccountMenuUser,
} from '@/components/shared/account-menu';
import { KomaLogo } from '@/components/shared/koma-logo';
import { LocaleControls } from '@/components/shared/locale-controls';
import { UserAvatar } from '@/components/shared/user-search-results';
import type { ConversationDTO } from '@/types/media';

const POLL_MS = 15_000;

export function MessagesView({ user }: { user: AccountMenuUser }) {
  const { t } = useI18n();
  const router = useRouter();
  const pressedOutsideRef = useRef(false);
  const selected = useSearchParams().get('with');
  const [conversations, setConversations] = useState<ConversationDTO[] | null>(
    null,
  );
  const [hasFailed, setHasFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/messages');
      if (!response.ok) {
        throw new Error(`Conversations failed with HTTP ${response.status}.`);
      }
      const data = (await response.json()) as { items: ConversationDTO[] };
      setConversations(data.items);
      setHasFailed(false);
    } catch {
      setHasFailed(true);
    }
  }, []);

  const refresh = useCallback(() => void load(), [load]);

  const markActive = usePolling(refresh, POLL_MS);
  const newestId = conversations?.[0]?.lastMessage?.id;
  useEffect(() => {
    markActive();
  }, [newestId, markActive]);

  function leave() {
    if (!goToPreviousPage()) {
      router.push('/library');
    }
  }

  return (
    <div className="flex h-dvh min-w-0 flex-col bg-canvas text-ink">
      <header className="velvet-glass relative z-30 shrink-0 border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-[1920px] items-center justify-between gap-2 px-2.5 sm:px-6 lg:px-10">
          <Link
            href="/"
            aria-label="Koma"
            className="inline-flex h-9 shrink-0 items-center"
          >
            <KomaLogo variant="full" size="sm" />
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LocaleControls />
            <AccountMenu user={user} currentRoute="messages" />
          </div>
        </div>
      </header>

      {/* Clicking around the box leaves, like the arrow. The press must start
          there too, so selecting text and letting go outside does nothing. */}
      <main
        onPointerDown={(event) => {
          pressedOutsideRef.current = event.target === event.currentTarget;
        }}
        onClick={(event) => {
          if (
            pressedOutsideRef.current &&
            event.target === event.currentTarget
          ) {
            leave();
          }
        }}
        className="flex min-h-0 w-full min-w-0 flex-1 justify-center md:cursor-pointer md:p-6"
      >
        <div className="velvet-surface flex min-h-0 w-full min-w-0 max-w-[1232px] cursor-auto overflow-hidden border-line-strong max-md:rounded-none max-md:border-0 md:rounded-3xl">
          <aside
            className={`min-h-0 w-full min-w-0 flex-col md:flex md:w-80 md:shrink-0 md:border-r md:border-line ${
              selected ? 'hidden' : 'flex'
            }`}
          >
            <div className="border-b border-line px-4 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={leave}
                  aria-label={t.messages.leave}
                  title={t.messages.leave}
                  className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line-strong bg-surface text-ink transition hover:border-accent-bright/70 hover:bg-elevated"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className="h-4 w-4"
                  >
                    <path
                      d="M13 8H3m4.5-4.5L3 8l4.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <h1 className="min-w-0 truncate font-display text-lg font-extrabold tracking-tight text-ink">
                  {t.messages.title}
                </h1>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                {t.messages.privacyNote}
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {hasFailed ? (
                <p
                  role="alert"
                  className="px-2 py-3 text-xs font-medium text-status-dropped"
                >
                  {t.messages.loadError}{' '}
                  <button
                    type="button"
                    onClick={refresh}
                    className="font-semibold underline underline-offset-2"
                  >
                    {t.messages.retry}
                  </button>
                </p>
              ) : null}
              {conversations === null && !hasFailed ? (
                <div aria-hidden="true" className="space-y-2 p-1">
                  {[0, 1, 2].map((key) => (
                    <div key={key} className="velvet-shimmer h-14 rounded-xl" />
                  ))}
                </div>
              ) : null}
              {conversations?.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="font-display text-sm font-bold text-ink">
                    {t.messages.emptyTitle}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {t.messages.emptyHint}
                  </p>
                  <Link
                    href="/library?friends=1"
                    className="mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
                  >
                    {t.messages.emptyCta}
                  </Link>
                </div>
              ) : null}
              <ul className="space-y-1">
                {conversations?.map((conversation) => {
                  const { user: other, lastMessage, unreadCount } = conversation;
                  const isSelected =
                    selected?.toLowerCase() === other.username.toLowerCase();
                  return (
                    <li key={other.username}>
                      <Link
                        href={`/messages?with=${encodeURIComponent(other.username)}`}
                        aria-current={isSelected ? 'true' : undefined}
                        className={`flex min-w-0 items-center gap-3 rounded-xl border p-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright ${
                          isSelected
                            ? 'border-accent/40 bg-accent-soft'
                            : 'border-transparent hover:bg-elevated'
                        }`}
                      >
                        <UserAvatar key={other.avatarUrl} user={other} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">
                            {other.name}
                          </span>
                          <span
                            className={`block truncate text-xs ${
                              unreadCount > 0
                                ? 'font-semibold text-ink'
                                : 'text-ink-muted'
                            }`}
                          >
                            {lastMessage
                              ? `${lastMessage.isMine ? `${t.messages.youPrefix} ` : ''}${lastMessage.body}`
                              : `@${other.username}`}
                          </span>
                        </span>
                        {unreadCount > 0 ? (
                          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-gold px-1.5 text-xs font-bold text-canvas">
                            {unreadCount}
                            <span className="sr-only">
                              {' '}
                              {t.messages.unreadAria}
                            </span>
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>

          {selected ? (
            <MessageThread
              key={selected.toLowerCase()}
              username={selected}
              viewerUsername={user.username}
              onChanged={refresh}
            />
          ) : (
            <div className="hidden min-w-0 flex-1 flex-col items-center justify-center p-8 text-center md:flex">
              <p className="font-display text-base font-bold text-ink">
                {t.messages.chooseTitle}
              </p>
              <p className="mt-1.5 text-xs text-ink-secondary">
                {t.messages.chooseHint}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
