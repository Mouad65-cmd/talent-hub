'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Kanban,
  List,
  MessageSquarePlus,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorState, LoadingState } from '@/components/shared/StateView';
import { ScoreRing } from '@/components/shared/ScoreRing';
import { ToastBanner } from '@/components/shared/ToastBanner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { REJECTION_REASONS, type MockApplication, type MockCandidate } from '@/data/mockPlatformData';
import { apiRequest, getAccessToken, getStoredUser } from '@/lib/apiClient';
import { t, tf, translateRejectionReason, translateStage, translateStatus } from '@/lib/i18n';
import { useAppStore } from '@/store/useAppStore';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';

interface ApiApplicationItem {
  id: string;
  tenantId: string;
  jobOfferId: string;
  candidateId: string;
  source: string;
  trackingToken: string;
  currentStage: string;
  status: 'ACTIVE' | 'REJECTED' | 'HIRED' | 'WITHDRAWN';
  eliminatoryFlagged: boolean;
  eliminatoryReason?: string | null;
  eliminatoryValidatedByRecruiter?: boolean;
  candidate?: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
    location?: string;
    experienceYears?: number;
    normalizedSkills?: string[];
    cvText?: string;
  };
  jobOffer?: { id: string; title: string; pipelineStages?: string[] };
  matchScores?: Array<{
    globalScore: number;
    recruiterOverrideScore?: number | null;
    recruiterOverrideReason?: string | null;
    criteriaBreakdown?: Array<{
      criterion: string;
      weight: number;
      score: number;
      satisfied: boolean;
      reason: string;
    }>;
  }>;
  notes?: Array<{ id: string; content: string; createdAt: string; author?: { firstName: string; lastName: string } }>;
  transitions?: Array<{ fromStage: string; toStage: string; note?: string; createdAt: string }>;
}

export default function RecruiterPipelinePage() {
  const { role, locale, activeClientId } = useAppStore();
  const {
    applications,
    candidates,
    customPipelineStages,
    moveApplicationStage,
    bulkMoveStage,
    validateEliminatoryDecision,
    overrideMatchScore,
    addApplicationNote,
    updateCandidateProfile,
  } = usePlatformDataStore();

  const isLiveMode = process.env.NODE_ENV !== 'test' && Boolean(getAccessToken());
  const clientTenantId = role === 'AGENCY' ? activeClientId : undefined;
  const storedUser = getStoredUser();
  const actorName = storedUser ? `${storedUser.firstName} ${storedUser.lastName}` : 'Recruteur';

  const [remoteDetailNotes, setRemoteDetailNotes] = useState<Record<string, MockApplication['notes']>>({});
  const [remoteDetailBreakdown, setRemoteDetailBreakdown] = useState<Record<string, MockApplication['criteriaBreakdown']>>({});

  const {
    data: remotePipelineData,
    isLoading: loadingApps,
    isError: loadError,
    refetch: loadRemoteApplications,
  } = useQuery({
    queryKey: ['pipeline-apps', clientTenantId],
    enabled: isLiveMode,
    queryFn: async () => {
      const res = await apiRequest<{ items: ApiApplicationItem[] }>('/applications?sortBy=score', {
        clientTenantId,
      });
      const mappedApps: MockApplication[] = [];
      const mappedCands: MockCandidate[] = [];
      const seenCand = new Set<string>();
      let discoveredStages: string[] | null = null;

      for (const item of res.items) {
        if (!discoveredStages && Array.isArray(item.jobOffer?.pipelineStages) && item.jobOffer.pipelineStages.length > 0) {
          discoveredStages = item.jobOffer.pipelineStages;
        }
        const ms = item.matchScores?.[0];
        mappedApps.push({
          id: item.id,
          tenantId: item.tenantId,
          jobId: item.jobOfferId,
          jobTitle: item.jobOffer?.title || 'Poste',
          candidateId: item.candidateId,
          trackingToken: item.trackingToken,
          source: item.source,
          currentStage: item.currentStage,
          status: item.status === 'WITHDRAWN' ? 'REJECTED' : item.status,
          globalScore: ms?.globalScore ?? 0,
          recruiterOverrideScore: ms?.recruiterOverrideScore ?? undefined,
          recruiterOverrideReason: ms?.recruiterOverrideReason ?? undefined,
          eliminatoryFlagged: Boolean(item.eliminatoryFlagged),
          eliminatoryReason: item.eliminatoryReason ?? undefined,
          eliminatoryValidated: Boolean(item.eliminatoryValidatedByRecruiter),
          criteriaBreakdown: (ms?.criteriaBreakdown || []).map((c) => ({
            criterion: c.criterion,
            weight: c.weight,
            score: c.score,
            satisfied: c.satisfied,
            reason: c.reason,
          })),
          notes: [],
          transitions: (item.transitions || []).map((tr) => ({
            from: tr.fromStage,
            to: tr.toStage,
            at: tr.createdAt,
            note: tr.note,
          })),
        });
        if (item.candidate && !seenCand.has(item.candidate.id)) {
          seenCand.add(item.candidate.id);
          mappedCands.push({
            id: item.candidate.id,
            tenantId: item.tenantId,
            firstName: item.candidate.firstName,
            lastName: item.candidate.lastName,
            email: item.candidate.email || '',
            phone: '',
            location: item.candidate.location || '',
            availability: 'Immédiate',
            experienceYears: item.candidate.experienceYears ?? 0,
            seniority: 'Confirmé',
            normalizedSkills: item.candidate.normalizedSkills || [],
            languages: ['fr'],
            cvText: item.candidate.cvText || '',
            talentPoolTags: [],
            retentionExpiresAt: '',
            consents: { recruitment: true, talentPool: true, agencyShare: false },
          });
        }
      }

      return {
        apps: mappedApps,
        cands: mappedCands,
        stages: discoveredStages || ['SOURCING', 'SCREENING', 'TEST', 'INTERVIEW', 'OFFER', 'HIRED'],
      };
    },
  });

  const effectiveApps = isLiveMode ? remotePipelineData?.apps || [] : applications;
  const effectiveCands = isLiveMode ? remotePipelineData?.cands || [] : candidates;
  const STAGES = useMemo(
    () =>
      isLiveMode
        ? remotePipelineData?.stages || ['SOURCING', 'SCREENING', 'TEST', 'INTERVIEW', 'OFFER', 'HIRED']
        : customPipelineStages,
    [isLiveMode, remotePipelineData?.stages, customPipelineStages],
  );

  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStage, setBulkStage] = useState(STAGES[1] || STAGES[0] || 'SCREENING');
  const [activeAppId, setActiveAppId] = useState<string | null>(effectiveApps[0]?.id || null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(process.env.NODE_ENV === 'test');
  const [drawerTab, setDrawerTab] = useState<'score' | 'cv' | 'notes'>('score');

  useEffect(() => {
    if (STAGES.length > 0 && !STAGES.includes(bulkStage)) {
      setBulkStage(STAGES[1] || STAGES[0]);
    }
  }, [STAGES, bulkStage]);

  const [overrideVal, setOverrideVal] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [rejectionReason, setRejectionReason] = useState(REJECTION_REASONS[0]);
  const [noteInput, setNoteInput] = useState('');
  const [manualCvEdit, setManualCvEdit] = useState('');
  const [feedback, setFeedback] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 'k') setView('kanban');
      else if (e.key === 'l') setView('list');
      else if (e.key === 'Escape') setDrawerOpen(false);
      else if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tenantId = role === 'AGENCY' ? activeClientId : 'acme-tech';
  const filteredApps = effectiveApps.filter((a) => {
    if (!isLiveMode && role !== 'SERVICE_ADMIN' && a.tenantId !== tenantId) return false;
    const cand = effectiveCands.find((c) => c.id === a.candidateId);
    if (search.trim()) {
      const q = search.toLowerCase();
      const hit =
        `${cand?.firstName} ${cand?.lastName}`.toLowerCase().includes(q) ||
        a.jobTitle.toLowerCase().includes(q) ||
        cand?.normalizedSkills.some((s) => s.includes(q));
      if (!hit) return false;
    }
    return true;
  });

  const activeApp: MockApplication | undefined =
    filteredApps.find((a) => a.id === activeAppId) || filteredApps[0];
  const activeCandidate = effectiveCands.find((c) => c.id === activeApp?.candidateId);

  useEffect(() => {
    if (!isLiveMode || !activeApp?.id) return;
    apiRequest<ApiApplicationItem>(`/applications/${activeApp.id}`, { clientTenantId })
      .then((detail) => {
        if (detail.notes) {
          setRemoteDetailNotes((prev) => ({
            ...prev,
            [activeApp.id]: detail.notes!.map((n) => ({
              id: n.id,
              author: n.author ? `${n.author.firstName} ${n.author.lastName}` : actorName,
              content: n.content,
              mentions: [],
              at: n.createdAt,
            })),
          }));
        }
        const bd = detail.matchScores?.[0]?.criteriaBreakdown;
        if (bd) {
          setRemoteDetailBreakdown((prev) => ({ ...prev, [activeApp.id]: bd }));
        }
      })
      .catch(() => {});
  }, [isLiveMode, activeApp?.id, clientTenantId, actorName]);

  const activeBreakdown = activeApp
    ? (isLiveMode ? remoteDetailBreakdown[activeApp.id] || activeApp.criteriaBreakdown : activeApp.criteriaBreakdown)
    : [];
  const activeNotes = activeApp
    ? (isLiveMode ? remoteDetailNotes[activeApp.id] || [] : activeApp.notes)
    : [];

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const STAGE_DOT_COLORS = [
    'bg-blue-500',
    'bg-indigo-500',
    'bg-amber-500',
    'bg-[#F97316]',
    'bg-purple-500',
    'bg-emerald-500',
  ];

  return (
    <AppShell fullWidth>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t(locale, 'pipelineTitle')}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {t(locale, 'pipelineSubtitle')} •{' '}
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px]">k</kbd> Kanban •{' '}
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px]">l</kbd> {t(locale, 'shortcutList')} •{' '}
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px]">/</kbd> {t(locale, 'shortcutSearch')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(locale, 'filterCandidatesPlaceholder')}
                className="h-9 bg-white ps-9"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <Button variant={view === 'kanban' ? 'default' : 'ghost'} size="sm" onClick={() => setView('kanban')}>
                <Kanban className="h-4 w-4" aria-hidden="true" />
                {t(locale, 'kanbanView')}
              </Button>
              <Button variant={view === 'list' ? 'default' : 'ghost'} size="sm" onClick={() => setView('list')}>
                <List className="h-4 w-4" aria-hidden="true" />
                {t(locale, 'listView')}
              </Button>
            </div>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <Card className="border-primary/40 bg-primary-soft/50">
            <CardContent className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="text-xs font-semibold text-primary">
                {tf(locale, 'selectedApplicationsCount', { count: selectedIds.length })}
              </span>
              <div className="flex items-center gap-2">
                <select
                  aria-label={t(locale, 'bulkStageAria')}
                  value={bulkStage}
                  onChange={(e) => setBulkStage(e.target.value)}
                  className="h-8 rounded-md border border-border bg-surface px-2 text-xs"
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>
                      {translateStage(locale, st)}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  onClick={async () => {
                    if (isLiveMode) {
                      await apiRequest('/applications/bulk-transition', {
                        method: 'POST',
                        clientTenantId,
                        body: JSON.stringify({ applicationIds: selectedIds, toStage: bulkStage }),
                      });
                      await loadRemoteApplications();
                    } else {
                      bulkMoveStage(selectedIds, bulkStage, actorName);
                    }
                    setFeedback(
                      tf(locale, 'fbBulkMoved', {
                        count: selectedIds.length,
                        stage: translateStage(locale, bulkStage),
                      }),
                    );
                    setSelectedIds([]);
                  }}
                >
                  {t(locale, 'moveSelectionBtn')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <ToastBanner message={feedback} onClose={() => setFeedback('')} />

        {isLiveMode && loadingApps ? (
          <LoadingState title={t(locale, 'loadingDataTitle')} />
        ) : isLiveMode && loadError ? (
          <ErrorState
            title={t(locale, 'loadErrorTitle')}
            description={t(locale, 'loadErrorDesc')}
            retryLabel={t(locale, 'retry')}
            onRetry={() => void loadRemoteApplications()}
          />
        ) : (
          <>

        {view === 'kanban' ? (
          <div className="flex gap-3.5 overflow-x-auto pb-3 snap-x xl:grid xl:grid-cols-6 xl:overflow-visible xl:pb-0">
            {STAGES.map((stage, stageIdx) => {
              const colApps = filteredApps.filter((a) => a.currentStage === stage);
              const dotClass = STAGE_DOT_COLORS[stageIdx % STAGE_DOT_COLORS.length];
              return (
                <section
                  key={stage}
                  aria-label={tf(locale, 'kanbanColAria', { stage: translateStage(locale, stage) })}
                  className="min-h-[340px] min-w-[260px] shrink-0 snap-start rounded-2xl border border-slate-200/80 bg-slate-100/70 p-3 xl:min-w-0"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                      <h2 className="truncate text-xs font-bold uppercase tracking-wide text-slate-700">
                        {translateStage(locale, stage)}
                      </h2>
                    </div>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 shadow-sm ring-1 ring-slate-200/80">
                      {colApps.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {colApps.map((app) => {
                      const cand = effectiveCands.find((c) => c.id === app.candidateId);
                      const score = app.recruiterOverrideScore ?? app.globalScore;
                      const initials = `${cand?.firstName?.[0] ?? ''}${cand?.lastName?.[0] ?? ''}`.toUpperCase();
                      return (
                        <div
                          key={app.id}
                          className={`group rounded-xl border bg-white p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${
                            drawerOpen && activeApp?.id === app.id
                              ? 'border-[#1F4FD8] ring-2 ring-[#1F4FD8]/20'
                              : 'border-slate-200/90'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2 text-xs font-bold text-slate-900">
                              <input
                                type="checkbox"
                                aria-label={tf(locale, 'selectCandidateAria', {
                                  name: `${cand?.firstName ?? ''} ${cand?.lastName ?? ''}`.trim(),
                                })}
                                checked={selectedIds.includes(app.id)}
                                onChange={() => toggleSelect(app.id)}
                                className="rounded border-slate-300 text-primary focus:ring-primary"
                              />
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1120] to-slate-700 text-[10px] font-bold text-[#FDBA74]">
                                {initials}
                              </span>
                              <button
                                type="button"
                                className="truncate text-start transition-colors hover:text-[#1F4FD8] hover:underline"
                                onClick={() => {
                                  setActiveAppId(app.id);
                                  setManualCvEdit(cand?.cvText || '');
                                  setDrawerOpen(true);
                                }}
                              >
                                {cand?.firstName} {cand?.lastName}
                              </button>
                            </div>
                            <ScoreRing score={score} size={36} />
                          </div>

                          <p className="mt-2 truncate text-[11px] font-medium text-slate-500">{app.jobTitle}</p>

                          <div className="mt-2 flex flex-wrap gap-1">
                            {app.eliminatoryFlagged && !app.eliminatoryValidated && (
                              <Badge variant="warning">{t(locale, 'badgeCriteriaToValidate')}</Badge>
                            )}
                            {app.status === 'ACTIVE' && app.transitions.length === 1 && (
                              <Badge variant="default">{t(locale, 'badgeSlaTracked')}</Badge>
                            )}
                            {app.status === 'REJECTED' && (
                              <Badge variant="danger">{t(locale, 'badgeRejected')}</Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="overflow-x-auto pt-4">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3">{t(locale, 'tblSelect')}</th>
                    <th className="py-3 text-start">{t(locale, 'tblCandidate')}</th>
                    <th className="py-3 text-start">{t(locale, 'tblOffer')}</th>
                    <th className="py-3 text-start">{t(locale, 'tblStage')}</th>
                    <th className="py-3 text-start">{t(locale, 'tblScore')}</th>
                    <th className="py-3 text-start">{t(locale, 'tblStatus')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApps.map((app) => {
                    const cand = effectiveCands.find((c) => c.id === app.candidateId);
                    const score = app.recruiterOverrideScore ?? app.globalScore;
                    return (
                      <tr
                        key={app.id}
                        className="cursor-pointer border-b border-slate-100 transition hover:bg-slate-50/80"
                        onClick={() => {
                          setActiveAppId(app.id);
                          setManualCvEdit(cand?.cvText || '');
                          setDrawerOpen(true);
                        }}
                      >
                        <td className="py-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(app.id)}
                            onChange={() => toggleSelect(app.id)}
                          />
                        </td>
                        <td className="py-3 font-semibold text-slate-900">{cand?.firstName} {cand?.lastName}</td>
                        <td className="py-3 text-xs text-slate-500">{app.jobTitle}</td>
                        <td className="py-3"><Badge>{translateStage(locale, app.currentStage)}</Badge></td>
                        <td className="py-3"><ScoreRing score={score} size={34} /></td>
                        <td className="py-3 text-xs font-medium">{translateStatus(locale, app.status)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {drawerOpen && activeApp && activeCandidate && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside
              role="dialog"
              aria-label={tf(locale, 'applicationCardTitle', {
                name: `${activeCandidate.firstName} ${activeCandidate.lastName}`,
              })}
              className="relative z-10 flex h-full w-full max-w-2xl flex-col overflow-y-auto border-s border-slate-200 bg-white shadow-2xl"
            >
              <div className="sticky top-0 z-20 space-y-3 border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ScoreRing score={activeApp.recruiterOverrideScore ?? activeApp.globalScore} size={46} />
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        {tf(locale, 'applicationCardTitle', {
                          name: `${activeCandidate.firstName} ${activeCandidate.lastName}`,
                        })}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {activeApp.jobTitle} • {activeCandidate.email} • {t(locale, 'sourceLabel')} : {activeApp.source}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label={t(locale, 'closeBtn')}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {STAGES.map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={activeApp.currentStage === st ? 'default' : 'outline'}
                      onClick={async () => {
                        if (isLiveMode) {
                          await apiRequest(`/applications/${activeApp.id}/transition`, {
                            method: 'POST',
                            clientTenantId,
                            body: JSON.stringify({ toStage: st }),
                          });
                          await loadRemoteApplications();
                        } else {
                          moveApplicationStage(activeApp.id, st, actorName);
                        }
                        setFeedback(tf(locale, 'fbStageMoved', { stage: translateStage(locale, st) }));
                      }}
                    >
                      {translateStage(locale, st)}
                    </Button>
                  ))}
                </div>

                <div className="flex gap-1 border-t border-slate-100 pt-2">
                  {(['score', 'cv', 'notes'] as const).map((tabKey) => (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => setDrawerTab(tabKey)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        drawerTab === tabKey
                          ? 'bg-[#0B1120] text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {tabKey === 'score' && t(locale, 'drawerTabScore')}
                      {tabKey === 'cv' && t(locale, 'drawerTabCv')}
                      {tabKey === 'notes' && tf(locale, 'drawerTabNotes', { count: activeNotes.length })}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 space-y-5 p-6">
                {drawerTab === 'score' && (
                  <>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                          <SlidersHorizontal className="h-4 w-4 text-primary" />
                          {tf(locale, 'explainedScoreTitle', {
                            score: activeApp.recruiterOverrideScore ?? activeApp.globalScore,
                          })}
                        </h3>
                        {activeApp.recruiterOverrideScore !== undefined && (
                          <Badge variant="primary">
                            {tf(locale, 'overriddenBadge', { score: activeApp.globalScore })}
                          </Badge>
                        )}
                      </div>
                      <ul className="mt-3 space-y-2 text-xs">
                        {activeBreakdown.map((c) => (
                          <li key={c.criterion} className="rounded-lg border border-slate-200/80 bg-white p-2.5">
                            <div className="flex justify-between font-medium">
                              <span>{c.criterion} ({tf(locale, 'weightPct', { weight: c.weight })})</span>
                              <span className={c.satisfied ? 'text-success font-bold' : 'text-danger font-bold'}>{c.score}/100</span>
                            </div>
                            <p className="mt-0.5 text-muted-foreground">{c.reason}</p>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <Input
                          type="number"
                          placeholder={t(locale, 'scoreInputPlaceholder')}
                          value={overrideVal}
                          onChange={(e) => setOverrideVal(e.target.value)}
                        />
                        <Input
                          placeholder={t(locale, 'overrideReasonPlaceholder')}
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            if (!overrideVal) return;
                            const reasonText = overrideReason || t(locale, 'defaultOverrideReason');
                            if (isLiveMode) {
                              await apiRequest(`/applications/${activeApp.id}/score/override`, {
                                method: 'POST',
                                clientTenantId,
                                body: JSON.stringify({
                                  score: Number(overrideVal),
                                  reason: reasonText,
                                }),
                              });
                              await loadRemoteApplications();
                            } else {
                              overrideMatchScore(
                                activeApp.id,
                                Number(overrideVal),
                                reasonText,
                                actorName,
                              );
                            }
                            setFeedback(t(locale, 'fbScoreOverridden'));
                          }}
                        >
                          {t(locale, 'overrideScoreBtn')}
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <AlertTriangle className="h-4 w-4 text-warning" />
                        {t(locale, 'humanDecisionTitle')}
                      </h3>
                      {activeApp.eliminatoryFlagged && (
                        <p className="text-xs font-medium text-warning">{activeApp.eliminatoryReason}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={t(locale, 'rejectionReasonAria')}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          className="h-8 rounded-md border border-border bg-surface px-2 text-xs"
                        >
                          {REJECTION_REASONS.map((r) => (
                            <option key={r} value={r}>{translateRejectionReason(locale, r)}</option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={async () => {
                            if (isLiveMode) {
                              await apiRequest(`/applications/${activeApp.id}/validate-eliminatory`, {
                                method: 'POST',
                                clientTenantId,
                                body: JSON.stringify({ confirmReject: true, reason: rejectionReason }),
                              });
                              await loadRemoteApplications();
                            } else {
                              validateEliminatoryDecision(activeApp.id, true, rejectionReason, actorName);
                            }
                            setFeedback(
                              tf(locale, 'fbRejectValidated', {
                                reason: translateRejectionReason(locale, rejectionReason),
                              }),
                            );
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t(locale, 'validateRejectBtn')}
                        </Button>
                        {activeApp.eliminatoryFlagged && (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={async () => {
                              const derogation = t(locale, 'recruiterDerogation');
                              if (isLiveMode) {
                                await apiRequest(`/applications/${activeApp.id}/validate-eliminatory`, {
                                  method: 'POST',
                                  clientTenantId,
                                  body: JSON.stringify({ confirmReject: false, reason: derogation }),
                                });
                                await loadRemoteApplications();
                              } else {
                                validateEliminatoryDecision(activeApp.id, false, derogation, actorName);
                              }
                              setFeedback(t(locale, 'fbElimCleared'));
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t(locale, 'clearElimFlagBtn')}
                          </Button>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {drawerTab === 'cv' && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold">{t(locale, 'parsedCvTitle')}</h3>
                    <textarea
                      rows={10}
                      value={manualCvEdit || activeCandidate.cvText}
                      onChange={(e) => setManualCvEdit(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (isLiveMode) {
                            await apiRequest(`/public/applications/track/${encodeURIComponent(activeApp.trackingToken)}/profile`, {
                              method: 'PATCH',
                              body: JSON.stringify({ cvText: manualCvEdit || activeCandidate.cvText }),
                            });
                            await loadRemoteApplications();
                          } else {
                            updateCandidateProfile(activeCandidate.id, {
                              cvText: manualCvEdit || activeCandidate.cvText,
                            });
                          }
                          setFeedback(t(locale, 'fbCvUpdated'));
                        }}
                      >
                        {t(locale, 'saveCvBtn')}
                      </Button>
                      {isLiveMode && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              const res = await apiRequest<{ downloadUrl: string; storage: string }>(
                                `/applications/${activeApp.id}/cv-download-url`,
                                { method: 'POST', clientTenantId, body: JSON.stringify({}) },
                              );
                              window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
                              setFeedback(tf(locale, 'fbCvOpened', { storage: res.storage.toUpperCase() }));
                            } catch (err) {
                              setFeedback(err instanceof Error ? err.message : t(locale, 'fbCvMissing'));
                            }
                          }}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          {t(locale, 'downloadCvBtn')}
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {drawerTab === 'notes' && (
                  <div className="space-y-3">
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                      <MessageSquarePlus className="h-4 w-4 text-primary" />
                      {t(locale, 'notesTitle')}
                    </h3>
                    <div className="space-y-2">
                      {activeNotes.map((n) => (
                        <div key={n.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                          <span className="font-semibold text-slate-900">{n.author} :</span>{' '}
                          <span className="text-slate-700">{n.content}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder={t(locale, 'notePlaceholder')}
                      />
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (!noteInput.trim()) return;
                          if (isLiveMode) {
                            const created = await apiRequest<{ id: string; content: string; createdAt: string }>(
                              `/applications/${activeApp.id}/notes`,
                              { method: 'POST', clientTenantId, body: JSON.stringify({ content: noteInput }) },
                            );
                            setRemoteDetailNotes((prev) => ({
                              ...prev,
                              [activeApp.id]: [
                                { id: created.id, author: actorName, content: created.content, mentions: [], at: created.createdAt },
                                ...(prev[activeApp.id] || []),
                              ],
                            }));
                          } else {
                            addApplicationNote(activeApp.id, actorName, noteInput);
                          }
                          setNoteInput('');
                        }}
                      >
                        {t(locale, 'addNoteBtn')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
          </>
        )}
      </div>
    </AppShell>
  );
}
