'use client';

import { motion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import {
  pickRotationSet,
  useReloadRotationIndex,
} from '@/components/home/use-reload-rotation';
import { useI18n } from '@/components/providers/preferences-provider';
import { KomaLogo } from '@/components/shared/koma-logo';
import { CinemaReveal } from '@/components/shared/motion-primitives';
import type { AuthWallPoster } from '@/lib/showcase/showcase-media';

interface AuthVisualPanelProps {
  posters: readonly AuthWallPoster[];
}

const POSTERS_PER_VISIT = 10;
const ROTATION_STORAGE_KEY = 'koma-auth-posters';

function MarqueePosterTile({ poster }: { poster: AuthWallPoster }) {
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#180E25] via-[#3F1F5C] to-[#702632] shadow-2xl">
      {hasFailed ? null : (
        <Image
          src={poster.posterUrl}
          alt=""
          fill
          sizes="220px"
          className="object-cover"
          onError={() => setHasFailed(true)}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#080705]/95 via-[#080705]/45 to-transparent"
      />

      <div className="absolute right-2.5 top-2.5 z-10 inline-flex h-6 items-center rounded-md border border-[#EAB34B]/40 bg-black/70 px-1.5 text-xs font-bold tabular-nums text-[#EAB34B] backdrop-blur-md">
        ★ {poster.score}
      </div>

      <div className="absolute inset-x-3 bottom-3 z-10">
        <p className="truncate font-display text-xs font-bold text-[#FFFFFA]">
          {poster.title}
        </p>
        <p className="text-xs tabular-nums text-[#B4B6C2]">
          {poster.year}
        </p>
      </div>
    </div>
  );
}

/** The posters twice in a row, so the loop has no visible seam. */
function MarqueeColumn({
  posters,
  animationClass,
}: {
  posters: readonly AuthWallPoster[];
  animationClass: string;
}) {
  return (
    <div className={`${animationClass} flex flex-col gap-4 self-start pb-4`}>
      {[...posters, ...posters].map((poster, index) => (
        <MarqueePosterTile key={`${poster.id}-${index}`} poster={poster} />
      ))}
    </div>
  );
}

export function AuthVisualPanel({ posters }: AuthVisualPanelProps) {
  const { t } = useI18n();
  const setIndex = useReloadRotationIndex(
    ROTATION_STORAGE_KEY,
    Math.ceil(posters.length / POSTERS_PER_VISIT),
    { advanceOnReturn: true },
  );
  // Nothing until the set is known, so one set never flashes before another.
  const visiblePosters =
    setIndex === null
      ? []
      : pickRotationSet(posters, setIndex, POSTERS_PER_VISIT);
  const middle = Math.ceil(visiblePosters.length / 2);

  return (
    <div className="relative hidden min-w-0 flex-col justify-between overflow-hidden border-r border-line bg-[#080705] p-10 text-[#FFFFFA] lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
      {/* Live Dual-Column Vertical Marquee Poster Wall */}
      <div
        aria-hidden="true"
        className="velvet-marquee-mask pointer-events-none absolute inset-y-0 right-4 w-[62%] overflow-hidden xl:right-8 xl:w-[58%]"
      >
        {visiblePosters.length > 0 ? (
          <motion.div
            key={setIndex}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="grid h-full grid-cols-2 gap-4"
          >
            <MarqueeColumn
              posters={visiblePosters.slice(0, middle)}
              animationClass="animate-vertical-marquee"
            />
            <MarqueeColumn
              posters={visiblePosters.slice(middle)}
              animationClass="animate-vertical-marquee-reverse"
            />
          </motion.div>
        ) : null}
      </div>

      {/* Obsidian Vignette + Crimson Radial Glow for Crisp Foreground Contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#080705] via-[#080705]/80 to-[#080705]/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080705]/80 via-transparent to-[#080705]/60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(660px circle at 16% 24%, rgba(145, 47, 64, 0.24), transparent 64%), radial-gradient(520px circle at 82% 84%, rgba(112, 38, 50, 0.18), transparent 64%)',
        }}
      />

      {/* Top Brand Header */}
      <div className="relative z-10 flex items-center">
        <Link
          href="/"
          aria-label="Koma"
          className="group inline-flex items-center"
        >
          <KomaLogo variant="full" size="lg" surface="dark" />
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
          <span className="text-[#E8708A]">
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
