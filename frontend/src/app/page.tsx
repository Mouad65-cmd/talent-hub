'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Globe,
  Menu,
  Rocket,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { t } from '@/lib/i18n';
import { ScoreRing } from '@/components/shared/ScoreRing';
import { useAppStore, type Locale } from '@/store/useAppStore';

function HeroUiShowcase({ locale }: { locale: Locale }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const candidates = [
    { name: 'Nadia Khelifi', score: 94, skills: 'TypeScript, React, PostgreSQL', meta: 'TypeScript • 5 ans' },
    { name: 'Youssef Amrani', score: 88, skills: 'Node.js, React, Docker', meta: t(locale, 'showcaseToday') },
    { name: 'Sarah Bennani', score: 96, skills: 'Tech Lead, Architecture', meta: 'CDI • 62 000 €' },
  ];
  const current = candidates[selectedIdx] || candidates[0];

  return (
    <div className="relative mx-auto w-full max-w-[580px]">
      <div className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-[#F97316]/15 via-transparent to-[#1F4FD8]/15 blur-xl" />
      <div className="relative space-y-3 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-2xl backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span className="ms-2 truncate text-xs font-semibold text-slate-800">{t(locale, 'showcaseTitle')}</span>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
            {t(locale, 'showcaseRealtime')}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span>{t(locale, 'showcaseCol1')}</span>
              <span>12</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedIdx(0)}
              className={`w-full rounded-xl border bg-white p-2.5 text-start transition ${
                selectedIdx === 0 ? 'border-[#1F4FD8] ring-2 ring-[#1F4FD8]/15' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-xs font-bold text-slate-900">{candidates[0].name}</span>
                <ScoreRing score={candidates[0].score} size={32} />
              </div>
              <p className="mt-1 truncate text-[11px] text-slate-500">{candidates[0].meta}</p>
            </button>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span>{t(locale, 'showcaseCol2')}</span>
              <span>4</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedIdx(1)}
              className={`w-full rounded-xl border bg-white p-2.5 text-start transition ${
                selectedIdx === 1 ? 'border-[#1F4FD8] ring-2 ring-[#1F4FD8]/15' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-xs font-bold text-slate-900">{candidates[1].name}</span>
                <ScoreRing score={candidates[1].score} size={32} />
              </div>
              <p className="mt-1 truncate text-[11px] text-slate-500">{candidates[1].meta}</p>
            </button>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span>{t(locale, 'showcaseCol3')}</span>
              <span>2</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedIdx(2)}
              className={`w-full rounded-xl border bg-white p-2.5 text-start transition ${
                selectedIdx === 2 ? 'border-[#1F4FD8] ring-2 ring-[#1F4FD8]/15' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-xs font-bold text-slate-900">{candidates[2].name}</span>
                <span className="shrink-0 rounded-full bg-[#F97316] px-2 py-0.5 text-[10px] font-bold text-white">
                  {t(locale, 'showcaseSigned')}
                </span>
              </div>
              <p className="mt-1 truncate text-[11px] text-slate-500">{candidates[2].meta}</p>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs">
          <div className="min-w-0">
            <span className="font-bold text-slate-900">{current.name}</span>
            <span className="ms-2 text-slate-500">{current.skills}</span>
          </div>
          <span className="font-semibold text-emerald-700">
            {t(locale, 'showcaseExplained')} {current.score}%
          </span>
        </div>
      </div>
    </div>
  );
}

const FEATURE_CARDS_I18N: Record<Locale, Array<{ href: string; icon: typeof Briefcase; title: string; desc: string }>> = {
  fr: [
    { href: '/offres', icon: Briefcase, title: 'Offres multiples', desc: 'Accédez à des milliers d’offres d’emploi auprès de plusieurs entreprises.' },
    { href: '/candidat', icon: BarChart3, title: 'Suivi en temps réel', desc: 'Suivez l’état de vos candidatures à tout moment.' },
    { href: '/entretiens', icon: FileCheck2, title: 'Évaluations en ligne', desc: 'Passez des tests et démontrez vos compétences.' },
    { href: '/entretiens', icon: CalendarClock, title: 'Planification d’entretiens', desc: 'Organisez vos entretiens facilement et rapidement.' },
  ],
  en: [
    { href: '/offres', icon: Briefcase, title: 'Multiple Job Offers', desc: 'Browse opportunities across multiple companies with strict isolation.' },
    { href: '/candidat', icon: BarChart3, title: 'Real-Time Tracking', desc: 'Track your application progress at any stage without an account.' },
    { href: '/entretiens', icon: FileCheck2, title: 'Online Assessments', desc: 'Take timed skill tests and showcase your expertise.' },
    { href: '/entretiens', icon: CalendarClock, title: 'Interview Scheduling', desc: 'Book multi-interviewer slots in under 3 clicks.' },
  ],
  ar: [
    { href: '/offres', icon: Briefcase, title: 'عروض متعددة', desc: 'تصفح فرص العمل لدى عدة شركات مع عزل كامل للبيانات.' },
    { href: '/candidat', icon: BarChart3, title: 'تتبع فوري', desc: 'تابع حالة طلباتك في كل مرحلة عبر رمز تتبع خاص.' },
    { href: '/entretiens', icon: FileCheck2, title: 'اختبارات إلكترونية', desc: 'أجرِ تقييمات تقنية مؤقتة وأثبت مهاراتك.' },
    { href: '/entretiens', icon: CalendarClock, title: 'جدولة المقابلات', desc: 'نظّم مواعيد المقابلات بسهولة وفي أقل من 3 نقرات.' },
  ],
};

const FAQ_I18N: Record<Locale, Array<{ q: string; a: string }>> = {
  fr: [
    {
      q: 'Comment garantissez-vous le cloisonnement entre entreprises clientes ?',
      a: 'Chaque entreprise dispose d’un espace totalement séparé (données, documents et accès). Le partage entre un cabinet et son client exige un consentement explicite.',
    },
    {
      q: 'Un candidat peut-il postuler sans créer de compte ?',
      a: 'Oui. La page carrière publique permet une candidature complète en moins de 2 minutes avec un lien de suivi unique.',
    },
    {
      q: 'Le moteur de correspondance peut-il rejeter un candidat automatiquement ?',
      a: 'Jamais. Les critères éliminatoires lèvent uniquement un avertissement : aucune décision de refus n’est prise sans validation humaine.',
    },
    {
      q: 'Comment fonctionne la conformité RGPD à l’échéance de conservation ?',
      a: 'À la date d’échéance, les données personnelles sont anonymisées automatiquement tout en conservant les statistiques agrégées exactes.',
    },
  ],
  en: [
    {
      q: 'How do you enforce strict tenant isolation across companies?',
      a: 'Every company has a completely separated workspace (data, documents, and permissions). Sharing between an agency and a client requires explicit consent.',
    },
    {
      q: 'Can candidates apply without creating an account?',
      a: 'Yes. The public career page supports sub-2-minute applications without an account and generates a unique tracking link.',
    },
    {
      q: 'Can the matching engine reject a candidate automatically?',
      a: 'Never. Eliminatory criteria only raise a warning flag; every rejection requires human recruiter validation.',
    },
    {
      q: 'How does GDPR retention compliance work?',
      a: 'At the configured retention deadline, PII is anonymized automatically while preserving exact aggregated hiring statistics.',
    },
  ],
  ar: [
    {
      q: 'كيف تضمنون عزل البيانات بين الشركات؟',
      a: 'لكل شركة مساحة معزولة تماماً (البيانات والملفات والصلاحيات). وأي مشاركة مع شركة عميلة تتطلب موافقة صريحة.',
    },
    {
      q: 'هل يمكن للمرشح التقديم دون إنشاء حساب؟',
      a: 'نعم، يتيح موقع التوظيف التقديم في أقل من دقيقتين مع رمز تتبع فوري.',
    },
    {
      q: 'هل يرفض محرك المطابقة المرشحين تلقائياً؟',
      a: 'أبداً. المعايير الإقصائية تنشئ تنبيهاً فقط، ولا يتم أي رفض دون موافقة مسؤول التوظيف.',
    },
    {
      q: 'كيف يعمل الامتثال لسياسة الاحتفاظ بالبيانات (RGPD)؟',
      a: 'عند انتهاء مدة الاحتفاظ، يتم إخفاء البيانات الشخصية تلقائياً مع الحفاظ على دقة الإحصائيات.',
    },
  ],
};

export default function LandingPage() {
  const { locale, setLocale } = useAppStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePillar, setActivePillar] = useState<'attract' | 'decide'>('attract');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const cards = FEATURE_CARDS_I18N[locale];
  const faqItems = FAQ_I18N[locale];

  return (
    <div className="min-h-screen bg-[#F4F6FB] text-[#0F172A]">
      {/* Dark Refined Top Navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#0B1120]/95 text-white shadow-nav backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center transition hover:opacity-90">
            <BrandLogo variant="mark" surface="dark" />
          </Link>

          <nav aria-label={t(locale, 'navMainAria')} className="hidden items-center gap-6 md:flex">
            <Link href="/" className="border-b-2 border-[#F97316] pb-1 text-sm font-semibold text-[#F97316]">
              {t(locale, 'navHome')}
            </Link>
            <Link href="/offres" className="text-sm font-medium text-slate-300 transition hover:text-white">
              {t(locale, 'offersPageTitle')}
            </Link>
            <Link href="/careers/acme-tech" className="text-sm font-medium text-slate-300 transition hover:text-white">
              {t(locale, 'navCareer')}
            </Link>
            <a href="#modules" className="text-sm font-medium text-slate-300 transition hover:text-white">
              {t(locale, 'navAbout')}
            </a>
            <a href="#faq" className="text-sm font-medium text-slate-300 transition hover:text-white">
              {t(locale, 'navFaq')}
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs">
              <Globe className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
              <select
                aria-label={t(locale, 'languageAria')}
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                className="cursor-pointer bg-transparent text-xs font-semibold text-white focus:outline-none"
              >
                <option value="fr" className="text-slate-900">FR</option>
                <option value="en" className="text-slate-900">EN</option>
                <option value="ar" className="text-slate-900">AR (RTL)</option>
              </select>
            </div>

            <Link
              href="/login"
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              {t(locale, 'connectBtn')}
            </Link>
            <Link
              href="/recruteur/pipeline"
              className="rounded-lg bg-[#F97316] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#EA580C]"
            >
              {t(locale, 'recruiterSpace')}
            </Link>
          </div>

          <button
            type="button"
            aria-label={t(locale, 'openMenuAria')}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-200 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="space-y-3 border-t border-slate-800 bg-[#0B1120] px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-2 text-sm">
              <Link href="/" className="py-1.5 font-semibold text-[#F97316]" onClick={() => setMobileMenuOpen(false)}>
                {t(locale, 'navHome')}
              </Link>
              <Link href="/offres" className="py-1.5 text-slate-200" onClick={() => setMobileMenuOpen(false)}>
                {t(locale, 'offersPageTitle')}
              </Link>
              <Link href="/careers/acme-tech" className="py-1.5 text-slate-200" onClick={() => setMobileMenuOpen(false)}>
                {t(locale, 'navCareer')}
              </Link>
              <Link href="/candidat" className="py-1.5 text-slate-200" onClick={() => setMobileMenuOpen(false)}>
                {t(locale, 'candidatePortalTitle')}
              </Link>
              <Link href="/recruteur/pipeline" className="py-1.5 text-slate-200" onClick={() => setMobileMenuOpen(false)}>
                {t(locale, 'navPipeline')}
              </Link>
            </div>
            <div className="flex items-center gap-1.5 pt-2">
              {(['fr', 'en', 'ar'] as Locale[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold uppercase ${
                    locale === l ? 'bg-[#F97316] text-white' : 'border border-slate-700 text-slate-300'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
              <Link href="/login" className="flex-1 rounded-lg border border-slate-700 py-2.5 text-center text-xs font-semibold text-white">
                {t(locale, 'connectBtn')}
              </Link>
              <Link href="/offres" className="flex-1 rounded-lg bg-[#F97316] py-2.5 text-center text-xs font-semibold text-white">
                {t(locale, 'exploreOffers')}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="bg-dot-grid relative overflow-hidden bg-gradient-to-br from-[#F8FAFC] via-[#EFF4FB] to-[#F8FAFC] pb-14 pt-10 sm:pt-14 lg:pt-16">
        <div className="pointer-events-none absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-[#F97316]/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 end-1/4 h-80 w-80 rounded-full bg-[#1F4FD8]/10 blur-3xl" aria-hidden="true" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-1.5 text-xs font-semibold text-[#0F2147] shadow-sm">
                <Rocket className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
                <span>{t(locale, 'heroBadge')}</span>
              </div>

              <h1 className="text-3xl font-extrabold leading-[1.14] tracking-tight text-[#0F2147] sm:text-5xl">
                {t(locale, 'heroTitle1')}{' '}
                <span className="text-[#F97316]">{t(locale, 'heroTitleHighlight')}</span>{' '}
                {t(locale, 'heroTitleWith')}{' '}
                <span className="text-[#0F2147]">Talent</span>
                <span className="text-[#F97316]">Hub</span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {t(locale, 'heroSubtitle')}
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/offres"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#EA580C]"
                >
                  <span>{t(locale, 'exploreOffers')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/recruteur/pipeline"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-slate-300 bg-white/90 px-6 py-3 text-sm font-semibold text-[#0F2147] shadow-sm transition hover:bg-white"
                >
                  <Building2 className="h-4 w-4 text-[#1F4FD8]" aria-hidden="true" />
                  <span>{t(locale, 'forCompanies')}</span>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-4 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{t(locale, 'trustSectorsLabel')}</span>
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1">{t(locale, 'sectorTech')}</span>
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1">{t(locale, 'sectorFintech')}</span>
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1">{t(locale, 'sectorConsulting')}</span>
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1">{t(locale, 'sectorIndustry')}</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroUiShowcase locale={locale} />
            </div>
          </div>

          {/* 4 Feature Cards */}
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.title}
                  href={card.href}
                  className="group rounded-2xl border border-white/90 bg-white/95 p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-[#F97316]/40 hover:shadow-elevated"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316] transition group-hover:bg-[#F97316] group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h2 className="text-sm font-bold text-[#0F2147]">{card.title}</h2>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{card.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Modular ATS Showcase */}
      <section id="modules" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F97316]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t(locale, 'modulesKicker')}
            </span>
            <h2 className="mt-1 text-2xl font-bold text-[#0F2147] sm:text-3xl">
              {t(locale, 'modulesTitle')}
            </h2>
          </div>

          <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActivePillar('attract')}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                activePillar === 'attract' ? 'bg-[#0F2147] text-white' : 'text-slate-600 hover:text-[#0F2147]'
              }`}
            >
              {t(locale, 'pillarAttract')}
            </button>
            <button
              type="button"
              onClick={() => setActivePillar('decide')}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                activePillar === 'decide' ? 'bg-[#0F2147] text-white' : 'text-slate-600 hover:text-[#0F2147]'
              }`}
            >
              {t(locale, 'pillarDecide')}
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {activePillar === 'attract' ? (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-base font-bold text-[#0F2147]">{t(locale, 'modCareerTitle')}</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {t(locale, 'modCareerDesc')}
                </p>
                <Link href="/careers/acme-tech" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1F4FD8] hover:underline">
                  {t(locale, 'navCareer')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-base font-bold text-[#0F2147]">{t(locale, 'modQuickApplyTitle')}</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {t(locale, 'modQuickApplyDesc')}
                </p>
                <Link href="/candidat" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1F4FD8] hover:underline">
                  {t(locale, 'navApplications')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-base font-bold text-[#0F2147]">{t(locale, 'modPoolTitle')}</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {t(locale, 'modPoolDesc')}
                </p>
                <Link href="/recruteur/viviers" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1F4FD8] hover:underline">
                  {t(locale, 'navPool')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-base font-bold text-[#0F2147]">{t(locale, 'modPipelineTitle')}</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {t(locale, 'modPipelineDesc')}
                </p>
                <Link href="/recruteur/pipeline" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1F4FD8] hover:underline">
                  {t(locale, 'navPipeline')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-base font-bold text-[#0F2147]">{t(locale, 'modInterviewsTitle')}</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {t(locale, 'modInterviewsDesc')}
                </p>
                <Link href="/entretiens" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1F4FD8] hover:underline">
                  {t(locale, 'navInterviews')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-base font-bold text-[#0F2147]">{t(locale, 'modAnalyticsTitle')}</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {t(locale, 'modAnalyticsDesc')}
                </p>
                <Link href="/pilotage" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1F4FD8] hover:underline">
                  {t(locale, 'navReports')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Performance & Compliance SLA Bar */}
        <div className="mt-10 grid grid-cols-2 gap-4 rounded-2xl bg-[#0B1120] p-6 text-white shadow-elevated sm:grid-cols-4">
          <div>
            <p className="text-2xl font-extrabold text-[#F97316]">42 → 28 j</p>
            <p className="mt-1 text-xs text-slate-300">{t(locale, 'slaHireLabel')}</p>
          </div>
          <div>
            <p className="text-2xl font-extrabold text-[#F97316]">&lt; 10 min</p>
            <p className="mt-1 text-xs text-slate-300">{t(locale, 'slaScreenLabel')}</p>
          </div>
          <div>
            <p className="text-2xl font-extrabold text-[#F97316]">{t(locale, 'slaScheduleValue')}</p>
            <p className="mt-1 text-xs text-slate-300">{t(locale, 'slaScheduleLabel')}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-2xl font-extrabold text-emerald-400">
              <ShieldCheck className="h-5 w-5" /> 100 %
            </p>
            <p className="mt-1 text-xs text-slate-300">{t(locale, 'isolationNotice')}</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-bold text-[#0F2147]">{t(locale, 'faqTitle')}</h2>
          <div className="mt-8 space-y-3">
            {faqItems.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="rounded-xl border border-slate-200 bg-[#F8FAFC]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-semibold text-[#0F2147]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 transition ${isOpen ? 'rotate-180 text-[#F97316]' : ''}`} />
                  </button>
                  {isOpen && <p className="px-5 pb-4 text-sm text-slate-600">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800 bg-[#0B1120] py-8 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandLogo variant="mark" surface="dark" size="sm" />
            <span className="hidden h-4 w-px bg-slate-700 sm:inline-block" aria-hidden="true" />
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#F97316]" />
              <span>{t(locale, 'footerTagline')}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href="/offres" className="hover:text-white">{t(locale, 'navOffers')}</Link>
            <Link href="/careers/acme-tech" className="hover:text-white">{t(locale, 'navCareer')}</Link>
            <Link href="/admin" className="hover:text-white">{t(locale, 'navAdmin')}</Link>
            <Link href="/login" className="hover:text-white">{t(locale, 'connectBtn')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
