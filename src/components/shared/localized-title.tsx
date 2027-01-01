'use client';

import { useEffect } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { translatePageTitle } from '@/lib/i18n/page-titles';

/**
 * Pages are prerendered in Portuguese and the language lives in the browser,
 * so the tab title is translated there, also when Next changes it on navigation.
 */
export function LocalizedTitle() {
  const { locale } = useI18n();

  useEffect(() => {
    const apply = () => {
      const translated = translatePageTitle(document.title, locale);
      if (translated !== document.title) {
        document.title = translated;
      }
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [locale]);

  return null;
}
