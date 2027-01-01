import { Suspense } from 'react';
import { LandingHeroActions } from '@/components/home/landing-view';
import { HeroActionsFallback } from '@/components/home/session-fallbacks';
import { getSessionFromHeaders } from '@/lib/auth';
import type { SiteSection } from '@/types/media';

async function ResolvedHeroActions({ section }: { section?: SiteSection }) {
  const session = await getSessionFromHeaders();
  return (
    <LandingHeroActions
      username={session?.user.username ?? null}
      isPrivate={session?.user.isPrivate}
      section={section}
    />
  );
}

/** The buttons of the banner, as in the last page until the session is known. */
export function SessionHeroActions({ section }: { section?: SiteSection }) {
  return (
    <Suspense fallback={<HeroActionsFallback section={section} />}>
      <ResolvedHeroActions section={section} />
    </Suspense>
  );
}
