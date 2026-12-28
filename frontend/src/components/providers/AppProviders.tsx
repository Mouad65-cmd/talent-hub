'use client';

import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LOCALE_STORAGE_KEY, useAppStore, type Locale } from '@/store/useAppStore';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );

  const locale = useAppStore((s) => s.locale);
  const setLocale = useAppStore((s) => s.setLocale);

  useEffect(() => {
    try {
      const saved = window.localStorage?.getItem(LOCALE_STORAGE_KEY) as Locale | null;
      if (saved && (saved === 'fr' || saved === 'en' || saved === 'ar') && saved !== locale) {
        setLocale(saved);
      }
    } catch {
      // ignore storage errors in restricted environments
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
