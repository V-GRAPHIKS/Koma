import { Suspense } from 'react';
import { LandingFinalActions } from '@/components/home/final-cta';
import { FinalActionsFallback } from '@/components/home/session-fallbacks';
import { getSessionFromHeaders } from '@/lib/auth';
import type { SiteSection } from '@/types/media';

async function ResolvedFinalActions({ section }: { section?: SiteSection }) {
  const session = await getSessionFromHeaders();
  return (
    <LandingFinalActions
      username={session?.user.username ?? null}
      section={section}
    />
  );
}

/** The buttons of the last banner, as in the last page until the session is known. */
export function SessionFinalActions({ section }: { section?: SiteSection }) {
  return (
    <Suspense fallback={<FinalActionsFallback section={section} />}>
      <ResolvedFinalActions section={section} />
    </Suspense>
  );
}
