'use client';

import { motion } from 'framer-motion';
import { MediaImage } from '@/components/shared/media-image';
import type { ReactNode } from 'react';
import { ProviderIcon } from '@/components/auth/social-auth-buttons';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  CINEMA_EASE,
  CinemaReveal,
  CinemaStagger,
  CinemaStaggerItem,
} from '@/components/shared/motion-primitives';
import type { LandingPillarCopy } from '@/lib/i18n/types';
import type { EntryStatus, SiteSection } from '@/types/media';
import { DemoCursor, useDemoLoop, type DemoStep } from './demo-loop';

/** The title that the search and progress examples use. */
export interface DemoTitle {
  title: string;
  year: number;
  posterUrl: string | null | undefined;
}

const DOT_CLASSES: Record<SiteSection, string> = {
  entertainment: 'bg-format-anime',
  games: 'bg-format-game',
  books: 'bg-format-book',
};

/** How far the example is; a game has no episodes nor pages to count. */
const DEMO_PROGRESS: Record<
  SiteSection,
  { step: string; done: number; total: number } | null
> = {
  entertainment: { step: '+1', done: 16, total: 19 },
  games: null,
  books: { step: '+10', done: 210, total: 310 },
};

const DEMO_SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

const DEMO_STATUSES: readonly EntryStatus[] = [
  'watching',
  'completed',
  'planned',
  'dropped',
];

/** The cursor goes to "Add", clicks it and leaves the title saved. */
const SEARCH_STEPS: readonly DemoStep<boolean>[] = [
  { value: false, ms: 900 },
  { value: false, target: 'add', ms: 850 },
  { value: true, target: 'add', isPressed: true, ms: 220 },
  { value: true, target: 'add', ms: 700 },
  { value: true, ms: 2200 },
];

/** The cursor tries a few scores and settles on the last one. */
const SCORE_STEPS: readonly DemoStep<number | null>[] = [
  { value: null, ms: 900 },
  { value: null, target: '4', ms: 850 },
  { value: 4, target: '4', isPressed: true, ms: 220 },
  { value: 4, target: '4', ms: 500 },
  { value: 4, target: '6', ms: 700 },
  { value: 6, target: '6', isPressed: true, ms: 220 },
  { value: 6, target: '6', ms: 500 },
  { value: 6, target: '9', ms: 700 },
  { value: 9, target: '9', isPressed: true, ms: 220 },
  { value: 9, target: '9', ms: 700 },
  { value: 9, ms: 2400 },
];

const PRIVACY_STEPS: readonly DemoStep<boolean>[] = [
  { value: false, ms: 2400 },
  { value: true, ms: 2800 },
];

const HISTOGRAM_BARS = [16, 22, 18, 28, 36, 52, 68, 86, 100, 74] as const;

function DemoPoster({ src }: { src: string | null | undefined }) {
  return (
    <span className="relative block aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-elevated">
      {src ? (
        <MediaImage src={src} alt="" fill sizes="56px" className="object-cover" />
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

function SearchDemo({
  section,
  query,
  item,
}: {
  section: SiteSection;
  query: string;
  item: DemoTitle;
}) {
  const { t } = useI18n();
  const { added } = t.landing.pillarsSection.bento;
  const format = {
    entertainment: t.common.formats.anime,
    games: t.common.formats.game,
    books: t.common.formats.book,
  }[section];
  const { ref, step } = useDemoLoop(SEARCH_STEPS);
  const isAdded = step.value;

  return (
    <div ref={ref} aria-hidden="true" className="relative space-y-3">
      <div className="flex h-10 items-center gap-2.5 rounded-xl border border-line-strong bg-surface px-3">
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className="h-4 w-4 shrink-0 text-ink-secondary"
        >
          <circle
            cx="7"
            cy="7"
            r="4.25"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M10.25 10.25 13.5 13.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <span className="truncate text-sm text-ink">{query}</span>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-line bg-elevated/70 p-2.5">
        <DemoPoster src={item.posterUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-bold text-ink">
            {item.title}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[section]}`}
            />
            {format} · {item.year}
          </p>
        </div>
        {/* Both labels share the cell, so the row keeps its width. */}
        <span
          data-demo="add"
          className={`grid h-8 shrink-0 place-items-center rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition duration-200 *:col-start-1 *:row-start-1 ${
            isAdded
              ? 'border-status-completed/60 bg-status-completed-soft text-status-completed'
              : 'border-transparent bg-accent text-accent-ink'
          } ${step.isPressed ? 'scale-93' : ''}`}
        >
          <span className={`transition-opacity ${isAdded ? 'opacity-0' : ''}`}>
            {t.library.search.add}
          </span>
          <span className={`transition-opacity ${isAdded ? '' : 'opacity-0'}`}>
            ✓ {added}
          </span>
        </span>
      </div>
      <DemoCursor step={step} />
    </div>
  );
}

function ProgressDemo({
  section,
  item,
}: {
  section: SiteSection;
  item: DemoTitle;
}) {
  const { t } = useI18n();
  const progress = DEMO_PROGRESS[section];
  const statusLabels = {
    ...t.common.statuses,
    watching: {
      entertainment: t.common.statuses.watching,
      games: t.common.statuses.playing,
      books: t.common.statuses.reading,
    }[section],
  };
  const { ref, step } = useDemoLoop(SCORE_STEPS);
  const score = step.value;

  return (
    <div ref={ref} aria-hidden="true" className="relative space-y-3">
      <div className="flex items-center gap-3">
        <DemoPoster src={item.posterUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-bold text-ink">
            {item.title}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-status-watching">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
            {statusLabels.watching}
          </p>
          <p className="mt-1 text-xs font-bold tabular-nums text-gold">
            ★ {score ?? '—'} / 10
          </p>
        </div>
        {progress ? (
          <span className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-accent-bright/65 bg-accent px-3.5 text-sm font-bold text-accent-ink ring-1 ring-accent-bright/40">
            {progress.step}
          </span>
        ) : null}
      </div>

      {progress ? (
        <div className="flex items-center gap-3">
          <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-status-watching"
              style={{ width: `${(progress.done / progress.total) * 100}%` }}
            />
          </div>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-secondary">
            {progress.done} / {progress.total}
          </span>
        </div>
      ) : null}

      <div className="flex gap-1.5">
        {DEMO_STATUSES.map((value) => (
          <span
            key={value}
            className={`inline-flex h-9 flex-auto items-center justify-center rounded-lg border px-1 text-xs font-semibold whitespace-nowrap ${
              value === 'watching'
                ? 'border-status-watching/60 bg-status-watching-soft text-status-watching'
                : 'border-line-strong bg-surface text-ink-secondary'
            }`}
          >
            {statusLabels[value]}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-[repeat(10,minmax(0,1fr))] gap-1">
        {DEMO_SCORES.map((value) => (
          <span
            key={value}
            data-demo={value}
            className={`inline-flex h-9 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition duration-200 ${
              score === value
                ? 'border-gold bg-gold text-canvas'
                : score !== null && value < score
                  ? 'border-gold/50 bg-gold-soft/50 text-gold'
                  : 'border-line-strong bg-surface text-ink-secondary'
            } ${step.isPressed && score === value ? 'scale-90' : ''}`}
          >
            {value}
          </span>
        ))}
      </div>
      <DemoCursor step={step} />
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
  const { ref, step } = useDemoLoop(PRIVACY_STEPS);
  const isPrivate = step.value;

  return (
    <div ref={ref} aria-hidden="true" className="space-y-3">
      <div className="flex h-12 items-center justify-between gap-3 rounded-xl border border-line-strong bg-surface px-3.5 text-sm font-semibold text-ink">
        {t.profileModal.privacy.label}
        <span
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
      </div>
      <p
        className={`flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors duration-300 ${
          isPrivate
            ? 'border-accent-bright/40 bg-accent-soft text-ink'
            : 'border-status-completed/35 bg-status-completed-soft text-ink'
        }`}
      >
        <svg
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

function ChatDemo({ message, reply }: { message: string; reply: string }) {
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
          {message}
        </p>
      </div>
      <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-accent-ink">
        {reply}
      </p>
    </div>
  );
}

export interface HowItWorksExamples {
  /** What is typed in the search box. */
  query: string;
  search: DemoTitle;
  progress: DemoTitle;
  chat: { message: string; reply: string };
}

/** What each section does, each step with a small example. */
export function HowItWorks({
  section,
  subtitle,
  items,
  examples,
  fourthDemo = <ProfileDemo />,
  canSave = true,
}: {
  section: SiteSection;
  subtitle: string;
  items: readonly LandingPillarCopy[];
  examples: HowItWorksExamples;
  fourthDemo?: ReactNode;
  /** Without it, the steps about saving say that they come later. */
  canSave?: boolean;
}) {
  const { t } = useI18n();
  const demos: Record<string, ReactNode> = {
    '01': <AccountDemo />,
    '02': (
      <SearchDemo
        section={section}
        query={examples.query}
        item={examples.search}
      />
    ),
    '03': <ProgressDemo section={section} item={examples.progress} />,
    '04': fourthDemo,
    '05': <PrivacyDemo />,
    '06': <ChatDemo {...examples.chat} />,
  };
  const soonSteps = canSave ? [] : ['02', '03'];

  return (
    <section className="border-t border-line bg-surface/35">
      <div className="mx-auto w-full max-w-[1920px] px-4 py-14 sm:px-6 sm:py-18 lg:px-10">
        <CinemaReveal className="space-y-2">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {t.landing.pillarsSection.title}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            {subtitle}
          </p>
        </CinemaReveal>

        <CinemaStagger className="mt-8 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))] lg:gap-5">
          {items.map((pillar) => (
            <CinemaStaggerItem key={pillar.number} className="flex min-w-0">
              <article className="velvet-surface flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border-line-strong transition duration-300 hover:border-accent-bright/45">
                <div className="flex min-h-52 flex-1 flex-col justify-center border-b border-line bg-canvas/85 p-4 sm:p-5">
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
                      {soonSteps.includes(pillar.number) ? (
                        <span className="ml-2 inline-block rounded-md bg-gold-soft px-2 py-1 align-middle text-xs font-semibold leading-none text-gold">
                          {t.landing.pillarsSection.soon}
                        </span>
                      ) : null}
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
