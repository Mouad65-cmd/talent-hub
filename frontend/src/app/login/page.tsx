'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest, saveAuthSession, type SessionUser } from '@/lib/apiClient';
import { t } from '@/lib/i18n';
import { useAppStore, type Locale } from '@/store/useAppStore';

const DEMO_ACCOUNTS = [
  { label: 'Recruteur', org: 'Acme Tech', email: 'recruiter@acmetech.fr', badge: 'RECRUITER' },
  { label: 'Manager', org: 'Acme Tech', email: 'manager@acmetech.fr', badge: 'MANAGER' },
  { label: 'Admin', org: 'Acme Tech', email: 'admin@acmetech.fr', badge: 'ADMIN' },
  { label: 'Recruteur', org: 'Beta Corp', email: 'recruiter@betacorp.fr', badge: 'ISOLÉ' },
];

export default function LoginPage() {
  const router = useRouter();
  const { locale, setLocale, setRole } = useAppStore();
  const [email, setEmail] = useState('recruiter@acmetech.fr');
  const [password, setPassword] = useState('TalentHub2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function performLogin(targetEmail: string, targetPassword: string) {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        user: SessionUser;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail.trim(), password: targetPassword }),
      });
      saveAuthSession(res.accessToken, res.refreshToken, res.user);
      setRole(res.user.role);
      router.push('/offres');
    } catch (err) {
      setError(err instanceof Error ? err.message : t(locale, 'loginInvalidCredentials'));
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    await performLogin(email, password);
  }

  return (
    <div className="min-h-screen bg-[#F4F6FB] flex flex-col">
      {/* Clean Top Bar */}
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center transition hover:opacity-90">
            <BrandLogo variant="full" surface="light" size="md" />
          </Link>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
              <Globe className="ms-1.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {(['fr', 'en', 'ar'] as Locale[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase transition ${
                    locale === l
                      ? 'bg-[#0B1120] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <Link
              href="/"
              className="hidden items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              <span>{t(locale, 'navHome')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Split Main Container */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-elevated lg:grid-cols-12">
          {/* Left Dark Navy Showcase Panel */}
          <div className="relative flex flex-col justify-between overflow-hidden bg-[#0B1120] p-7 text-white sm:p-10 lg:col-span-5">
            <div className="pointer-events-none absolute -end-20 -top-20 h-64 w-64 rounded-full bg-[#F97316]/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -start-16 h-64 w-64 rounded-full bg-[#1F4FD8]/25 blur-3xl" />

            <div className="relative space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-[#FDBA74]">
                <Sparkles className="h-3.5 w-3.5 text-[#F97316]" />
                <span>{t(locale, 'loginShowcaseBadge')}</span>
              </div>

              <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                {t(locale, 'loginShowcaseTitle')}
              </h1>

              <p className="text-sm leading-relaxed text-slate-300">
                {t(locale, 'loginShowcaseDesc')}
              </p>

              <ul className="space-y-3 pt-2 text-xs text-slate-200 sm:text-sm">
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{t(locale, 'isolationNotice')}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F97316]" />
                  <span>{t(locale, 'loginFeatureRole')}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Building2 className="h-4 w-4 shrink-0 text-blue-400" />
                  <span>{t(locale, 'loginFeatureLang')}</span>
                </li>
              </ul>
            </div>

            <div className="relative mt-8 hidden rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300 lg:block">
              <p className="font-semibold text-white">{t(locale, 'loginFooterHint')}</p>
              <p className="mt-1 text-slate-400">
                {t(locale, 'loginFooterSub')}
              </p>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="p-6 sm:p-10 lg:col-span-7">
            <div className="mx-auto max-w-md space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  {t(locale, 'loginTitle')}
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  {t(locale, 'loginSubtitle')}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t(locale, 'loginEmailLabel')}
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="ps-10"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t(locale, 'loginPasswordLabel')}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pe-10 ps-10"
                    />
                    <button
                      type="button"
                      aria-label={t(locale, 'loginTogglePasswordAria')}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute end-3 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" variant="accent" size="lg" className="w-full" disabled={loading}>
                  <LogIn className="h-4 w-4" />
                  {loading ? t(locale, 'loginSubmitting') : t(locale, 'loginSubmit')}
                </Button>
              </form>

              {process.env.NODE_ENV !== 'production' && (
                <div className="border-t border-slate-200 pt-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-700">
                      {t(locale, 'loginDemoTitle')}
                    </p>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      TalentHub2026!
                    </span>
                  </div>
                  <p className="mb-3 text-[11px] text-slate-500">{t(locale, 'loginDemoHint')}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setEmail(acc.email);
                          setPassword('TalentHub2026!');
                          void performLogin(acc.email, 'TalentHub2026!');
                        }}
                        className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-start transition hover:border-[#F97316]/60 hover:bg-[#FFF7ED]/60 disabled:opacity-50"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 group-hover:text-[#EA580C]">
                            {acc.label} • {acc.org}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">{acc.email}</p>
                        </div>
                        <span className="ms-2 shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                          {acc.badge}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
