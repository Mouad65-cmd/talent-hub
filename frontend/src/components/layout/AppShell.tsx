'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, Lock, LogOut, ShieldAlert } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { getDefaultHomeForRole, getNavItemsForRole, RoleTopNav } from './RoleTopNav';
import { MobileBottomNav } from './MobileBottomNav';
import { clearAuthSession, getAccessToken, getStoredUser, type SessionUser } from '@/lib/apiClient';
import { ROLE_LABELS, t } from '@/lib/i18n';
import { useAppStore, type UserRole } from '@/store/useAppStore';

const ROUTE_ALLOWED_ROLES: Array<{ prefix: string; roles: UserRole[] }> = [
  { prefix: '/admin', roles: ['TENANT_ADMIN', 'SERVICE_ADMIN'] },
  { prefix: '/recruteur/pipeline', roles: ['RECRUITER', 'AGENCY', 'TENANT_ADMIN'] },
  { prefix: '/recruteur/viviers', roles: ['RECRUITER', 'AGENCY', 'TENANT_ADMIN'] },
  { prefix: '/entretiens', roles: ['RECRUITER', 'MANAGER', 'AGENCY', 'TENANT_ADMIN'] },
  { prefix: '/pilotage', roles: ['RECRUITER', 'MANAGER', 'TENANT_ADMIN', 'SERVICE_ADMIN'] },
  { prefix: '/candidat', roles: ['CANDIDATE', 'RECRUITER', 'TENANT_ADMIN', 'SERVICE_ADMIN'] },
  { prefix: '/offres', roles: ['CANDIDATE', 'RECRUITER', 'MANAGER', 'AGENCY', 'TENANT_ADMIN', 'SERVICE_ADMIN'] },
];

function isRoleAllowedOnPath(pathname: string, role: UserRole): boolean {
  const match = ROUTE_ALLOWED_ROLES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  if (!match) return true;
  return match.roles.includes(role);
}

interface AppShellProps {
  leftSummary?: React.ReactNode;
  children: React.ReactNode;
  rightIndicators?: React.ReactNode;
  fullWidth?: boolean;
  requireAuth?: boolean;
}

/**
 * TalentHub modern SaaS workspace shell:
 * Fixed dark navigation sidebar + sticky light topbar + flexible content canvas.
 */
export function AppShell({
  leftSummary,
  children,
  rightIndicators,
  fullWidth = false,
  requireAuth = true,
}: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname() || '/offres';
  const { locale, role, setRole } = useAppStore();
  const isTestEnv = process.env.NODE_ENV === 'test';

  const [authorized, setAuthorized] = useState<boolean>(() => !requireAuth || isTestEnv);
  const [roleForbidden, setRoleForbidden] = useState<boolean>(false);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const syncUser = () => setSessionUser(getStoredUser());
    syncUser();
    window.addEventListener('talenthub-auth-change', syncUser);
    return () => window.removeEventListener('talenthub-auth-change', syncUser);
  }, [pathname]);

  useEffect(() => {
    if (!requireAuth || isTestEnv) {
      setAuthorized(true);
      setRoleForbidden(false);
      return;
    }

    const checkAuthAndRole = () => {
      const token = getAccessToken();
      const user = getStoredUser();
      if (!token || !user) {
        setAuthorized(false);
        setRoleForbidden(false);
        router.replace('/login');
        return;
      }

      if (user.role !== role) {
        setRole(user.role);
      }

      setAuthorized(true);
      setRoleForbidden(!isRoleAllowedOnPath(pathname, user.role));
    };

    checkAuthAndRole();
    window.addEventListener('talenthub-auth-change', checkAuthAndRole);
    window.addEventListener('storage', checkAuthAndRole);
    return () => {
      window.removeEventListener('talenthub-auth-change', checkAuthAndRole);
      window.removeEventListener('storage', checkAuthAndRole);
    };
  }, [requireAuth, isTestEnv, pathname, role, setRole, router]);

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-elevated">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B1120] text-[#F97316]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-bold text-slate-900">{t(locale, 'authRequiredTitle')}</p>
          <p className="text-xs text-slate-500">{t(locale, 'authRedirecting')}</p>
        </div>
      </div>
    );
  }

  const isPublicCareerRoute = !isTestEnv && pathname.startsWith('/careers');
  const showSidebar = !isPublicCareerRoute;
  const navItems = getNavItemsForRole(role);

  const sidebarContent = showSidebar && (
    <aside
      aria-label={t(locale, 'navMainAria')}
      className="hidden w-60 shrink-0 flex-col justify-between border-e border-slate-800/80 bg-[#0B1120] text-slate-200 lg:sticky lg:top-0 lg:flex lg:h-screen"
    >
      <div className="flex flex-col gap-6 p-4">
        <Link href="/" className="flex items-center px-2 pt-1 transition hover:opacity-90">
          <BrandLogo variant="mark" surface="dark" subtitle={sessionUser?.tenant?.name || 'Acme Tech'} />
        </Link>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#F97316]/20 to-[#F97316]/5 text-white ring-1 ring-[#F97316]/40'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive ? 'text-[#F97316]' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{t(locale, item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-800/80 p-4">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-900/90 p-2.5 ring-1 ring-slate-800">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1F4FD8]/25 text-xs font-bold text-blue-300">
            {sessionUser ? `${sessionUser.firstName[0] ?? ''}${sessionUser.lastName[0] ?? ''}` : <Building2 className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">
              {sessionUser ? `${sessionUser.firstName} ${sessionUser.lastName}` : ROLE_LABELS[locale][role]}
            </p>
            <p className="truncate text-[10px] text-slate-400">{ROLE_LABELS[locale][role]}</p>
          </div>
          {sessionUser && (
            <button
              type="button"
              title={t(locale, 'logoutBtn')}
              onClick={() => {
                clearAuthSession();
                setSessionUser(null);
                router.replace('/login');
              }}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-[#F97316]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  if (roleForbidden) {
    return (
      <div className="flex min-h-screen bg-[#F8FAFC] pb-24 lg:pb-0">
        {sidebarContent}
        <div className="flex min-w-0 flex-1 flex-col">
          <RoleTopNav showSidebar={showSidebar} />
          <div className="mx-auto flex max-w-lg items-center justify-center px-4 pt-16">
            <div className="w-full rounded-2xl border border-red-200 bg-white p-8 text-center shadow-elevated">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-lg font-bold text-slate-900">{t(locale, 'accessDeniedTitle')}</h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {t(locale, 'accessDeniedDescPrefix')} (<strong>{ROLE_LABELS[locale][role]}</strong>){' '}
                {t(locale, 'accessDeniedDescSuffix')}
              </p>
              <div className="mt-6 flex justify-center">
                <Link
                  href={getDefaultHomeForRole(role)}
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-[#F97316] px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#EA580C]"
                >
                  {t(locale, 'backToMySpaceBtn')}
                </Link>
              </div>
            </div>
          </div>
        </div>
        <MobileBottomNav />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] pb-24 lg:pb-0">
      {sidebarContent}

      <div className="flex min-w-0 flex-1 flex-col">
        <RoleTopNav showSidebar={showSidebar} />

        <div className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-6 sm:px-6 lg:px-8">
          {fullWidth ? (
            <main className="w-full min-w-0 space-y-5">{children}</main>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_290px] lg:items-start">
              <main className="min-w-0 space-y-5">{children}</main>

              {(leftSummary || rightIndicators) && (
                <aside aria-label={t(locale, 'asideActionsAria')} className="space-y-4 lg:sticky lg:top-20">
                  {rightIndicators}
                  {leftSummary}
                </aside>
              )}
            </div>
          )}
        </div>
      </div>

      <MobileBottomNav />
    </div>
  );
}
