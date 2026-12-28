import { create } from 'zustand';

export type UserRole =
  | 'CANDIDATE'
  | 'RECRUITER'
  | 'MANAGER'
  | 'AGENCY'
  | 'TENANT_ADMIN'
  | 'SERVICE_ADMIN';

export type Locale = 'fr' | 'en' | 'ar';
export type ViewStateMode = 'ready' | 'loading' | 'empty' | 'error';

export const LOCALE_STORAGE_KEY = 'talenthub_locale';

interface AppState {
  role: UserRole;
  locale: Locale;
  timezone: string;
  activeClientId: string;
  searchQuery: string;
  selectedJobId: string | null;
  viewStateMode: ViewStateMode;
  setRole: (role: UserRole) => void;
  setLocale: (locale: Locale) => void;
  setTimezone: (timezone: string) => void;
  setActiveClientId: (clientId: string) => void;
  setSearchQuery: (q: string) => void;
  setSelectedJobId: (id: string | null) => void;
  setViewStateMode: (mode: ViewStateMode) => void;
}

export const useAppStore = create<AppState>((set) => ({
  role: 'RECRUITER',
  locale: 'fr',
  timezone: 'Europe/Paris',
  activeClientId: 'acme-tech',
  searchQuery: '',
  selectedJobId: 'job-1',
  viewStateMode: 'ready',
  setRole: (role) => set({ role }),
  setLocale: (locale) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // ignore storage errors
      }
      document.documentElement.lang = locale;
      document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    }
    set({ locale });
  },
  setTimezone: (timezone) => set({ timezone }),
  setActiveClientId: (activeClientId) => set({ activeClientId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSelectedJobId: (selectedJobId) => set({ selectedJobId }),
  setViewStateMode: (viewStateMode) => set({ viewStateMode }),
}));
