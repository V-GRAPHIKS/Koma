import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { isPasswordAuthEnabled } from '@/lib/auth/sign-in-methods';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getAuthWallPosters } from '@/lib/showcase/showcase-media';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.resetPassword,
  description: 'Escolhe uma nova palavra-passe para a tua conta Koma.',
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

export default async function ResetPasswordPage() {
  if (!isPasswordAuthEnabled()) {
    redirect('/login');
  }

  const posters = await getAuthWallPosters();

  return (
    <Suspense fallback={<AuthSplitSkeleton />}>
      <ResetPasswordForm posters={posters} />
    </Suspense>
  );
}
