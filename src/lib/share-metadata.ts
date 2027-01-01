import type { Metadata } from 'next';

/** A page that sets one of these replaces all of it, so both come whole. */
export function buildShareMetadata(
  title: string,
  description: string,
): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      title,
      description,
      siteName: 'Koma',
      locale: 'pt_PT',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}
