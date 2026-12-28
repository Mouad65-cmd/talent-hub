'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  FileCheck2,
  Globe,
  Kanban,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { ROLE_LABELS, t } from '@/lib/i18n';
import { BrandLogo } from './BrandLogo';
import { apiRequest, clearAuthSession, getAccessToken, getStoredUser, type SessionUser } from '@/lib/apiClient';
import { useAppStore, type Locale, type UserRole } from '@/store/useAppStore';
import { CLIENT_TENANTS } from '@/data/mockJobs';

export interface NavItem {
  key: string;
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
}

export function getNavItemsForRole(role: UserRole): NavItem[] {
  switch (role) {
    case 'CANDIDATE':
      return [
        { key: 'career', href: '/careers/acme-tech', labelKey: 'navCareer', icon: Briefcase, active: true },
        { key: 'apps', href: '/candidat', labelKey: 'navApplications', icon: FileCheck2 },
        { key: 'offers', href: '/offres', labelKey: 'navOffers', icon: UserCircle2 },
      ];
    case 'MANAGER':
      return [
        { key: 'offers', href: '/offres', labelKey: 'navOffers', icon: Briefcase, active: true },
        { key: 'interviews', href: '/entretiens', labelKey: 'navInterviews', icon: Calendar },
        { key: 'reports', href: '/pilotage', labelKey: 'navReports', icon: FileCheck2 },
      ];
    case 'AGENCY':
      return [
        { key: 'offers', href: '/offres', labelKey: 'navOffers', icon: Briefcase, active: true },
        { key: 'pipeline', href: '/recruteur/pipeline', labelKey: 'navPipeline', icon: Kanban },
        { key: 'pool', href: '/recruteur/viviers', labelKey: 'navPool', icon: Users },
      ];
    case 'TENANT_ADMIN':
      return [
        { key: 'offers', href: '/offres', labelKey: 'navOffers', icon: Briefcase, active: true },
        { key: 'pipeline', href: '/recruteur/pipeline', labelKey: 'navPipeline', icon: Kanban },
        { key: 'reports', href: '/pilotage', labelKey: 'navReports', icon: FileCheck2 },
        { key: 'admin', href: '/admin', labelKey: 'navAdmin', icon: Settings },
      ];
    case 'SERVICE_ADMIN':
      return [
        { key: 'admin', href: '/admin', labelKey: 'navAdmin', icon: ShieldCheck, active: true },
        { key: 'offers', href: '/offres', labelKey: 'navOffers', icon: Building2 },
        { key: 'reports', href: '/pilotage', labelKey: 'navReports', icon: FileCheck2 },
      ];
    case 'RECRUITER':
    default:
      return [
        { key: 'offers', href: '/offres', labelKey: 'navOffers', icon: Briefcase, active: true },
        { key: 'pipeline', href: '/recruteur/pipeline', labelKey: 'navPipeline', icon: Kanban },
        { key: 'pool', href: '/recruteur/viviers', labelKey: 'navPool', icon: Users },
        { key: 'interviews', href: '/entretiens', labelKey: 'navInterviews', icon: Calendar },
        { key: 'reports', href: '/pilotage', labelKey: 'navReports', icon: FileCheck2 },
      ];
  }
}

export function getDefaultHomeForRole(role: UserRole): string {
  if (role === 'SERVICE_ADMIN') return '/admin';
  if (role === 'CANDIDATE') return '/candidat';
  return '/offres';
}

export function RoleTopNav({ showSidebar = false }: { showSidebar?: boolean }) {
  const {
    role,
    locale,
    timezone,
    activeClientId,
    searchQuery,
    setRole,
    setLocale,
    setTimezone,
    setActiveClientId,
    setSearchQuery,
  } = useAppStore();

  const pathname = usePathname() || '/offres';
  const router = useRouter();
  const navItems = getNavItemsForRole(role);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePopover, setActivePopover] = useState<'messages' | 'notifications' | null>(null);
  const [recentMessages, setRecentMessages] = useState<Array<{ id: string; recipient: string; subject: string; sentAt: string }>>([]);
  const [recentNotifs, setRecentNotifs] = useState<Array<{ id: string; action: string; resourceType: string; createdAt: string }>>([]);
  const isPublicGuestView = process.env.NODE_ENV !== 'test' && pathname.startsWith('/careers');

  async function togglePopover(kind: 'messages' | 'notifications') {
    if (activePopover === kind) {
      setActivePopover(null);
      return;
    }
    setActivePopover(kind);
    if (process.env.NODE_ENV === 'test' || !getAccessToken()) return;
    try {
      if (kind === 'messages') {
        const res = await apiRequest<{ items: Array<{ id: string; recipient: string; subject: string; sentAt: string }> }>('/admin/messages');
        setRecentMessages(res.items.slice(0, 5));
      } else {
        const res = await apiRequest<{ items: Array<{ id: string; action: string; resourceType: string; createdAt: string }> }>('/admin/audit-logs');
        setRecentNotifs(res.items.slice(0, 5));
      }
    } catch {
      // Role without audit/messages permission sees empty fallback gracefully
    }
  }

  useEffect(() => {
    const syncUser = () => {
      const user = getStoredUser();
      setSessionUser(user);
      if (user && process.env.NODE_ENV !== 'test') {
        setRole(user.role);
      }
    };
    syncUser();
    window.addEventListener('talenthub-auth-change', syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener('talenthub-auth-change', syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, [pathname, setRole]);

  const useLightTopbar = showSidebar && !isPublicGuestView;

  return (
    <header
      className={
        useLightTopbar
          ? 'sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 text-slate-900 backdrop-blur-md'
          : 'sticky top-0 z-40 border-b border-slate-800/80 bg-[#0B1120]/95 text-white shadow-nav backdrop-blur-md'
      }
    >
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-6">
        {/* Brand Logo (shown on mobile or when sidebar is hidden) + Search */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            href="/"
            className={`flex shrink-0 items-center rounded-lg px-1 py-1 transition hover:opacity-90 ${
              useLightTopbar ? 'lg:hidden' : ''
            }`}
          >
            <BrandLogo
              variant="mark"
              surface={useLightTopbar ? 'light' : 'dark'}
              size="sm"
              hideTextOnMobile
            />
          </Link>

          {!isPublicGuestView && (
            <div className="relative hidden w-60 md:block lg:w-80">
              <Search
                className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label={t(locale, 'searchPlaceholder')}
                placeholder={t(locale, 'searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={
                  useLightTopbar
                    ? 'h-9 w-full rounded-xl border border-slate-200 bg-slate-50/80 pe-3 ps-9 text-xs text-slate-900 placeholder:text-slate-400 transition focus:border-[#1F4FD8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1F4FD8]/15 sm:text-sm'
                    : 'h-9 w-full rounded-lg border border-slate-700/80 bg-slate-900/90 pe-3 ps-9 text-xs text-white placeholder:text-slate-400 transition focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/30 sm:text-sm'
                }
              />
            </div>
          )}
        </div>

        {/* Inline nav when sidebar is not displayed (public career page) */}
        {!isPublicGuestView && !useLightTopbar && (
          <nav aria-label={t(locale, 'navMainAria')} className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all xl:text-sm ${
                    isActive
                      ? 'bg-[#F97316]/15 text-[#FDBA74] ring-1 ring-[#F97316]/30'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-[#F97316]' : ''}`} aria-hidden="true" />
                  <span>{t(locale, item.labelKey)}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {!isPublicGuestView && role === 'AGENCY' && (
            <select
              aria-label={t(locale, 'agencyClientAria')}
              value={activeClientId}
              onChange={(e) => setActiveClientId(e.target.value)}
              className={
                useLightTopbar
                  ? 'hidden h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 sm:block'
                  : 'hidden h-8 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs font-medium text-white sm:block'
              }
            >
              {CLIENT_TENANTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          {!isPublicGuestView && (
            <div className="relative hidden items-center gap-1 md:flex">
              <button
                type="button"
                aria-label={t(locale, 'messages')}
                aria-expanded={activePopover === 'messages'}
                onClick={() => void togglePopover('messages')}
                className={
                  useLightTopbar
                    ? 'relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900'
                    : 'relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white'
                }
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span className="absolute end-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#F97316]" />
              </button>

              <button
                type="button"
                aria-label={t(locale, 'notifications')}
                aria-expanded={activePopover === 'notifications'}
                onClick={() => void togglePopover('notifications')}
                className={
                  useLightTopbar
                    ? 'relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900'
                    : 'relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white'
                }
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                <span className="absolute end-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />
              </button>

              {activePopover && (
                <div className="absolute end-0 top-10 z-50 w-80 rounded-2xl border border-slate-200 bg-white p-3.5 text-slate-900 shadow-elevated">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-900">
                      {activePopover === 'messages' ? t(locale, 'messages') : t(locale, 'notifications')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="text-[11px] font-medium text-slate-400 hover:text-slate-700"
                    >
                      ✕
                    </button>
                  </div>
                  {activePopover === 'messages' ? (
                    recentMessages.length === 0 ? (
                      <p className="py-3 text-center text-xs text-slate-500">{t(locale, 'noRecentMessages')}</p>
                    ) : (
                      <ul className="space-y-2 text-xs">
                        {recentMessages.map((m) => (
                          <li key={m.id} className="rounded-xl bg-slate-50 p-2.5">
                            <p className="truncate font-semibold text-slate-900">{m.subject}</p>
                            <p className="truncate text-[11px] text-slate-500">{m.recipient}</p>
                          </li>
                        ))}
                      </ul>
                    )
                  ) : recentNotifs.length === 0 ? (
                    <p className="py-3 text-center text-xs text-slate-500">{t(locale, 'noRecentNotifs')}</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {recentNotifs.map((n) => (
                        <li key={n.id} className="rounded-xl bg-slate-50 p-2.5">
                          <p className="font-semibold text-slate-900">{n.action}</p>
                          <p className="text-[11px] text-slate-500">{n.resourceType}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {!isPublicGuestView && (
            <div className="hidden items-center gap-1 xl:flex">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <select
                aria-label={t(locale, 'timezoneAria')}
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className={
                  useLightTopbar
                    ? 'h-8 rounded-lg border border-slate-200/80 bg-white px-2 text-xs font-medium text-slate-700 focus:border-[#1F4FD8] focus:outline-none'
                    : 'h-8 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-slate-200 focus:border-[#F97316] focus:outline-none'
                }
              >
                <option value="Europe/Paris">Europe/Paris</option>
                <option value="Africa/Casablanca">Africa/Casablanca</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          )}

          <div
            className={
              useLightTopbar
                ? 'flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2 py-0.5'
                : 'flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2 py-0.5'
            }
          >
            <Globe className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
            <select
              aria-label={t(locale, 'languageAria')}
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className={
                useLightTopbar
                  ? 'h-7 cursor-pointer bg-transparent text-xs font-semibold text-slate-800 focus:outline-none'
                  : 'h-7 cursor-pointer bg-transparent text-xs font-semibold text-white focus:outline-none'
              }
            >
              <option value="fr" className="text-slate-900">FR</option>
              <option value="en" className="text-slate-900">EN</option>
              <option value="ar" className="text-slate-900">AR (RTL)</option>
            </select>
          </div>

          {!isPublicGuestView && (
            process.env.NODE_ENV === 'test' ? (
              <select
                aria-label={t(locale, 'activeRoleAria')}
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="h-8 max-w-[115px] truncate rounded-lg border border-[#F97316]/40 bg-[#F97316]/15 px-2 text-xs font-semibold text-[#C2410C] focus:outline-none sm:max-w-none"
              >
                {(Object.keys(ROLE_LABELS[locale]) as UserRole[]).map((r) => (
                  <option key={r} value={r} className="text-slate-900">
                    {ROLE_LABELS[locale][r]}
                  </option>
                ))}
              </select>
            ) : (
              <span
                title={sessionUser ? `${sessionUser.email} — ${sessionUser.tenant.name}` : undefined}
                className={
                  useLightTopbar
                    ? 'hidden h-8 items-center rounded-lg border border-[#F97316]/30 bg-[#FFF7ED] px-2.5 text-xs font-semibold text-[#C2410C] sm:inline-flex'
                    : 'inline-flex h-8 items-center rounded-lg border border-[#F97316]/40 bg-[#F97316]/15 px-2.5 text-xs font-semibold text-[#FDBA74]'
                }
              >
                {ROLE_LABELS[locale][role]}
              </span>
            )
          )}

          {isPublicGuestView ? (
            sessionUser ? (
              <div className="inline-flex items-center gap-1.5">
                <Link
                  href={getDefaultHomeForRole(sessionUser.role)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-white transition hover:border-[#F97316]/60 hover:bg-slate-800 sm:px-3"
                >
                  <span className="max-w-[140px] truncate sm:max-w-none">{t(locale, 'backToMySpaceBtn')}</span>
                </Link>
                <button
                  type="button"
                  title={t(locale, 'logoutBtn')}
                  aria-label={t(locale, 'logoutBtn')}
                  onClick={() => {
                    clearAuthSession();
                    setSessionUser(null);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition hover:border-slate-500 hover:bg-slate-800 hover:text-[#F97316]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F97316] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#EA580C]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(locale, 'loginBtn')}</span>
              </Link>
            )
          ) : sessionUser ? (
            <button
              type="button"
              title={`${sessionUser.email} (${sessionUser.tenant.name})`}
              onClick={() => {
                clearAuthSession();
                setSessionUser(null);
                if (!pathname.startsWith('/careers')) {
                  router.replace('/login');
                }
              }}
              className={
                useLightTopbar
                  ? 'hidden h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex'
                  : 'hidden h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-white transition hover:border-slate-500 hover:bg-slate-800 sm:inline-flex'
              }
            >
              <LogOut className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
              <span className="max-w-[90px] truncate">{sessionUser.firstName}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="hidden h-8 items-center gap-1.5 rounded-lg bg-[#F97316] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#EA580C] sm:inline-flex"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(locale, 'loginBtn')}</span>
            </Link>
          )}

          {!isPublicGuestView && (
            <button
              type="button"
              aria-label={t(locale, 'mobileMenuAria')}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={
                useLightTopbar
                  ? 'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 lg:hidden'
                  : 'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-200 transition hover:bg-slate-800 lg:hidden'
              }
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Mobile Search + Quick Links */}
      {!isPublicGuestView && mobileMenuOpen && (
        <div className="space-y-3 border-t border-slate-800 bg-[#0B1120] px-4 py-4 text-white lg:hidden">
          {!isPublicGuestView && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  placeholder={t(locale, 'searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900 pe-3 ps-9 text-sm text-white placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                        isActive
                          ? 'border-[#F97316]/50 bg-[#F97316]/15 text-[#FDBA74]'
                          : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="truncate">{t(locale, item.labelKey)}</span>
                    </Link>
                  );
                })}
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-0.5">
              {(['fr', 'en', 'ar'] as Locale[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase transition ${
                    locale === l ? 'bg-[#F97316] text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            {isPublicGuestView ? (
              sessionUser ? (
                <div className="flex items-center gap-2">
                  <Link
                    href={getDefaultHomeForRole(sessionUser.role)}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <span>{t(locale, 'backToMySpaceBtn')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthSession();
                      setSessionUser(null);
                      setMobileMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300"
                  >
                    <LogOut className="h-3.5 w-3.5 text-[#F97316]" />
                    <span>{t(locale, 'logoutBtn')}</span>
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{t(locale, 'connectBtn')}</span>
                </Link>
              )
            ) : sessionUser ? (
              <button
                type="button"
                onClick={() => {
                  clearAuthSession();
                  setSessionUser(null);
                  setMobileMenuOpen(false);
                  if (!pathname.startsWith('/careers')) {
                    router.replace('/login');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <LogOut className="h-3.5 w-3.5 text-[#F97316]" />
                <span>{t(locale, 'logoutBtn')} ({sessionUser.firstName})</span>
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{t(locale, 'connectBtn')}</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
