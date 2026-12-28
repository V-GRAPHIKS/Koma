'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { dropCleared, mergeLatestPage } from '@/components/messages/merge-thread';
import { usePolling } from '@/components/messages/use-polling';
import { useI18n } from '@/components/providers/preferences-provider';
import { UserSafetyDialog } from '@/components/shared/user-safety-dialog';
import { UserAvatar } from '@/components/shared/user-search-results';
import { refreshUnreadMessages } from '@/components/shared/use-unread-messages';
import { MAX_MESSAGE_LENGTH } from '@/lib/validation/messages';
import type { MessageDTO, MessageThreadDTO } from '@/types/media';

const POLL_MS = 4_000;

/** Unsent texts, kept while the site is open so leaving does not lose them. */
const drafts = new Map<string, string>();

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Messages failed with HTTP ${response.status}.`);
  }
  return (await response.json()) as T;
}

/** One conversation. Mount it with the username as key. */
export function MessageThread({
  username,
  viewerUsername,
  onChanged,
}: {
  username: string;
  viewerUsername: string;
  /** Something was sent or read: the list of conversations is outdated. */
  onChanged: () => void;
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  const url = `/api/messages/${encodeURIComponent(username)}`;
  const [thread, setThread] = useState<MessageThreadDTO | null>(null);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const draftKey = `${viewerUsername}:${username}`.toLowerCase();
  const [draft, setDraft] = useState(() => drafts.get(draftKey) ?? '');
  const [isSending, setIsSending] = useState(false);
  const [hasSendFailed, setHasSendFailed] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const lastReadIdRef = useRef(0);
  const clearedIdRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (draft) {
      drafts.set(draftKey, draft);
    } else {
      drafts.delete(draftKey);
    }
  }, [draft, draftKey]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const page = await requestJson<MessageThreadDTO>(url, { signal });
        // This page may have been on its way when the conversation was cleared.
        const latest = dropCleared(page, clearedIdRef.current);
        setThread((current) => mergeLatestPage(current, latest));
        setHasLoadFailed(false);

        const newestReceived = latest.messages.findLast(
          (message) => !message.isMine,
        )?.id;
        if (newestReceived && newestReceived > lastReadIdRef.current) {
          await requestJson(url, { method: 'PATCH', signal });
          lastReadIdRef.current = newestReceived;
          refreshUnreadMessages();
          onChanged();
        }
      } catch {
        if (!signal?.aborted) {
          setHasLoadFailed(true);
        }
      }
    },
    [url, onChanged],
  );

  const markActive = usePolling(load, POLL_MS);
  const newestId = thread?.messages.at(-1)?.id;
  useEffect(() => {
    // A message was sent or received: the conversation is alive.
    markActive();
  }, [newestId, markActive]);

  async function loadOlder() {
    const oldestId = thread?.messages[0]?.id;
    if (oldestId === undefined) {
      return;
    }
    setIsLoadingOlder(true);
    try {
      const page = await requestJson<MessageThreadDTO>(
        `${url}?before=${oldestId}`,
      );
      setThread((current) =>
        // Ignored if the messages on screen were replaced meanwhile.
        current && current.messages[0]?.id === oldestId
          ? {
              ...current,
              messages: [...page.messages, ...current.messages],
              hasMore: page.hasMore,
            }
          : current,
      );
    } catch {
      setHasLoadFailed(true);
    } finally {
      setIsLoadingOlder(false);
    }
  }

  async function clear(through: number) {
    await requestJson(`${url}?through=${through}`, { method: 'DELETE' });
    clearedIdRef.current = through;
    setThread((current) => current && dropCleared(current, through));
    refreshUnreadMessages();
    onChanged();
  }

  async function send() {
    const body = draft.trim();
    if (!body || isSending) {
      return;
    }
    setIsSending(true);
    setHasSendFailed(false);
    setDraft('');
    try {
      const sent = await requestJson<MessageDTO>(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      setThread((current) =>
        current && !current.messages.some(({ id }) => id === sent.id)
          ? { ...current, messages: [...current.messages, sent] }
          : current,
      );
      // The list is anchored to the bottom, so 0 is the latest message.
      scrollRef.current?.scrollTo({ top: 0 });
      onChanged();
    } catch {
      // Gives the text back, before anything typed meanwhile.
      setDraft((typed) => (typed ? `${body}\n${typed}` : body));
      setHasSendFailed(true);
      void load();
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void send();
    }
  }

  const dayFormat = new Intl.DateTimeFormat(intlLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeFormat = new Intl.DateTimeFormat(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const formatDay = (date: Date) => {
    const day = date.toDateString();
    if (day === today.toDateString()) {
      return t.messages.today;
    }
    return day === yesterday.toDateString()
      ? t.messages.yesterday
      : dayFormat.format(date);
  };

  return (
    <section
      aria-label={thread?.user.name ?? username}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <header className="flex min-w-0 items-center gap-2 border-b border-line bg-elevated/45 px-3 py-3 sm:px-4">
        <Link
          href="/messages"
          aria-label={t.messages.back}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary transition hover:bg-elevated hover:text-ink md:hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            className="h-4 w-4"
          >
            <path
              d="M10 3 5 8l5 5"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
        {thread ? (
          <Link
            href={`/u/${encodeURIComponent(thread.user.username)}`}
            className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
          >
            <UserAvatar key={thread.user.avatarUrl} user={thread.user} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink transition group-hover:text-accent-bright">
                {thread.user.name}
              </span>
              <span className="block truncate text-xs text-ink-muted">
                @{thread.user.username}
              </span>
            </span>
          </Link>
        ) : (
          <span className="flex h-10 items-center text-xs text-ink-muted">
            @{username}
          </span>
        )}
        {thread ? (
          <UserSafetyDialog
            username={thread.user.username}
            isChat
            onClearChat={
              newestId === undefined ? undefined : () => clear(newestId)
            }
            onBlocked={() => {
              refreshUnreadMessages();
              onChanged();
              router.push('/messages');
            }}
          />
        ) : null}
      </header>

      {/* Reversed, so it opens at, and stays on, the latest message. */}
      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
      >
        <div role="log" aria-live="polite" className="min-w-0 space-y-1.5">
          {thread?.hasMore ? (
            <div className="pb-3 text-center">
              <button
                type="button"
                disabled={isLoadingOlder}
                onClick={() => void loadOlder()}
                className="inline-flex h-9 items-center rounded-xl border border-line-strong bg-surface px-3 text-xs font-semibold text-ink transition hover:bg-elevated disabled:opacity-60"
              >
                {t.messages.loadOlder}
              </button>
            </div>
          ) : null}
          {thread?.messages.map((message, index) => {
            const date = new Date(message.createdAt);
            const previous = thread.messages[index - 1];
            const startsDay =
              !previous ||
              new Date(previous.createdAt).toDateString() !==
                date.toDateString();
            return (
              <Fragment key={message.id}>
                {startsDay ? (
                  <p className="py-2 text-center text-xs font-medium text-ink-muted">
                    {formatDay(date)}
                  </p>
                ) : null}
                <div
                  className={`flex min-w-0 ${message.isMine ? 'justify-end' : ''}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 sm:max-w-[70%] ${
                      message.isMine
                        ? 'rounded-br-md bg-accent text-accent-ink'
                        : 'rounded-bl-md border border-line bg-elevated text-ink'
                    }`}
                  >
                    <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
                      {message.body}
                    </p>
                    <time
                      dateTime={message.createdAt}
                      className={`mt-0.5 block text-right text-xs tabular-nums ${
                        message.isMine
                          ? 'text-accent-ink/75'
                          : 'text-ink-muted'
                      }`}
                    >
                      {timeFormat.format(date)}
                    </time>
                  </div>
                </div>
              </Fragment>
            );
          })}
          {thread?.messages.length === 0 && thread.canSend ? (
            <p className="py-10 text-center text-sm text-ink-secondary">
              {t.messages.threadEmpty}
            </p>
          ) : null}
          {!thread && !hasLoadFailed ? (
            <div aria-hidden="true" className="space-y-2">
              <div className="velvet-shimmer h-11 w-2/5 rounded-2xl" />
              <div className="velvet-shimmer ml-auto h-11 w-1/2 rounded-2xl" />
              <div className="velvet-shimmer h-11 w-1/3 rounded-2xl" />
            </div>
          ) : null}
        </div>
      </div>

      {hasLoadFailed ? (
        <p
          role="alert"
          className="border-t border-line px-4 py-2 text-xs font-medium text-status-dropped"
        >
          {t.messages.loadError}{' '}
          <button
            type="button"
            onClick={() => void load()}
            className="font-semibold underline underline-offset-2"
          >
            {t.messages.retry}
          </button>
        </p>
      ) : null}

      {thread?.canSend ? (
        <form
          onSubmit={handleSubmit}
          className="border-t border-line bg-elevated/45 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
        >
          {hasSendFailed ? (
            <p
              role="alert"
              className="pb-2 text-xs font-medium text-status-dropped"
            >
              {t.messages.sendError}
            </p>
          ) : null}
          <div className="flex min-w-0 items-end gap-2">
            <textarea
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                markActive();
              }}
              onKeyDown={handleKeyDown}
              aria-label={t.messages.placeholder}
              placeholder={t.messages.placeholder}
              className="field-sizing-content max-h-36 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-base leading-relaxed text-ink placeholder:text-ink-muted transition focus:border-accent-bright focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              disabled={isSending || draft.trim().length === 0}
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink shadow-xs transition hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:opacity-60"
            >
              {t.messages.send}
            </button>
          </div>
        </form>
      ) : thread ? (
        <p className="border-t border-line bg-elevated/45 px-4 py-4 text-center text-xs text-ink-secondary">
          {t.messages.notFriends}
        </p>
      ) : null}
    </section>
  );
}
