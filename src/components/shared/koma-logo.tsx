'use client';

import { KOMA_MARK_PATHS } from '@/components/shared/koma-mark-paths';

export type KomaLogoVariant = 'full' | 'mark' | 'wordmark';
export type KomaLogoSize = 'sm' | 'md' | 'lg';
export type KomaLogoSurface = 'auto' | 'dark';

interface KomaMarkProps {
  size?: KomaLogoSize;
  className?: string;
}

interface KomaLogoProps {
  variant?: KomaLogoVariant;
  size?: KomaLogoSize;
  surface?: KomaLogoSurface;
  className?: string;
}

const MARK_DIMENSIONS: Record<KomaLogoSize, { px: number; cls: string }> = {
  sm: { px: 28, cls: 'h-7 w-7' },
  md: { px: 32, cls: 'h-8 w-8' },
  lg: { px: 40, cls: 'h-10 w-10' },
};

const WORDMARK_CLASSES: Record<KomaLogoSize, { gap: string; text: string }> = {
  sm: { gap: 'gap-2', text: 'text-base' },
  md: { gap: 'gap-2.5', text: 'text-[18px]' },
  lg: { gap: 'gap-3', text: 'text-[22px]' },
};

export function KomaMark({ size = 'md', className = '' }: KomaMarkProps) {
  const dim = MARK_DIMENSIONS[size];

  return (
    <svg
      aria-hidden="true"
      width={dim.px}
      height={dim.px}
      viewBox="0 0 40 40"
      fill="none"
      className={`${dim.cls} shrink-0 transition duration-300 group-hover:drop- ${className}`}
    >
      {KOMA_MARK_PATHS.map((path) => (
        <path key={path.d} {...path} />
      ))}
    </svg>
  );
}

export function KomaLogo({
  variant = 'full',
  size = 'md',
  surface = 'auto',
  className = '',
}: KomaLogoProps) {
  const styles = WORDMARK_CLASSES[size];

  if (variant === 'mark') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${className}`}
      >
        <KomaMark size={size} />
      </span>
    );
  }

  const primaryTone = surface === 'dark' ? 'text-[#FFFFFA]' : 'text-ink';
  const accentTone =
    surface === 'dark' ? 'text-[#DF5B72]' : 'text-accent-bright';

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap leading-none select-none ${styles.gap} ${className}`}
    >
      {variant === 'full' ? <KomaMark size={size} /> : null}

      <span className="flex flex-col justify-center">
        <span
          className={`inline-flex items-start font-display font-extrabold uppercase tracking-[-0.04em] leading-none ${styles.text}`}
        >
          <span className={primaryTone}>KO</span>
          <span className={accentTone}>MA</span>
        </span>

      </span>
    </span>
  );
}
