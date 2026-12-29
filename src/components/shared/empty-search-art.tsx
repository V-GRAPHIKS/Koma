import type { ReactNode } from 'react';
import type { SiteSection } from '@/types/media';

const INK = 'var(--ink-primary)';
const RED = 'var(--accent-bright)';
const GOLD = 'var(--gold)';
const FILL = 'var(--bg-elevated)';

const ART: Record<SiteSection, ReactNode> = {
  // A clapperboard, open, with a blank take.
  entertainment: (
    <>
      <g transform="rotate(-14 24 52)">
        <rect x="24" y="38" width="88" height="14" rx="3" fill={FILL} stroke={INK} />
        <path d="M40 38l-8 14M60 38l-8 14M80 38l-8 14M100 38l-8 14" stroke={RED} strokeWidth="5" />
      </g>
      <rect x="24" y="56" width="88" height="58" rx="6" fill={FILL} stroke={INK} />
      <path d="M24 72h88" stroke={INK} strokeOpacity="0.5" />
      <path d="M36 64h18M64 64h12M86 64h14" stroke={INK} strokeOpacity="0.5" />
      <path d="M61 83l17 10-17 10z" fill={GOLD} stroke={GOLD} />
    </>
  ),
  // An open book with nothing but a ribbon and faint lines.
  books: (
    <>
      <path d="M70 46C58 36 40 34 20 37v66c20-3 38-1 50 9 12-10 30-12 50-9V37c-20-3-38-1-50 9z" fill={FILL} stroke={INK} />
      <path d="M70 46v66" stroke={INK} />
      <path d="M31 52c10-1 20 0 28 4M31 66c10-1 20 0 28 4M31 80c10-1 20 0 28 4" stroke={INK} strokeOpacity="0.4" />
      <path d="M81 56c4-2 7-3 11-4M81 70c4-2 7-3 11-4M81 84c8-4 18-5 28-4" stroke={INK} strokeOpacity="0.4" />
      <path d="M98 35v34l6-6 6 6V36" fill={RED} stroke={RED} />
      <path d="M52 16h.01M70 24V12M88 16h.01" stroke={GOLD} strokeWidth="4" />
    </>
  ),
  // A gamepad with its cable unplugged.
  games: (
    <>
      <path d="M70 46V34c0-9 16-9 16-18" stroke={INK} strokeOpacity="0.5" />
      <path d="M81 16h10V7H81z" fill={GOLD} stroke={GOLD} />
      <path d="M44 46h52c14 0 21 10 24 27l4 22c2 13-13 19-21 9L92 92H48l-11 12c-8 10-23 4-21-9l4-22c3-17 10-27 24-27z" fill={FILL} stroke={INK} />
      <path d="M45 59v18M36 68h18" stroke={RED} strokeWidth="6" />
      <circle cx="96" cy="59" r="4" fill={GOLD} />
      <circle cx="105" cy="68" r="4" fill={RED} />
      <circle cx="96" cy="77" r="4" fill={GOLD} />
      <circle cx="87" cy="68" r="4" fill={RED} />
      <path d="M66 68h8" stroke={INK} strokeOpacity="0.6" />
    </>
  ),
};

/** Shown when a search finds nothing: each section has its own drawing. */
export function EmptySearchArt({ section }: { section: SiteSection }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 140 128"
      fill="none"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-32 w-36 shrink-0"
    >
      {ART[section]}
    </svg>
  );
}
