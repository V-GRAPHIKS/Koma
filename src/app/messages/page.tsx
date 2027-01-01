import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { MessagesView } from '@/components/messages/messages-view';
import { getSessionFromHeaders } from '@/lib/auth';
import { dictionaries } from '@/lib/i18n/dictionaries';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.messages,
  robots: { index: false },
};

async function AuthenticatedMessages() {
  const session = await getSessionFromHeaders();
  if (!session) {
    redirect('/login');
  }

  return (
    <MessagesView
      user={{
        name: session.user.name,
        username: session.user.username,
        avatarUrl: session.user.avatarUrl,
        isPrivate: session.user.isPrivate,
      }}
    />
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="h-dvh bg-canvas" />}>
      <AuthenticatedMessages />
    </Suspense>
  );
}
