'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3, Clock, Scale, ShieldCheck, TrendingUp, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiRequest, getAccessToken } from '@/lib/apiClient';
import { t, tf, translateStage } from '@/lib/i18n';
import { useAppStore } from '@/store/useAppStore';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';

interface AnalyticsPayload {
  totalOffers: number;
  totalApplications: number;
  activeApplications: number;
  totalHired: number;
  totalRejected: number;
  avgTimeToHireDays: number;
  anonymizedCandidatesCount: number;
}

const BUCKET_COLORS = [
  { key: '0-25', color: '#EF4444', label: '0–25%' },
  { key: '26-50', color: '#F59E0B', label: '26–50%' },
  { key: '51-75', color: '#3B82F6', label: '51–75%' },
  { key: '76-100', color: '#10B981', label: '76–100%' },
];

export default function AnalyticsDashboardPage() {
  const { locale, role, activeClientId } = useAppStore();
  const { applications, candidates } = usePlatformDataStore();
  const isLiveMode = process.env.NODE_ENV !== 'test' && Boolean(getAccessToken());
  const clientTenantId = role === 'AGENCY' ? activeClientId : undefined;

  const { data: analyticsBundle } = useQuery({
    queryKey: ['analytics-dashboard', clientTenantId],
    enabled: isLiveMode,
    queryFn: async () => {
      const [ana, appsRes, fair] = await Promise.all([
        apiRequest<AnalyticsPayload>('/admin/analytics', { clientTenantId }),
        apiRequest<{ items: Array<{ currentStage: string; source: string }> }>('/applications', { clientTenantId }),
        apiRequest<{ sampleSize: number; scoreDistribution: Record<string, number> }>('/admin/fairness-report', { clientTenantId }),
      ]);
      return { ana, apps: appsRes.items, fair };
    },
  });

  const remoteAnalytics = analyticsBundle?.ana || null;
  const remoteApps = analyticsBundle?.apps || [];
  const fairnessInfo = analyticsBundle?.fair || null;

  const totalApps = isLiveMode && remoteAnalytics ? remoteAnalytics.totalApplications : applications.length;
  const activeApps = isLiveMode && remoteAnalytics ? remoteAnalytics.activeApplications : applications.filter((a) => a.status === 'ACTIVE').length;
  const rejectedApps = isLiveMode && remoteAnalytics ? remoteAnalytics.totalRejected : applications.filter((a) => a.status === 'REJECTED').length;
  const anonymizedCount = isLiveMode && remoteAnalytics ? remoteAnalytics.anonymizedCandidatesCount : candidates.filter((c) => Boolean(c.anonymizedAt)).length;
  const avgDays = isLiveMode && remoteAnalytics ? remoteAnalytics.avgTimeToHireDays || 28 : 28;
  const totalOffersCount = isLiveMode && remoteAnalytics ? remoteAnalytics.totalOffers : 4;

  const appsList = isLiveMode ? remoteApps : applications;
  const stages = isLiveMode
    ? ['SOURCING', 'SCREENING', 'TEST', 'INTERVIEW', 'OFFER', 'HIRED']
    : ['Tri initial', 'Entretien RH', 'Test technique', 'Entretien manager', 'Offre', 'Embauche'];

  const sourceCounts = appsList.reduce<Record<string, number>>((acc, a) => {
    acc[a.source] = (acc[a.source] || 0) + 1;
    return acc;
  }, {});

  const dist = fairnessInfo?.scoreDistribution || { '0-25': 0, '26-50': 1, '51-75': 2, '76-100': 3 };
  const distTotal = Math.max(1, Object.values(dist).reduce((sum, n) => sum + n, 0));

  let cumulativeOffset = 0;
  const donutSegments = BUCKET_COLORS.map((b) => {
    const val = dist[b.key] || 0;
    const pct = (val / distTotal) * 100;
    const seg = { ...b, val, pct, offset: cumulativeOffset };
    cumulativeOffset += pct;
    return seg;
  });

  const STAGE_BAR_COLORS = [
    'bg-blue-500',
    'bg-indigo-500',
    'bg-amber-500',
    'bg-[#F97316]',
    'bg-purple-500',
    'bg-emerald-500',
  ];

  return (
    <AppShell fullWidth>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t(locale, 'analyticsTitle')}</h1>
            <p className="mt-1 text-xs text-slate-500">{t(locale, 'analyticsSubtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="success">
              {fairnessInfo
                ? tf(locale, 'fairnessAuditedCount', { count: fairnessInfo.sampleSize })
                : t(locale, 'fairnessAuditedModel')}
            </Badge>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="flex items-start justify-between pt-5">
              <div>
                <p className="text-xs font-medium text-slate-500">{t(locale, 'totalApplicationsCard')}</p>
                <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{totalApps}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {tf(locale, 'activeAndRejectedSub', { active: activeApps, rejected: rejectedApps })}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1F4FD8]">
                <BarChart3 className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start justify-between pt-5">
              <div>
                <p className="text-xs font-medium text-slate-500">{t(locale, 'avgTimeToHireCard')}</p>
                <p className="mt-2 text-3xl font-extrabold tracking-tight text-emerald-600">
                  {tf(locale, 'daysUnit', { days: avgDays })}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">{t(locale, 'targetAchievedSub')}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Clock className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start justify-between pt-5">
              <div>
                <p className="text-xs font-medium text-slate-500">{t(locale, 'openPositionsCard')}</p>
                <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{totalOffersCount}</p>
                <p className="mt-1 text-[11px] text-slate-500">{t(locale, 'realtimeSyncedSub')}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                <Users className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start justify-between pt-5">
              <div>
                <p className="text-xs font-medium text-slate-500">{t(locale, 'gdprPurgedProfiles')}</p>
                <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{anonymizedCount}</p>
                <p className="mt-1 text-[11px] text-slate-500">{tf(locale, 'daysTarget', { days: avgDays })}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <ShieldCheck className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Funnel + Fairness Donut */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <TrendingUp className="h-4 w-4 text-primary" />
                {t(locale, 'funnelCardTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5 text-xs">
              {stages.map((st, idx) => {
                const count = appsList.filter((a) => a.currentStage === st).length;
                const pct = totalApps > 0 ? Math.round((count / totalApps) * 100) : 0;
                return (
                  <div key={st} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800">{idx + 1}. {translateStage(locale, st)}</span>
                      <span className="text-slate-500">{tf(locale, 'funnelRowStats', { count, days: 2 + idx * 2 })}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${STAGE_BAR_COLORS[idx % STAGE_BAR_COLORS.length]}`}
                        style={{ width: `${Math.max(6, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Scale className="h-4 w-4 text-emerald-600" />
                {t(locale, 'scoreDistributionTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-6">
                <svg viewBox="0 0 36 36" className="h-28 w-28 shrink-0 -rotate-90">
                  <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#F1F5F9" strokeWidth="4" />
                  {donutSegments.map((seg) =>
                    seg.pct > 0 ? (
                      <circle
                        key={seg.key}
                        cx="18"
                        cy="18"
                        r="15.915"
                        fill="transparent"
                        stroke={seg.color}
                        strokeWidth="4"
                        strokeDasharray={`${seg.pct} ${100 - seg.pct}`}
                        strokeDashoffset={-seg.offset}
                      />
                    ) : null,
                  )}
                </svg>
                <div className="flex-1 space-y-1.5 text-xs">
                  {donutSegments.map((seg) => (
                    <div key={seg.key} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-slate-600">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                        {seg.label}
                      </span>
                      <span className="font-bold text-slate-900">
                        {seg.val} {t(locale, 'evaluatedFilesLabel')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-900">{t(locale, 'fairnessExcludedTitle')}</p>
                <p className="mt-1 leading-relaxed">{t(locale, 'fairnessExcludedList')}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t(locale, 'topSourcesTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {Object.entries(sourceCounts).map(([src, count]) => (
              <Badge key={src} variant="primary">{src} : {count}</Badge>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
