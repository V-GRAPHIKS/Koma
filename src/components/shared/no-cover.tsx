'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { getNoCover } from '@/lib/no-cover';

/** Fills the place of a cover that does not exist. */
export function NoCover({ seed }: { seed: string }) {
  const { t } = useI18n();
  return (
    <span
      className="@container flex h-full w-full items-center justify-center bg-cover bg-center"
      style={{ backgroundImage: `url("${getNoCover(seed).url}")` }}
    >
      <span className="max-w-[92%] rounded-[0.5em] bg-black/65 px-[0.6em] py-[0.35em] text-center text-[clamp(9px,11cqw,26px)] font-bold leading-tight text-white">
        {t.library.card.noPoster}
      </span>
    </span>
  );
}
