import { Suspense } from 'react';
import { LandingHeaderNav } from '@/components/home/landing-header-nav';
import { getSessionFromHeaders } from '@/lib/auth';

async function ResolvedHeaderNav() {
  const session = await getSessionFromHeaders();
  return (
    <LandingHeaderNav
      user={
        session
          ? {
              name: session.user.name,
              username: session.user.username,
              avatarUrl: session.user.avatarUrl,
              isPrivate: session.user.isPrivate,
            }
          : null
      }
    />
  );
}

/** Header actions of whoever is signed in, streamed into the static page. */
export function SessionHeaderNav() {
  return (
    <Suspense fallback={<LandingHeaderNav user={null} />}>
      <ResolvedHeaderNav />
    </Suspense>
  );
}
