'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  FileSignature,
  Lock,
  Timer,
  Video,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorState, LoadingState } from '@/components/shared/StateView';
import { ToastBanner } from '@/components/shared/ToastBanner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  INITIAL_ONLINE_TEST,
  type MockEvaluation,
  type MockInterview,
  type MockOfferLetter,
} from '@/data/mockPlatformData';
import { apiRequest, getAccessToken, getStoredUser } from '@/lib/apiClient';
import { t, tf, translateStatus } from '@/lib/i18n';
import { useAppStore } from '@/store/useAppStore';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';

interface ApiApplicationLite {
  id: string;
  jobOfferId: string;
  currentStage: string;
  trackingToken?: string;
  candidate?: { firstName: string; lastName: string; email?: string };
  jobOffer?: { title: string };
}

interface RemoteOnlineTest {
  id: string;
  title: string;
  durationMinutes: number;
  questions: Array<{
    id: string;
    type: 'MCQ' | 'CODE' | 'OPEN';
    prompt: string;
    points: number;
    options?: string[];
    correctAnswer?: string;
  }>;
}

export default function InterviewsAndEvaluationsPage() {
  const { role, locale, timezone, activeClientId } = useAppStore();
  const {
    applications,
    interviews,
    evaluations,
    offerLetters,
    testSubmissions,
    scheduleInterview3Clicks,
    confirmInterviewSlot,
    simulateExternalCalendarBusy,
    submitEvaluation,
    gradeTestManual,
    createOfferLetter,
    signOfferLetter,
  } = usePlatformDataStore();

  const isLiveMode = process.env.NODE_ENV !== 'test' && Boolean(getAccessToken());
  const clientTenantId = role === 'AGENCY' ? activeClientId : undefined;
  const storedUser = getStoredUser();

  const [tab, setTab] = useState<'schedule' | 'scorecards' | 'tests' | 'offer'>('schedule');
  const [selectedSlotTime, setSelectedSlotTime] = useState('2027-01-15T10:00:00Z');
  const [feedback, setFeedback] = useState('');

  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<Array<{ startAt: string; endAt: string }>>([
    { startAt: '2027-01-15T10:00:00Z', endAt: '2027-01-15T10:45:00Z' },
    { startAt: '2027-01-15T14:30:00Z', endAt: '2027-01-15T15:15:00Z' },
  ]);

  const currentEvaluatorId = isLiveMode && storedUser ? storedUser.id : role === 'MANAGER' ? 'manager-1' : 'recruiter-1';
  const currentEvaluatorName =
    isLiveMode && storedUser
      ? `${storedUser.firstName} ${storedUser.lastName}`
      : role === 'MANAGER'
        ? 'Karim Benali (Manager)'
        : 'Camille Laurent (Recruteur)';

  const [scoreTech, setScoreTech] = useState(85);
  const [scoreComm, setScoreComm] = useState(90);
  const [evalComment, setEvalComment] = useState('');
  const [evalRec, setEvalRec] = useState<'STRONG_YES' | 'YES' | 'NEUTRAL' | 'NO'>('YES');

  const [testRunning, setTestRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_ONLINE_TEST.durationMinutes * 60);
  const [mcqAnswer, setMcqAnswer] = useState('');
  const [codeAnswer, setCodeAnswer] = useState('');
  const [openAnswer, setOpenAnswer] = useState('');
  const [testScore, setTestScore] = useState<number | null>(null);
  const [manualGradeInput, setManualGradeInput] = useState(85);

  const [offerSalary, setOfferSalary] = useState(60000);
  const [offerStart, setOfferStart] = useState('2027-02-01');

  const {
    data: remoteBundle,
    isLoading: loadingPage,
    isError: loadError,
    refetch: loadRemoteAll,
  } = useQuery({
    queryKey: ['interviews-bundle', clientTenantId, selectedAppId],
    enabled: isLiveMode,
    queryFn: async () => {
      const [appsRes, ivRes, testsRes, offersRes] = await Promise.all([
        apiRequest<{ items: ApiApplicationLite[] }>('/applications', { clientTenantId }),
        apiRequest<{ items: Array<Record<string, unknown>> }>('/interviews', { clientTenantId }),
        apiRequest<{ tests: Array<RemoteOnlineTest>; submissions: Array<Record<string, unknown>> }>('/tests', { clientTenantId }),
        apiRequest<{ items: Array<Record<string, unknown>> }>('/offers', { clientTenantId }),
      ]);

      const targetAppId = selectedAppId || appsRes.items[0]?.id || '';
      let remoteEvals: MockEvaluation[] = [];
      let remoteHiddenCount = 0;

      if (targetAppId) {
        const evalRes = await apiRequest<{
          items: Array<{
            id: string;
            tenantId: string;
            applicationId: string;
            stage: string;
            evaluatorId: string;
            criteriaScores: Array<{ name: string; weight: number; score: number }>;
            weightedTotal: number;
            comment: string;
            recommendation: MockEvaluation['recommendation'];
            submittedAt?: string;
            evaluator?: { firstName: string; lastName: string; role: string };
          }>;
          hiddenUntilSubmittedCount: number;
        }>(`/evaluations/${targetAppId}`, { clientTenantId });

        remoteEvals = evalRes.items.map((ev) => ({
          id: ev.id,
          tenantId: ev.tenantId,
          applicationId: ev.applicationId,
          stage: ev.stage,
          evaluatorId: ev.evaluatorId,
          evaluatorName: ev.evaluator ? `${ev.evaluator.firstName} ${ev.evaluator.lastName} (${ev.evaluator.role})` : 'Évaluateur',
          criteriaScores: ev.criteriaScores || [],
          weightedTotal: ev.weightedTotal,
          comment: ev.comment,
          recommendation: ev.recommendation,
          submittedAt: ev.submittedAt || '',
        }));
        remoteHiddenCount = evalRes.hiddenUntilSubmittedCount || 0;
      }

      return {
        apps: appsRes.items,
        targetAppId,
        interviews: ivRes.items.map((iv) => ({
          id: String(iv.id),
          tenantId: String(iv.tenantId || ''),
          applicationId: String(iv.applicationId),
          candidateName: String(iv.candidateName || 'Candidat'),
          jobTitle: String(iv.jobTitle || 'Poste'),
          title: String(iv.title),
          stage: String(iv.stage),
          timezone: String(iv.timezone || 'Europe/Paris'),
          status: (iv.status as MockInterview['status']) || 'PROPOSED',
          videoLink: String(iv.videoLink || ''),
          participants: Array.isArray(iv.participants)
            ? iv.participants.map((p: Record<string, unknown>) => ({
                name: String(p.name || ''),
                email: String(p.email || ''),
                isMandatory: Boolean(p.isMandatory),
                calendarType: (p.externalCalendarType as 'CalDAV' | 'Google' | 'Outlook') || 'CalDAV',
                busyRanges: [],
              }))
            : [],
          slots: Array.isArray(iv.slots)
            ? iv.slots.map((s: Record<string, unknown>) => ({
                id: String(s.id),
                startAt: String(s.startAt),
                endAt: String(s.endAt),
                selected: Boolean(s.isSelected),
                conflict: Boolean(s.conflictDetected),
              }))
            : [],
        })),
        tests: Array.isArray(testsRes.tests) ? testsRes.tests : [],
        submissions: testsRes.submissions.map((sub) => ({
          id: String(sub.id),
          candidateName: String(sub.candidateName || 'Candidat'),
          autoScore: Number(sub.autoScore ?? 0),
          manualScore: sub.manualScore !== null && sub.manualScore !== undefined ? Number(sub.manualScore) : null,
          finalScore: Number(sub.finalScore ?? sub.autoScore ?? 0),
          openAnswerPreview: 'Soumission enregistrée en base',
        })),
        offers: offersRes.items.map((ol) => ({
          id: String(ol.id),
          applicationId: String(ol.applicationId),
          candidateName: String(ol.candidateName || 'Candidat'),
          jobTitle: String(ol.jobTitle || 'Poste'),
          salary: Number(ol.salary ?? 0),
          startDate: String(ol.startDate || '').slice(0, 10),
          status: (ol.signatureStatus as MockOfferLetter['status']) || 'SENT',
          signatureHash: ol.signatureHash ? String(ol.signatureHash) : undefined,
        })),
        evals: remoteEvals,
        hiddenCount: remoteHiddenCount,
      };
    },
  });

  useEffect(() => {
    if (!selectedAppId && remoteBundle?.targetAppId) {
      setSelectedAppId(remoteBundle.targetAppId);
    }
  }, [selectedAppId, remoteBundle?.targetAppId]);

  const remoteApps = remoteBundle?.apps || [];
  const remoteInterviews = remoteBundle?.interviews || [];
  const remoteEvals = remoteBundle?.evals || [];
  const remoteHiddenCount = remoteBundle?.hiddenCount || 0;
  const remoteOffers = remoteBundle?.offers || [];
  const remoteTests = remoteBundle?.tests || [];
  const remoteSubmissions = remoteBundle?.submissions || [];

  useEffect(() => {
    if (!testRunning || secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [testRunning, secondsLeft]);

  const activeInterviews = isLiveMode ? remoteInterviews : interviews;
  const activeOffers = isLiveMode ? remoteOffers : offerLetters;
  const activeSubmissions = isLiveMode ? remoteSubmissions : testSubmissions;

  const stageEvals = isLiveMode
    ? remoteEvals
    : evaluations.filter((e) => e.applicationId === 'app-1' && e.stage === 'Entretien manager');
  const hasCurrentSubmitted = stageEvals.some((e) => e.evaluatorId === currentEvaluatorId);
  const visibleEvals = isLiveMode
    ? stageEvals
    : hasCurrentSubmitted
      ? stageEvals
      : stageEvals.filter((e) => e.evaluatorId === currentEvaluatorId);
  const hiddenCount = isLiveMode ? remoteHiddenCount : stageEvals.length - visibleEvals.length;

  const activeAppObj = remoteApps.find((a) => a.id === selectedAppId) || remoteApps[0];
  const activeOnlineTest: RemoteOnlineTest = (isLiveMode && remoteTests[0]) ? remoteTests[0] : INITIAL_ONLINE_TEST;

  const leftSummary = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t(locale, 'interviewsSidebarTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {isLiveMode && remoteApps.length > 0 && (
          <div className="pb-2">
            <label className="mb-1 block font-medium text-muted-foreground">{t(locale, 'targetApplicationLabel')}</label>
            <select
              value={selectedAppId}
              onChange={(e) => setSelectedAppId(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-surface px-2 text-xs"
            >
              {remoteApps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.candidate ? `${a.candidate.firstName} ${a.candidate.lastName}` : a.id} — {a.jobOffer?.title || t(locale, 'tblOffer')}
                </option>
              ))}
            </select>
          </div>
        )}
        {(['schedule', 'scorecards', 'tests', 'offer'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`block w-full rounded px-2 py-1.5 text-start font-medium ${
              tab === k ? 'bg-primary-soft text-primary' : 'hover:bg-background'
            }`}
          >
            {k === 'schedule' && t(locale, 'tabScheduleShort')}
            {k === 'scorecards' && t(locale, 'tabScorecards')}
            {k === 'tests' && t(locale, 'tabTests')}
            {k === 'offer' && t(locale, 'tabOffer')}
          </button>
        ))}
      </CardContent>
    </Card>
  );

  const rightIndicators = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t(locale, 'criticalRulesTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5 text-foreground">
          <Lock className="h-3.5 w-3.5 text-primary" />
          {t(locale, 'ruleHiddenScores')}
        </p>
        <p className="flex items-center gap-1.5 text-foreground">
          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
          {t(locale, 'ruleMandatoryBusy')}
        </p>
      </CardContent>
    </Card>
  );

  return (
    <AppShell leftSummary={leftSummary} rightIndicators={rightIndicators}>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t(locale, 'interviewsTitle')}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {t(locale, 'interviewsSubtitle')} • {tf(locale, 'activeTimezoneLabel', { tz: timezone })}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 lg:hidden">
          {(['schedule', 'scorecards', 'tests', 'offer'] as const).map((k) => (
            <Button key={k} size="sm" variant={tab === k ? 'default' : 'outline'} onClick={() => setTab(k)}>
              {k === 'schedule' && t(locale, 'tabSchedule')}
              {k === 'scorecards' && t(locale, 'tabScorecards')}
              {k === 'tests' && t(locale, 'tabTests')}
              {k === 'offer' && t(locale, 'tabOffer')}
            </Button>
          ))}
        </div>
      </div>

      <ToastBanner message={feedback} onClose={() => setFeedback('')} />

      {isLiveMode && loadingPage ? (
        <LoadingState title={t(locale, 'loadingDataTitle')} />
      ) : isLiveMode && loadError ? (
        <ErrorState
          title={t(locale, 'loadErrorTitle')}
          description={t(locale, 'loadErrorDesc')}
          retryLabel={t(locale, 'retry')}
          onRetry={() => void loadRemoteAll()}
        />
      ) : (
        <>

      {tab === 'schedule' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CalendarCheck className="h-4 w-4 text-primary" />
                {t(locale, 'schedule2ClicksTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t(locale, 'freeSlotAria')}
                value={selectedSlotTime}
                onChange={(e) => setSelectedSlotTime(e.target.value)}
                className="h-9 rounded-md border border-border bg-surface px-3 text-xs"
              >
                {availableSlots.map((sl) => (
                  <option key={sl.startAt} value={sl.startAt}>
                    {new Date(sl.startAt).toLocaleString(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-US' : 'fr-FR', { timeZone: timezone })}
                  </option>
                ))}
              </select>
              {isLiveMode && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const start = new Date(Date.now() + 24 * 3600_000).toISOString();
                    const end = new Date(Date.now() + 72 * 3600_000).toISOString();
                    const res = await apiRequest<{ slots: Array<{ startAt: string; endAt: string }> }>('/interviews/available-slots', {
                      method: 'POST',
                      clientTenantId,
                      body: JSON.stringify({
                        participants: [{ email: storedUser?.email || 'recruiter@acmetech.fr', name: currentEvaluatorName, isMandatory: true }],
                        windowStart: start,
                        windowEnd: end,
                        durationMinutes: 45,
                      }),
                    });
                    if (res.slots.length > 0) {
                      setAvailableSlots(res.slots);
                      setSelectedSlotTime(res.slots[0].startAt);
                    }
                    setFeedback(tf(locale, 'fbSlotsFound', { count: res.slots.length }));
                  }}
                >
                  {t(locale, 'fetchAvailableSlotsBtn')}
                </Button>
              )}
              <Button
                onClick={async () => {
                  const end = new Date(new Date(selectedSlotTime).getTime() + 45 * 60_000).toISOString();
                  if (isLiveMode) {
                    if (!activeAppObj) {
                      setFeedback(t(locale, 'noActiveAppAvailable'));
                      return;
                    }
                    await apiRequest('/interviews', {
                      method: 'POST',
                      clientTenantId,
                      body: JSON.stringify({
                        applicationId: activeAppObj.id,
                        stage: activeAppObj.currentStage || 'INTERVIEW',
                        title: 'Entretien Technique Panel',
                        participants: [
                          {
                            email: storedUser?.email || 'recruiter@acmetech.fr',
                            name: currentEvaluatorName,
                            isMandatory: true,
                          },
                        ],
                        proposedSlots: [{ startAt: selectedSlotTime, endAt: end }],
                      }),
                    });
                    await loadRemoteAll();
                    setFeedback(t(locale, 'fbInterviewProposed'));
                  } else {
                    const r = scheduleInterview3Clicks({
                      tenantId: 'acme-tech',
                      applicationId: applications[0]?.id || 'app-1',
                      title: 'Entretien Technique Panel',
                      slotStartIso: selectedSlotTime,
                      slotEndIso: end,
                    });
                    setFeedback(r.ok ? t(locale, 'fbInterviewProposed') : r.error || 'Error');
                  }
                }}
              >
                {t(locale, 'proposeSlotBtn')}
              </Button>
            </CardContent>
          </Card>

          {activeInterviews.map((iv) => (
            <Card key={iv.id}>
              <CardHeader className="border-b border-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{iv.title}</CardTitle>
                    <p className="text-xs text-muted-foreground">{iv.candidateName} • {iv.jobTitle}</p>
                  </div>
                  <Badge variant={iv.status === 'CONFIRMED' ? 'success' : 'warning'}>
                    {translateStatus(locale, iv.status)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-xs">
                <div className="flex flex-wrap gap-2">
                  {iv.participants.map((p) => (
                    <Badge key={p.email} variant="default">
                      {p.name} ({p.calendarType}) {p.isMandatory ? `• ${t(locale, 'mandatoryBadge')}` : ''}
                    </Badge>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {iv.slots.map((sl) => (
                    <Button
                      key={sl.id}
                      size="sm"
                      variant={sl.conflict ? 'danger' : sl.selected ? 'success' : 'outline'}
                      onClick={async () => {
                        if (isLiveMode) {
                          try {
                            await apiRequest(`/interviews/${iv.id}/confirm`, {
                              method: 'POST',
                              clientTenantId,
                              body: JSON.stringify({ slotId: sl.id }),
                            });
                            await loadRemoteAll();
                            setFeedback(t(locale, 'fbSlotConfirmed'));
                          } catch (err) {
                            await loadRemoteAll();
                            setFeedback(err instanceof Error ? err.message : 'Conflict');
                          }
                        } else {
                          const res = confirmInterviewSlot(iv.id, sl.id);
                          setFeedback(res.ok ? t(locale, 'fbSlotConfirmed') : res.error || 'Conflict');
                        }
                      }}
                    >
                      {new Date(sl.startAt).toLocaleString(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-US' : 'fr-FR', { timeZone: timezone })}
                      {sl.conflict ? ` ${t(locale, 'conflictDetectedSuffix')}` : ''}
                    </Button>
                  ))}

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const firstSlot = iv.slots[0];
                      if (!firstSlot) return;
                      const targetEmail = iv.participants[2]?.email || iv.participants[0]?.email;
                      if (!targetEmail) return;
                      if (isLiveMode) {
                        await apiRequest('/interviews/calendar-sync', {
                          method: 'POST',
                          clientTenantId,
                          body: JSON.stringify({
                            participantEmail: targetEmail,
                            busySlots: [{ start: firstSlot.startAt, end: firstSlot.endAt, source: 'Agenda Externe' }],
                          }),
                        });
                        await loadRemoteAll();
                      } else {
                        simulateExternalCalendarBusy(iv.id, targetEmail, firstSlot.startAt, firstSlot.endAt);
                      }
                      setFeedback(t(locale, 'fbCalendarConflict'));
                    }}
                  >
                    {t(locale, 'simulateConflictBtn')}
                  </Button>
                </div>

                {iv.videoLink && (
                  <p className="flex items-center gap-1.5 text-primary">
                    <Video className="h-4 w-4" />
                    <a href={iv.videoLink} target="_blank" rel="noreferrer" className="underline">
                      {iv.videoLink}
                    </a>
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'scorecards' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardCheck className="h-4 w-4 text-primary" />
                {tf(locale, 'scorecardHeader', { name: currentEvaluatorName })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'techSkillsLabel')}</label>
                  <Input type="number" value={scoreTech} onChange={(e) => setScoreTech(Number(e.target.value))} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'commSkillsLabel')}</label>
                  <Input type="number" value={scoreComm} onChange={(e) => setScoreComm(Number(e.target.value))} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{t(locale, 'recommendationLabel')}</label>
                <select
                  value={evalRec}
                  onChange={(e) => setEvalRec(e.target.value as 'STRONG_YES' | 'YES' | 'NEUTRAL' | 'NO')}
                  className="h-9 rounded-md border border-border bg-surface px-3 text-xs"
                >
                  <option value="STRONG_YES">{t(locale, 'recStrongYes')}</option>
                  <option value="YES">{t(locale, 'recYes')}</option>
                  <option value="NEUTRAL">{t(locale, 'recNeutral')}</option>
                  <option value="NO">{t(locale, 'recNo')}</option>
                </select>
              </div>
              <textarea
                rows={3}
                placeholder={t(locale, 'detailedCommentPlaceholder')}
                value={evalComment}
                onChange={(e) => setEvalComment(e.target.value)}
                className="w-full rounded-md border border-border bg-surface p-2.5 text-sm"
              />
              <Button
                onClick={async () => {
                  const criteriaScores = [
                    { name: 'Compétences techniques', weight: 50, score: scoreTech },
                    { name: 'Communication & Équipe', weight: 50, score: scoreComm },
                  ];
                  if (isLiveMode && activeAppObj) {
                    await apiRequest('/evaluations', {
                      method: 'POST',
                      clientTenantId,
                      body: JSON.stringify({
                        applicationId: activeAppObj.id,
                        stage: activeAppObj.currentStage || 'INTERVIEW',
                        criteriaScores,
                        comment: evalComment || 'Avis soumis',
                        recommendation: evalRec,
                      }),
                    });
                    await loadRemoteAll();
                  } else {
                    submitEvaluation({
                      tenantId: 'acme-tech',
                      applicationId: 'app-1',
                      stage: 'Entretien manager',
                      evaluatorId: currentEvaluatorId,
                      evaluatorName: currentEvaluatorName,
                      criteriaScores,
                      comment: evalComment || 'Avis soumis',
                      recommendation: evalRec,
                    });
                  }
                  setFeedback(t(locale, 'fbScorecardSubmitted'));
                }}
              >
                {t(locale, 'submitEvaluationBtn')}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                {tf(locale, 'stageReviewsTitle', { visible: visibleEvals.length, hidden: hiddenCount })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {hiddenCount > 0 && (
                <div className="rounded border border-warning/40 bg-warning-soft p-3 text-xs text-warning">
                  {tf(locale, 'hiddenReviewsWarning', { hidden: hiddenCount })}
                </div>
              )}
              {visibleEvals.map((ev) => (
                <div key={ev.id} className="rounded border border-border bg-background p-3 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{ev.evaluatorName}</span>
                    <Badge variant="success">{ev.weightedTotal}/100 ({ev.recommendation})</Badge>
                  </div>
                  <p className="mt-1 text-muted-foreground">{ev.comment}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'tests' && (
        <Card>
          <CardHeader className="border-b border-border">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Timer className="h-4 w-4 text-primary" />
                {activeOnlineTest.title}
              </CardTitle>
              <Badge variant="warning">
                {t(locale, 'timerLabel')} : {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-4 text-sm">
            {!testRunning && testScore === null && (
              <Button onClick={() => setTestRunning(true)}>{t(locale, 'startTimedTestBtn')}</Button>
            )}
            {activeOnlineTest.questions.map((q) => (
              <div key={q.id} className="space-y-2 rounded border border-border bg-background p-3">
                <p className="text-xs font-medium">
                  [{q.type} • {q.points} pts] {q.prompt}
                </p>
                {q.type === 'MCQ' && q.options && (
                  <div className="space-y-1 text-xs">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={q.id}
                          checked={mcqAnswer === opt}
                          onChange={() => setMcqAnswer(opt)}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                )}
                {q.type === 'CODE' && (
                  <textarea
                    rows={3}
                    value={codeAnswer}
                    onChange={(e) => setCodeAnswer(e.target.value)}
                    placeholder="function normalizeSkill(s: string) { ... }"
                    className="w-full rounded border border-border bg-surface p-2 font-mono text-xs"
                  />
                )}
                {q.type === 'OPEN' && (
                  <textarea
                    rows={2}
                    value={openAnswer}
                    onChange={(e) => setOpenAnswer(e.target.value)}
                    className="w-full rounded border border-border bg-surface p-2 text-xs"
                  />
                )}
              </div>
            ))}
            <Button
              onClick={async () => {
                setTestRunning(false);
                if (isLiveMode && remoteTests[0] && activeAppObj) {
                  const firstMcq = activeOnlineTest.questions.find((q) => q.type === 'MCQ');
                  const answersMap: Record<string, string> = {};
                  if (firstMcq) answersMap[firstMcq.id] = mcqAnswer;
                  const sub = await apiRequest<{ autoScore: number }>(`/tests/${activeOnlineTest.id}/submit`, {
                    method: 'POST',
                    clientTenantId,
                    body: JSON.stringify({ applicationId: activeAppObj.id, answers: answersMap }),
                  });
                  setTestScore(sub.autoScore);
                  await loadRemoteAll();
                  return;
                }
                const auto = mcqAnswer === activeOnlineTest.questions[0]?.correctAnswer ? 40 : 0;
                const codePts = codeAnswer.includes('typescript') ? 40 : codeAnswer.trim() ? 20 : 0;
                const openPts = openAnswer.trim() ? 20 : 0;
                setTestScore(auto + codePts + openPts);
              }}
            >
              {t(locale, 'submitTestBtn')}
            </Button>
            {testScore !== null && (
              <Badge variant="success">{tf(locale, 'calculatedScoreBadge', { score: testScore })}</Badge>
            )}

            {role !== 'CANDIDATE' && (
              <div className="mt-4 space-y-3 border-t border-border pt-4">
                <h3 className="text-sm font-semibold">{t(locale, 'manualGradingTitle')}</h3>
                {activeSubmissions.map((sub) => (
                  <div key={sub.id} className="space-y-2 rounded border border-border bg-background p-3 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{sub.candidateName}</span>
                      <Badge variant="primary">Auto: {sub.autoScore}% • Final: {sub.finalScore}%</Badge>
                    </div>
                    <p className="text-muted-foreground">
                      {tf(locale, 'openAnswerLabel', { answer: sub.openAnswerPreview })}
                    </p>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        className="h-8 w-28"
                        value={manualGradeInput}
                        onChange={(e) => setManualGradeInput(Number(e.target.value))}
                      />
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (isLiveMode) {
                            await apiRequest(`/tests/submissions/${sub.id}/grade`, {
                              method: 'POST',
                              clientTenantId,
                              body: JSON.stringify({ manualScore: manualGradeInput }),
                            });
                            await loadRemoteAll();
                          } else {
                            gradeTestManual(sub.id, manualGradeInput);
                          }
                          setFeedback(
                            tf(locale, 'fbManualGradeSaved', {
                              score: manualGradeInput,
                              name: sub.candidateName,
                            }),
                          );
                        }}
                      >
                        {t(locale, 'saveManualGradeBtn')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'offer' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileSignature className="h-4 w-4 text-primary" />
                {t(locale, 'offerGenerationTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'grossSalaryLabel')}</label>
                  <Input type="number" value={offerSalary} onChange={(e) => setOfferSalary(Number(e.target.value))} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'startDateLabel')}</label>
                  <Input type="date" value={offerStart} onChange={(e) => setOfferStart(e.target.value)} />
                </div>
              </div>
              <Button
                onClick={async () => {
                  if (isLiveMode && activeAppObj) {
                    await apiRequest('/offers', {
                      method: 'POST',
                      clientTenantId,
                      body: JSON.stringify({
                        applicationId: activeAppObj.id,
                        templateName: 'CDI Standard',
                        content: `Proposition d'embauche pour ${activeAppObj.jobOffer?.title || 'Poste'}`,
                        salary: offerSalary,
                        startDate: offerStart,
                      }),
                    });
                    await loadRemoteAll();
                  } else {
                    createOfferLetter({
                      applicationId: 'app-1',
                      candidateName: 'Nadia Khelifi',
                      jobTitle: 'Développeur Fullstack TypeScript / React',
                      salary: offerSalary,
                      startDate: offerStart,
                    });
                  }
                  setFeedback(t(locale, 'fbOfferSent'));
                }}
              >
                {t(locale, 'sendOfferForSignBtn')}
              </Button>
            </CardContent>
          </Card>

          {activeOffers.map((ol) => (
            <Card key={ol.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs">
                <div>
                  <p className="text-sm font-semibold">{ol.candidateName} — {ol.jobTitle}</p>
                  <p className="text-muted-foreground">
                    {tf(locale, 'perYearStart', {
                      salary: ol.salary.toLocaleString(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-US' : 'fr-FR'),
                      date: ol.startDate,
                    })}
                  </p>
                  {ol.signatureHash && (
                    <p className="mt-1 font-mono text-success">
                      {tf(locale, 'signedHashLabel', { hash: ol.signatureHash })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={ol.status === 'SIGNED' ? 'success' : 'warning'}>
                    {translateStatus(locale, ol.status)}
                  </Badge>
                  {ol.status !== 'SIGNED' && (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={async () => {
                        if (isLiveMode) {
                          await apiRequest(`/offers/${ol.id}/sign`, { method: 'POST', body: JSON.stringify({}) });
                          await loadRemoteAll();
                        } else {
                          signOfferLetter(ol.id);
                        }
                      }}
                    >
                      {t(locale, 'signElectronicallyBtn')}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
        </>
      )}
    </AppShell>
  );
}
