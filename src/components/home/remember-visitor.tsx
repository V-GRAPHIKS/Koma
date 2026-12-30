'use client';

import { useEffect } from 'react';
import { rememberUser } from '@/components/shared/last-user';

/** The session was checked and there is none. */
export function RememberVisitor() {
  useEffect(() => rememberUser(null), []);
  return null;
}
