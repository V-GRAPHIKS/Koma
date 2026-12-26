'use client';

import type { CatalogPreviewCardCopy } from '@/lib/i18n/types';

interface CatalogCardDetailsProps {
  card: CatalogPreviewCardCopy;
  ariaPrefix: string;
}

/**
 * `cover` sits on a 2:3 poster: type scales with its width (`cqw`) so the
 * content fills it at every grid size. `row` is the short, wide card of the
 * filtered views, with fixed sizes.
 */
const CARD_DETAILS_STYLES = {
  cover: {
    panel: 'p-[clamp(8px,6.5cqw,18px)]',
    body: 'justify-between gap-[clamp(3px,3cqw,10px)]',
    heading: 'space-y-[clamp(2px,2cqw,6px)]',
    title:
      'line-clamp-2 text-[length:clamp(13px,10cqw,24px)] font-extrabold leading-[1.1]',
    meta: 'text-[length:clamp(10px,6.2cqw,14px)]',
    genres:
      'line-clamp-2 hidden text-[length:clamp(10px,6.2cqw,14px)] @[10rem]:[display:-webkit-box]',
    middle: 'flex-1',
    synopsis:
      'line-clamp-[9] text-[length:clamp(10.5px,7.2cqw,16px)] leading-[1.32]',
    credit:
      'line-clamp-2 hidden pt-[clamp(4px,3cqw,10px)] text-[length:clamp(10px,5.6cqw,13px)] @[10rem]:[display:-webkit-box]',
  },
  row: {
    panel: 'p-3',
    body: 'justify-center gap-1',
    heading: 'space-y-0.5',
    title:
      'line-clamp-1 text-base font-extrabold leading-tight @[32rem]:text-xl',
    meta: 'text-[11px] @[32rem]:text-[13px]',
    genres: 'line-clamp-1 text-[11px] @[32rem]:text-[13px]',
    middle: 'flex-none',
    synopsis:
      'line-clamp-4 text-xs leading-[1.35] @[26rem]:text-[13px] @[32rem]:text-[15px]',
    credit:
      'line-clamp-1 hidden pt-1 text-[11px] @[17rem]:[display:-webkit-box] @[32rem]:text-xs',
  },
} as const;

const PANEL_HIDDEN_CLASSES =
  'invisible opacity-0 group-hover:visible group-hover:opacity-100 group-has-focus-visible:visible group-has-focus-visible:opacity-100';

/**
 * Details layer covering a landing catalog card. The parent must be `relative`,
 * `group` and `@container`.
 */
export function CatalogCardDetails({
  card,
  ariaPrefix,
  onOpen,
  variant = 'cover',
}: CatalogCardDetailsProps & {
  onOpen: () => void;
  variant?: keyof typeof CARD_DETAILS_STYLES;
}) {
  const styles = CARD_DETAILS_STYLES[variant];

  return (
    <>
      <div
        className={`pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit] bg-black/[0.94] text-left text-[#FFFFFA] backdrop-blur-sm transition-all duration-300 ease-out motion-reduce:transition-none ${styles.panel} ${PANEL_HIDDEN_CLASSES}`}
      >
        <div
          className={`flex h-full translate-y-4 flex-col transition-transform duration-300 ease-out group-hover:translate-y-0 group-has-focus-visible:translate-y-0 motion-reduce:transition-none ${styles.body}`}
        >
          <div className={styles.heading}>
            <p className={`font-display tracking-tight ${styles.title}`}>
              {card.title}
            </p>

            <p
              className={`flex flex-wrap items-center gap-x-1.5 font-mono font-semibold leading-snug tabular-nums text-[#FFFFFA]/80 ${styles.meta}`}
            >
              <span className="text-[#EAB34B]">★ {card.score}</span>
              <span>{card.year}</span>
              <span>{card.runtime}</span>
            </p>

            <p
              className={`font-semibold leading-snug text-[#F28598] ${styles.genres}`}
            >
              {card.genres}
            </p>
          </div>

          <div
            className={`flex min-h-0 flex-col justify-center overflow-hidden ${styles.middle}`}
          >
            <p className={`text-[#FFFFFA]/95 ${styles.synopsis}`}>
              {card.synopsis}
            </p>
          </div>

          <p
            className={`border-t border-white/15 leading-snug text-[#FFFFFA]/70 ${styles.credit}`}
          >
            {card.credit}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={`${ariaPrefix} ${card.title}`}
        className="absolute inset-0 z-30 cursor-pointer rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-bright"
      />
    </>
  );
}
