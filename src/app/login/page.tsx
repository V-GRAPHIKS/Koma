import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/login-form';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  getSignInMethods,
  type SignInMethods,
} from '@/lib/auth/sign-in-methods';
import { dictionaries } from '@/lib/i18n/dictionaries';
import {
  getAuthWallPosters,
  type AuthWallPoster,
} from '@/lib/showcase/showcase-media';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.login,
  description: 'Entra na tua conta Koma.',
};

function AuthSplitSkeleton() {
  return (
    <div className="grid min-h-screen w-full flex-1 bg-canvas lg:grid-cols-12">
      <div className="hidden border-r border-line bg-surface p-12 lg:col-span-6 lg:block xl:col-span-7">
        <div className="velvet-shimmer h-full rounded-3xl" />
      </div>
      <div className="flex items-center justify-center px-4 py-12 lg:col-span-6 xl:col-span-5">
        <div className="velvet-shimmer h-96 w-full max-w-md rounded-3xl border border-line" />
      </div>
    </div>
  );
}

async function GuestOnlyLogin({
  posters,
  methods,
}: {
  posters: AuthWallPoster[];
  methods: SignInMethods;
}) {
  const session = await getSessionFromHeaders();
  if (session) {
    redirect('/library');
  }
  return <LoginForm posters={posters} methods={methods} />;
}

export default async function LoginPage() {
  const posters = await getAuthWallPosters();
  const methods = getSignInMethods();

  return (
    <Suspense fallback={<AuthSplitSkeleton />}>
      <GuestOnlyLogin
        posters={posters}
        methods={methods}
      />
    </Suspense>
  );
}
