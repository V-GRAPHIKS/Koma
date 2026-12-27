import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { RegisterForm } from '@/components/auth/register-form';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  getSignInMethods,
  type SignInMethods,
} from '@/lib/auth/sign-in-methods';
import {
  getShowcaseMedia,
  type ShowcaseMediaMap,
} from '@/lib/showcase/showcase-media';

export const metadata: Metadata = {
  title: 'Criar conta — Koma',
  description: 'Cria uma conta grátis para guardares filmes, séries e anime.',
};

function AuthSplitSkeleton() {
  return (
    <div className="grid min-h-screen w-full flex-1 bg-canvas lg:grid-cols-12">
      <div className="hidden border-r border-line bg-surface p-12 lg:col-span-6 lg:block xl:col-span-7">
        <div className="velvet-shimmer h-full rounded-3xl" />
      </div>
      <div className="flex items-center justify-center px-4 py-12 lg:col-span-6 xl:col-span-5">
        <div className="velvet-shimmer h-[520px] w-full max-w-md rounded-3xl border border-line" />
      </div>
    </div>
  );
}

async function GuestOnlyRegister({
  showcaseMedia,
  methods,
}: {
  showcaseMedia: ShowcaseMediaMap;
  methods: SignInMethods;
}) {
  const session = await getSessionFromHeaders();
  if (session) {
    redirect('/library');
  }
  return <RegisterForm showcaseMedia={showcaseMedia} methods={methods} />;
}

export default async function RegisterPage() {
  const showcaseMedia = await getShowcaseMedia();
  const methods = getSignInMethods();

  return (
    <Suspense fallback={<AuthSplitSkeleton />}>
      <GuestOnlyRegister
        showcaseMedia={showcaseMedia}
        methods={methods}
      />
    </Suspense>
  );
}
