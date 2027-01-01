'use client';

import type { ReactNode } from 'react';
import { LandingFinalActions } from '@/components/home/final-cta';
import { LandingHeaderNav } from '@/components/home/landing-header-nav';
import { LandingHeroActions } from '@/components/home/landing-view';
import { useLastUser } from '@/components/shared/last-user';
import type { SiteSection } from '@/types/media';

/** Keeps the space, without buttons that may be for someone else. */
function Unknown({ children }: { children: ReactNode }) {
  return <div className="invisible">{children}</div>;
}

export function HeaderNavFallback() {
  const user = useLastUser();
  return user === undefined ? (
    <Unknown>
      <LandingHeaderNav user={null} />
    </Unknown>
  ) : (
    <LandingHeaderNav user={user} />
  );
}

export function HeroActionsFallback({ section }: { section?: SiteSection }) {
  const user = useLastUser();
  return user === undefined ? (
    <Unknown>
      <LandingHeroActions username={null} />
    </Unknown>
  ) : (
    <LandingHeroActions
      username={user?.username ?? null}
      isPrivate={user?.isPrivate}
      section={section}
    />
  );
}

export function FinalActionsFallback({ section }: { section?: SiteSection }) {
  const user = useLastUser();
  return user === undefined ? (
    <Unknown>
      <LandingFinalActions username={null} />
    </Unknown>
  ) : (
    <LandingFinalActions username={user?.username ?? null} section={section} />
  );
}
