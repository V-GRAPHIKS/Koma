'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { KomaLogo } from '@/components/shared/koma-logo';
import { CinemaReveal } from '@/components/shared/motion-primitives';
import type {
  ShowcaseMediaId,
  ShowcaseMediaMap,
} from '@/lib/showcase/showcase-media';

interface AuthVisualPanelProps {
  showcaseMedia?: ShowcaseMediaMap;
}

interface MarqueePosterCard {
  id: ShowcaseMediaId;
  title: string;
  year: string;
  score: string;
  gradient: string;
}

const LEFT_COLUMN_POSTERS: readonly MarqueePosterCard[] = [
  {
    id: 'dune-2',
    title: 'Dune: Part Two',
    year: '2024',
    score: '9.2',
    gradient: 'from-[#1A0A0B] via-[#702632] to-[#B57C14]',
  },
  {
    id: 'frieren',
    title: 'Sousou no Frieren',
    year: '2023',
    score: '10',
    gradient: 'from-[#180E25] via-[#3F1F5C] to-[#702632]',
  },
  {
    id: 'shogun',
    title: 'Shōgun',
    year: '2024',
    score: '9.1',
    gradient: 'from-[#150B0E] via-[#531E29] to-[#40434E]',
  },
];

const RIGHT_COLUMN_POSTERS: readonly MarqueePosterCard[] = [
  {
    id: 'severance',
    title: 'Severance',
    year: '2025',
    score: '9.1',
    gradient: 'from-[#0A131E] via-[#1B3A57] to-[#40434E]',
  },
  {
    id: 'past-lives',
    title: 'Past Lives',
    year: '2023',
    score: '9.0',
    gradient: 'from-[#141321] via-[#3A2742] to-[#912F40]',
  },
  {
    id: 'apothecary',
    title: 'Kusuriya no Hitorigoto',
    year: '2024',
    score: '9.0',
    gradient: 'from-[#12161E] via-[#4C2446] to-[#912F40]',
  },
];

function MarqueePosterTile({
  card,
  posterUrl,
  hasFailed,
  onFail,
}: {
  card: MarqueePosterCard;
  posterUrl: string | null;
  hasFailed: boolean;
  onFail: (id: ShowcaseMediaId) => void;
}) {
  const showRealPoster = Boolean(posterUrl) && !hasFailed;

  return (
    <div
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br shadow-2xl ${card.gradient}`}
    >
      {showRealPoster && posterUrl ? (
        <Image
          src={posterUrl}
          alt=""
          fill
          sizes="220px"
          className="object-cover"
          onError={() => onFail(card.id)}
        />
      ) : null}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#080705]/95 via-[#080705]/45 to-transparent"
      />

      <div className="absolute right-2.5 top-2.5 z-10 inline-flex h-6 items-center rounded-md border border-[#EAB34B]/40 bg-black/70 px-1.5 font-mono text-xs font-bold tabular-nums text-[#EAB34B] backdrop-blur-md">
        ★ {card.score}
      </div>

      <div className="absolute inset-x-3 bottom-3 z-10">
        <p className="truncate font-display text-xs font-bold text-[#FFFFFA]">
          {card.title}
        </p>
        <p className="font-mono text-xs tabular-nums text-[#B4B6C2]">
          {card.year}
        </p>
      </div>
    </div>
  );
}

export function AuthVisualPanel({ showcaseMedia }: AuthVisualPanelProps) {
  const { t } = useI18n();
  const [failedImages, setFailedImages] = useState<Set<string>>(
    () => new Set(),
  );

  const markImageFailed = (imageKey: ShowcaseMediaId) => {
    setFailedImages((prev) => {
      if (prev.has(imageKey)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(imageKey);
      return next;
    });
  };

  return (
    <div className="relative hidden min-w-0 flex-col justify-between overflow-hidden border-r border-line bg-[#080705] p-10 text-[#FFFFFA] lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
      {/* Live Dual-Column Vertical Marquee Poster Wall */}
      <div
        aria-hidden="true"
        className="velvet-marquee-mask pointer-events-none absolute inset-y-0 right-4 w-[62%] overflow-hidden opacity-60 xl:right-8 xl:w-[58%]"
      >
        <div className="grid h-full grid-cols-2 gap-4">
          <div className="animate-vertical-marquee flex flex-col gap-4">
            {[...LEFT_COLUMN_POSTERS, ...LEFT_COLUMN_POSTERS].map(
              (card, idx) => (
                <MarqueePosterTile
                  key={`${card.id}-left-${idx}`}
                  card={card}
                  posterUrl={showcaseMedia?.[card.id]?.posterUrl ?? null}
                  hasFailed={failedImages.has(card.id)}
                  onFail={markImageFailed}
                />
              ),
            )}
          </div>

          <div className="animate-vertical-marquee-reverse flex flex-col gap-4">
            {[...RIGHT_COLUMN_POSTERS, ...RIGHT_COLUMN_POSTERS].map(
              (card, idx) => (
                <MarqueePosterTile
                  key={`${card.id}-right-${idx}`}
                  card={card}
                  posterUrl={showcaseMedia?.[card.id]?.posterUrl ?? null}
                  hasFailed={failedImages.has(card.id)}
                  onFail={markImageFailed}
                />
              ),
            )}
          </div>
        </div>
      </div>

      {/* Obsidian Vignette + Crimson Radial Glow for Crisp Foreground Contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#080705] via-[#080705]/92 to-[#080705]/45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080705] via-transparent to-[#080705]/80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(660px circle at 16% 24%, rgba(145, 47, 64, 0.38), transparent 64%), radial-gradient(520px circle at 82% 84%, rgba(112, 38, 50, 0.34), transparent 64%)',
        }}
      />

      {/* Top Brand Header */}
      <div className="relative z-10 flex items-center">
        <Link
          href="/"
          aria-label="Koma"
          className="group inline-flex items-center"
        >
          <KomaLogo variant="full" size="lg" showTagline surface="dark" />
        </Link>
      </div>

      {/* Foreground Editorial Headline */}
      <CinemaReveal
        immediate
        y={16}
        className="relative z-10 my-auto max-w-lg space-y-5 py-12"
      >
        <h2 className="font-display text-4xl font-extrabold tracking-tight text-[#FFFFFA] drop-shadow-sm xl:text-5xl xl:leading-[1.03]">
          {t.auth.panelTitleBefore}{' '}
          <span className="bg-gradient-to-r from-[#DF5B72] via-[#F28598] to-[#EAB34B] bg-clip-text text-transparent">
            {t.auth.panelTitleAccent}
          </span>
          {t.auth.panelTitleAfter}
        </h2>

        <p className="text-sm leading-relaxed text-[#C9CBD6] xl:text-base">
          {t.auth.panelDescription}
        </p>
      </CinemaReveal>
    </div>
  );
}
