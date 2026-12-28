import { Suspense } from 'react';
import {
  LandingFinalActions,
  LandingHeroActions,
  LandingView,
} from '@/components/home/landing-view';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  getHeroShowcasePool,
  getLandingSearchRecommendations,
  getShowcaseMedia,
} from '@/lib/showcase/showcase-media';

async function ResolvedHeroActions() {
  const session = await getSessionFromHeaders();
  return (
    <LandingHeroActions
      username={session?.user.username ?? null}
      isPrivate={session?.user.isPrivate}
    />
  );
}

async function ResolvedFinalActions() {
  const session = await getSessionFromHeaders();
  return <LandingFinalActions username={session?.user.username ?? null} />;
}

export default async function HomePage() {
  const [showcaseMedia, heroPool, searchRecommendations] = await Promise.all([
    getShowcaseMedia(),
    getHeroShowcasePool(),
    getLandingSearchRecommendations(),
  ]);

  return (
    <LandingView
      showcaseMedia={showcaseMedia}
      heroPool={heroPool}
      searchRecommendations={searchRecommendations}
      headerNavSlot={<SessionHeaderNav />}
      heroCtaSlot={
        <Suspense fallback={<LandingHeroActions username={null} />}>
          <ResolvedHeroActions />
        </Suspense>
      }
      finalCtaSlot={
        <Suspense fallback={<LandingFinalActions username={null} />}>
          <ResolvedFinalActions />
        </Suspense>
      }
    />
  );
}
