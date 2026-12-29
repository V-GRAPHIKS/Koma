'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { getNoCover } from '@/lib/no-cover';

/** Fills the place of a cover that does not exist, with one word on each line. */
export function NoCover({ seed }: { seed: string }) {
  const { t } = useI18n();
  return (
    <span
      className="@container flex h-full w-full items-center justify-center bg-cover bg-center"
      style={{ backgroundImage: `url("${getNoCover(seed).url}")` }}
    >
      <span className="w-min text-center font-display text-[29cqw] font-extrabold leading-[0.95] tracking-tight text-white [text-shadow:0_0.03em_0.05em_rgb(0_0_0/0.7),0_0.06em_0.3em_rgb(0_0_0/0.75)]">
        {t.library.card.noPoster}
      </span>
    </span>
  );
}
