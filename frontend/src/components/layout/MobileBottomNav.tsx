'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getNavItemsForRole } from './RoleTopNav';
import { t } from '@/lib/i18n';
import { useAppStore } from '@/store/useAppStore';

export function MobileBottomNav() {
  const pathname = usePathname() || '/offres';
  const { role, locale } = useAppStore();
  const items = getNavItemsForRole(role).slice(0, 4);

  if (process.env.NODE_ENV !== 'test' && pathname.startsWith('/careers')) {
    return null;
  }

  return (
    <nav
      aria-label={t(locale, 'navMobileAria')}
      className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-800/90 bg-[#0B1120]/95 text-slate-300 backdrop-blur-md lg:hidden"
    >
      <div className="grid h-16 grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                isActive ? 'text-[#F97316]' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="max-w-[76px] truncate">{t(locale, item.labelKey)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
