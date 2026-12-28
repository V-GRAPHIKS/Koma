'use client';

import { motion } from 'framer-motion';
import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { ProviderIcon } from '@/components/auth/social-auth-buttons';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  CINEMA_EASE,
  CinemaReveal,
  CinemaStagger,
  CinemaStaggerItem,
} from '@/components/shared/motion-primitives';
import type { ShowcaseMediaMap } from '@/lib/showcase/showcase-media';

const DEMO_EPISODES = 19;
/** Where the example starts, and where it returns after the last episode. */
const DEMO_START = 16;

const HISTOGRAM_BARS = [16, 22, 18, 28, 36, 52, 68, 86, 100, 74] as const;

function DemoPoster({ src }: { src: string | null | undefined }) {
  return (
    <span className="relative block aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-elevated">
      {src ? (
        <Image src={src} alt="" fill sizes="56px" className="object-cover" />
      ) : null}
    </span>
  );
}

function AccountDemo() {
  const { t } = useI18n();

  return (
    <div aria-hidden="true" className="space-y-2.5">
      {(['google', 'discord'] as const).map((provider) => (
        <span
          key={provider}
          className="flex h-11 items-center justify-center gap-2.5 rounded-xl border border-line-strong bg-surface text-sm font-semibold text-ink"
        >
          <ProviderIcon provider={provider} />
          {t.auth.social.continueWith[provider]}
        </span>
      ))}
    </div>
  );
}

function SearchDemo({ posterUrl }: { posterUrl: string | null | undefined }) {
  const { t } = useI18n();
  const { searchQuery } = t.landing.pillarsSection.bento;

  return (
    <div aria-hidden="true" className="space-y-3">
      <div className="flex h-10 items-center gap-2.5 rounded-xl border border-line-strong bg-surface px-3">
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className="h-4 w-4 shrink-0 text-ink-secondary"
        >
          <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M10.25 10.25 13.5 13.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <span className="truncate text-sm text-ink">{searchQuery}</span>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-line bg-elevated/70 p-2.5">
        <DemoPoster src={posterUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-bold text-ink">
            Sousou no Frieren
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-format-anime" />
            {t.common.formats.anime} · 2023
          </p>
        </div>
        <span className="inline-flex h-8 shrink-0 items-center rounded-lg bg-accent px-2.5 text-xs font-semibold whitespace-nowrap text-accent-ink">
          {t.library.search.add}
        </span>
      </div>
    </div>
  );
}

function ProgressDemo({ posterUrl }: { posterUrl: string | null | undefined }) {
  const { t } = useI18n();
  const [episode, setEpisode] = useState(DEMO_START);
  const isCompleted = episode >= DEMO_EPISODES;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-3">
        <DemoPoster src={posterUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-bold text-ink">
            Severance
          </p>
          <p
            className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${
              isCompleted ? 'text-status-completed' : 'text-status-watching'
            }`}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
            {t.common.statuses[isCompleted ? 'completed' : 'watching']}
          </p>
          <p className="mt-1 text-xs font-bold text-gold">★ 9 / 10</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEpisode((prev) =>
              prev >= DEMO_EPISODES ? DEMO_START : prev + 1,
            )
          }
          aria-label={`${t.library.card.incrementAriaPrefix} Severance`}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-accent-bright/65 bg-accent px-3.5 text-sm font-bold text-accent-ink ring-1 ring-accent-bright/40 transition hover:border-accent-bright hover:bg-accent-hover active:scale-95"
        >
          +1
        </button>
      </div>
      <div className="flex items-center gap-3">
        <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-elevated">
          <motion.div
            className={`h-full rounded-full ${
              isCompleted ? 'bg-status-completed' : 'bg-status-watching'
            }`}
            initial={false}
            animate={{ width: `${(episode / DEMO_EPISODES) * 100}%` }}
            transition={{ duration: 0.35, ease: CINEMA_EASE }}
          />
        </div>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-secondary">
          {episode} / {DEMO_EPISODES}
        </span>
      </div>
    </div>
  );
}

function ProfileDemo() {
  const { t } = useI18n();
  const { profileHandle, profileName } = t.landing.pillarsSection.bento;

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-xl border border-line-strong bg-surface"
    >
      <div className="relative h-14">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/covers/2.svg"
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="flex items-center gap-3 px-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/avatars/3.svg"
          alt=""
          loading="lazy"
          className="relative -mt-4 h-12 w-12 shrink-0 rounded-xl border-2 border-surface object-cover"
        />
        <div className="min-w-0 flex-1 py-2">
          <p className="truncate text-sm font-bold text-ink">{profileName}</p>
          <p className="truncate text-xs text-ink-muted">{profileHandle}</p>
        </div>
        <span className="shrink-0 rounded-lg border border-line-strong bg-elevated px-2 py-1.5 text-xs font-semibold whitespace-nowrap text-ink">
          {t.library.copyLink}
        </span>
      </div>
      <div className="flex h-11 items-end gap-1 px-3 pb-3">
        {HISTOGRAM_BARS.map((height, index) => (
          <motion.span
            key={index}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{
              duration: 0.45,
              delay: index * 0.035,
              ease: CINEMA_EASE,
            }}
            style={{ height: `${height}%` }}
            className="flex-1 origin-bottom rounded-t-xs bg-gold"
          />
        ))}
      </div>
    </div>
  );
}

function PrivacyDemo() {
  const { t } = useI18n();
  const { visibleToAll, visibleToFriends } = t.landing.pillarsSection.bento;
  const [isPrivate, setIsPrivate] = useState(false);

  return (
    <div className="space-y-3">
      <button
        type="button"
        role="switch"
        aria-checked={isPrivate}
        onClick={() => setIsPrivate((prev) => !prev)}
        className="flex h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-line-strong bg-surface px-3.5 text-sm font-semibold text-ink transition hover:border-accent-bright/70"
      >
        {t.profileModal.privacy.label}
        <span
          aria-hidden="true"
          className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
            isPrivate ? 'bg-accent-bright' : 'bg-subtle'
          }`}
        >
          <span
            className={`h-5 w-5 rounded-full bg-white transition-transform ${
              isPrivate ? 'translate-x-5' : ''
            }`}
          />
        </span>
      </button>
      <p
        aria-live="polite"
        className={`flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
          isPrivate
            ? 'border-accent-bright/40 bg-accent-soft text-ink'
            : 'border-status-completed/35 bg-status-completed-soft text-ink'
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={`h-5 w-5 shrink-0 ${
            isPrivate ? 'text-accent-bright' : 'text-status-completed'
          }`}
        >
          <path
            d={
              isPrivate
                ? 'M5 9h10v7.5H5zM7 9V6.5a3 3 0 0 1 6 0V9'
                : 'M2.5 10S5 5 10 5s7.5 5 7.5 5-2.5 5-7.5 5-7.5-5-7.5-5zM10 12.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5z'
            }
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {isPrivate ? visibleToFriends : visibleToAll}
      </p>
    </div>
  );
}

function ChatDemo() {
  const { t } = useI18n();
  const { chatMessage, chatReply } = t.landing.pillarsSection.bento;

  return (
    <div aria-hidden="true" className="space-y-3 text-sm leading-snug">
      <div className="flex items-end gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/avatars/5.svg"
          alt=""
          loading="lazy"
          className="h-9 w-9 shrink-0 rounded-xl object-cover"
        />
        <p className="max-w-[80%] rounded-2xl rounded-bl-md border border-line bg-elevated px-3.5 py-2.5 text-ink">
          {chatMessage}
        </p>
      </div>
      <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-accent-ink">
        {chatReply}
      </p>
    </div>
  );
}

/** What the site does, each step with a small example using the real labels. */
export function HowItWorks({
  showcaseMedia,
}: {
  showcaseMedia?: ShowcaseMediaMap;
}) {
  const { t } = useI18n();
  const demos: Record<string, ReactNode> = {
    '01': <AccountDemo />,
    '02': <SearchDemo posterUrl={showcaseMedia?.frieren?.posterUrl} />,
    '03': <ProgressDemo posterUrl={showcaseMedia?.severance?.posterUrl} />,
    '04': <ProfileDemo />,
    '05': <PrivacyDemo />,
    '06': <ChatDemo />,
  };

  return (
    <section className="border-t border-line bg-surface/35">
      <div className="mx-auto w-full max-w-[1920px] px-4 py-14 sm:px-6 sm:py-18 lg:px-10">
        <CinemaReveal className="space-y-2">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {t.landing.pillarsSection.title}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            {t.landing.pillarsSection.subtitle}
          </p>
        </CinemaReveal>

        <CinemaStagger className="mt-8 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))] lg:gap-5">
          {t.landing.pillarsSection.items.map((pillar) => (
            <CinemaStaggerItem key={pillar.number} className="flex min-w-0">
              <article className="velvet-surface flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border-line-strong transition duration-300 hover:border-accent-bright/45">
                <div className="flex min-h-52 flex-col justify-center border-b border-line bg-canvas/85 p-4 sm:p-5">
                  <div className="mx-auto w-full max-w-sm">
                    {demos[pillar.number]}
                  </div>
                </div>
                <div className="flex gap-3.5 p-5">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft font-display text-sm font-bold tabular-nums text-accent-bright"
                  >
                    {Number(pillar.number)}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold leading-8 text-ink">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              </article>
            </CinemaStaggerItem>
          ))}
        </CinemaStagger>
      </div>
    </section>
  );
}
