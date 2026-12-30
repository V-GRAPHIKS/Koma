import { LandingView } from '@/components/home/landing-view';
import { SessionFinalActions } from '@/components/home/session-final-actions';
import { SessionHeroActions } from '@/components/home/session-hero-actions';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { getFilmRows } from '@/lib/showcase/film-rows';
import {
  getHeroShowcasePool,
  getLandingSearchRecommendations,
  getShowcaseMedia,
} from '@/lib/showcase/showcase-media';

export default async function HomePage() {
  const [showcaseMedia, heroPool, filmRows, searchRecommendations] =
    await Promise.all([
      getShowcaseMedia(),
      getHeroShowcasePool(),
      getFilmRows(),
      getLandingSearchRecommendations(),
    ]);

  return (
    <LandingView
      showcaseMedia={showcaseMedia}
      heroPool={heroPool}
      filmRows={filmRows}
      searchRecommendations={searchRecommendations}
      headerNavSlot={<SessionHeaderNav />}
      heroCtaSlot={<SessionHeroActions />}
      finalCtaSlot={<SessionFinalActions />}
    />
  );
}
