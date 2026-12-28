import { Suspense } from 'react';
import {
  LandingFinalActions,
  LandingView,
} from '@/components/home/landing-view';
import { SessionHeroActions } from '@/components/home/session-hero-actions';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  getHeroShowcasePool,
  getLandingSearchRecommendations,
  getShowcaseMedia,
} from '@/lib/showcase/showcase-media';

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
      heroCtaSlot={<SessionHeroActions />}
      finalCtaSlot={
        <Suspense fallback={<LandingFinalActions username={null} />}>
          <ResolvedFinalActions />
        </Suspense>
      }
    />
  );
}
