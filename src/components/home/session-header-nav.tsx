import { Suspense } from 'react';
import { LandingHeaderNav } from '@/components/home/landing-header-nav';
import { RememberVisitor } from '@/components/home/remember-visitor';
import { HeaderNavFallback } from '@/components/home/session-fallbacks';
import { getSessionFromHeaders } from '@/lib/auth';

async function ResolvedHeaderNav() {
  const session = await getSessionFromHeaders();
  if (!session) {
    return (
      <>
        <RememberVisitor />
        <LandingHeaderNav user={null} />
      </>
    );
  }
  return (
    <LandingHeaderNav
      user={{
        name: session.user.name,
        username: session.user.username,
        avatarUrl: session.user.avatarUrl,
        isPrivate: session.user.isPrivate,
      }}
    />
  );
}

/** Header actions of whoever is signed in, streamed into the static page. */
export function SessionHeaderNav() {
  return (
    <Suspense fallback={<HeaderNavFallback />}>
      <ResolvedHeaderNav />
    </Suspense>
  );
}
