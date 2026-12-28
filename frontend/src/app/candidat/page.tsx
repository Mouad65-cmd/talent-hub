'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Calendar,
  CheckCircle2,
  Download,
  Mail,
  ShieldAlert,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/shared/StateView';
import { ToastBanner } from '@/components/shared/ToastBanner';
import { apiRequest, getAccessToken } from '@/lib/apiClient';
import { t, tf, translateStage, translateStatus } from '@/lib/i18n';
import { formatDateInTimezone } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';

interface RemoteTrackedApp {
  id: string;
  tenantId: string;
  trackingToken: string;
  currentStage: string;
  status: string;
  source: string;
  jobOffer?: { title: string; location: string; contractType: string; pipelineStages?: string[] };
  candidate?: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string | null;
    location?: string | null;
    availability?: string | null;
    cvText?: string | null;
    normalizedSkills?: string[];
    retentionExpiresAt?: string | null;
    anonymizedAt?: string | null;
    consents?: Array<{ purpose: string; granted: boolean }>;
  };
  transitions?: Array<{ fromStage: string; toStage: string; note?: string | null; createdAt: string }>;
  interviews?: Array<{
    id: string;
    title: string;
    status: string;
    videoLink?: string | null;
    slots?: Array<{ id: string; startAt: string; endAt: string; isSelected: boolean }>;
  }>;
  messages?: Array<{ id: string; channel: string; subject: string; renderedContent: string; sentAt: string }>;
}

function CandidatePortalInner() {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get('token');
  const { locale, timezone } = useAppStore();
  const {
    candidates,
    applications,
    messages,
    interviews,
    updateCandidateProfile,
    updateCandidateConsents,
    anonymizeCandidateData,
    confirmInterviewSlot,
    sendMessage,
  } = usePlatformDataStore();

  const isLiveMode = process.env.NODE_ENV !== 'test' && Boolean(getAccessToken());

  const [tab, setTab] = useState<'timeline' | 'profile' | 'messages' | 'data'>('timeline');
  const [trackingQuery, setTrackingQuery] = useState(urlToken || 'TH-2026-NADIA');
  const [replyText, setReplyText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [remoteApp, setRemoteApp] = useState<RemoteTrackedApp | null>(null);
  const [profileDraft, setProfileDraft] = useState({
    firstName: '',
    lastName: '',
    location: '',
    availability: '',
    cvText: '',
    talentPoolConsent: true,
    agencyShareConsent: false,
  });

  const loadRemoteTracking = useCallback(async (token: string) => {
    if (!isLiveMode || !token.trim()) return;
    try {
      const data = await apiRequest<RemoteTrackedApp>(
        `/public/applications/track/${encodeURIComponent(token.trim())}`,
      );
      setRemoteApp(data);
      const consents = data.candidate?.consents || [];
      setProfileDraft({
        firstName: data.candidate?.firstName || '',
        lastName: data.candidate?.lastName || '',
        location: data.candidate?.location || '',
        availability: data.candidate?.availability || '',
        cvText: data.candidate?.cvText || '',
        talentPoolConsent: consents.some((c) => c.purpose === 'TALENT_POOL' && c.granted),
        agencyShareConsent: consents.some((c) => c.purpose === 'AGENCY_SHARE' && c.granted),
      });
    } catch {
      setRemoteApp(null);
    }
  }, [isLiveMode]);

  useEffect(() => {
    if (urlToken) {
      setTrackingQuery(urlToken);
    }
  }, [urlToken]);

  useEffect(() => {
    if (!isLiveMode) return;
    if (!urlToken && trackingQuery === 'TH-2026-NADIA') {
      // Auto-load first real application's trackingToken from Postgres
      apiRequest<{ items: Array<{ trackingToken: string }> }>('/applications')
        .then((res) => {
          if (res.items?.[0]?.trackingToken) {
            setTrackingQuery(res.items[0].trackingToken);
          }
        })
        .catch(() => {});
    }
  }, [isLiveMode, urlToken, trackingQuery]);

  useEffect(() => {
    if (isLiveMode && trackingQuery.trim()) {
      void loadRemoteTracking(trackingQuery);
    }
  }, [isLiveMode, trackingQuery, loadRemoteTracking]);

  const mockApp = applications.find(
    (a) => a.trackingToken.toLowerCase() === trackingQuery.trim().toLowerCase(),
  );
  const mockCandidate = mockApp
    ? candidates.find((c) => c.id === mockApp.candidateId)
    : undefined;

  const activeCandidate = isLiveMode ? remoteApp?.candidate : mockCandidate;
  const activeJobTitle = isLiveMode ? remoteApp?.jobOffer?.title || 'Poste' : mockApp?.jobTitle || '';
  const activeStage = isLiveMode ? remoteApp?.currentStage || '' : mockApp?.currentStage || '';
  const activeStatus = isLiveMode ? remoteApp?.status || '' : mockApp?.status || '';
  const activeSource = isLiveMode ? remoteApp?.source || '' : mockApp?.source || '';
  const hasTrackedApp = isLiveMode ? Boolean(remoteApp) : Boolean(mockApp);
  const stepperStages = isLiveMode
    ? (remoteApp?.jobOffer?.pipelineStages && remoteApp.jobOffer.pipelineStages.length > 0
        ? remoteApp.jobOffer.pipelineStages
        : ['SOURCING', 'SCREENING', 'TEST', 'INTERVIEW', 'OFFER', 'HIRED'])
    : ['Tri initial', 'Entretien RH', 'Test technique', 'Entretien manager', 'Offre', 'Embauche'];
  const activeStageIdx = Math.max(0, stepperStages.indexOf(activeStage));

  const candMessages = isLiveMode
    ? (remoteApp?.messages || []).map((m) => ({
        id: m.id,
        sender: m.channel === 'PORTAL' ? `${activeCandidate?.firstName || ''} ${activeCandidate?.lastName || ''}` : 'Recrutement',
        subject: m.subject,
        body: m.renderedContent,
        sentAt: m.sentAt,
      }))
    : messages.filter((m) => m.applicationId === mockApp?.id);

  const candInterviews = isLiveMode
    ? (remoteApp?.interviews || []).map((iv) => ({
        id: iv.id,
        title: iv.title,
        status: iv.status,
        videoLink: iv.videoLink || '',
        slots: (iv.slots || []).map((s) => ({
          id: s.id,
          startAt: s.startAt,
          selected: s.isSelected,
        })),
      }))
    : interviews.filter((iv) => iv.applicationId === mockApp?.id);

  const transitions = isLiveMode
    ? (remoteApp?.transitions || []).map((tr) => ({
        from: tr.fromStage,
        to: tr.toStage,
        note: tr.note || undefined,
        at: tr.createdAt,
      }))
    : mockApp?.transitions || [];

  function handleExportJson() {
    if (!activeCandidate) return;
    const payload = { candidate: activeCandidate, application: isLiveMode ? remoteApp : mockApp, messages: candMessages };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `talenthub-donnees-${activeCandidate.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(t(locale, 'fbJsonExported'));
  }

  const leftSummary = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <UserCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
          {activeCandidate ? `${activeCandidate.firstName} ${activeCandidate.lastName}` : t(locale, 'candidateTrackingFallback')}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {activeCandidate ? activeCandidate.email || t(locale, 'anonymizedProfile') : t(locale, 'enterValidTrackCode')}
        </p>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <div className="flex flex-wrap gap-1">
          {(activeCandidate?.normalizedSkills || []).map((s) => (
            <Badge key={s} variant="primary">
              {s}
            </Badge>
          ))}
        </div>
        <div className="border-t border-border pt-2 space-y-1">
          {(['timeline', 'profile', 'messages', 'data'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`block w-full rounded px-2 py-1.5 text-start font-medium ${
                tab === k ? 'bg-primary-soft text-primary' : 'hover:bg-background'
              }`}
            >
              {k === 'timeline' && t(locale, 'tabTimeline')}
              {k === 'profile' && t(locale, 'tabCandProfile')}
              {k === 'messages' && tf(locale, 'tabCandMessages', { count: candMessages.length })}
              {k === 'data' && t(locale, 'tabCandData')}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );

  const rightIndicators = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t(locale, 'noAccountTrackingTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <label htmlFor="track-code" className="block font-medium text-foreground">
          {t(locale, 'trackingCodeLabel')}
        </label>
        <Input
          id="track-code"
          value={trackingQuery}
          onChange={(e) => setTrackingQuery(e.target.value)}
          placeholder="TH-2026-..."
        />
        {activeCandidate?.retentionExpiresAt && (
          <p className="text-muted-foreground">
            {tf(locale, 'retentionUntil', {
              date: formatDateInTimezone(activeCandidate.retentionExpiresAt, locale, timezone),
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );

  return (
    <AppShell leftSummary={leftSummary} rightIndicators={rightIndicators}>
      <Card className="border-slate-200/80 bg-gradient-to-r from-white via-white to-slate-50/80">
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-5">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{t(locale, 'candidatePortalTitle')}</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {t(locale, 'candidatePortalSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 lg:hidden">
            {(['timeline', 'profile', 'messages', 'data'] as const).map((k) => (
              <Button key={k} size="sm" variant={tab === k ? 'default' : 'outline'} onClick={() => setTab(k)}>
                {k === 'timeline' && t(locale, 'tabTimeline')}
                {k === 'profile' && t(locale, 'tabCandProfile')}
                {k === 'messages' && tf(locale, 'tabCandMessages', { count: candMessages.length })}
                {k === 'data' && t(locale, 'tabCandData')}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <ToastBanner message={feedback} onClose={() => setFeedback('')} />

      {tab === 'timeline' && (
        <div className="space-y-4">
          {!hasTrackedApp ? (
            <EmptyState
              title={t(locale, 'noAppFoundTitle')}
              description={t(locale, 'noAppFoundDesc')}
            />
          ) : (
            <>
              <Card>
                <CardHeader className="border-b border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{activeJobTitle}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {tf(locale, 'trackingCodeColon', { code: trackingQuery, source: activeSource })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="default">
                        {tf(locale, 'stepperStepOf', {
                          current: activeStageIdx + 1,
                          total: stepperStages.length,
                        })}
                      </Badge>
                      <Badge variant={activeStatus === 'REJECTED' ? 'danger' : 'success'}>
                        {translateStage(locale, activeStage)} ({translateStatus(locale, activeStatus)})
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5 pt-4">
                  {/* Horizontal Progression Stepper */}
                  <div className="overflow-x-auto pb-1">
                    <div
                      className="grid min-w-[540px] gap-2"
                      style={{ gridTemplateColumns: `repeat(${stepperStages.length}, minmax(0, 1fr))` }}
                    >
                      {stepperStages.map((st, idx) => {
                        const isDone = idx < activeStageIdx;
                        const isCurrent = idx === activeStageIdx;
                        return (
                          <div
                            key={st}
                            className={`rounded-xl border p-2.5 transition ${
                              isDone
                                ? 'border-emerald-300 bg-emerald-50/70'
                                : isCurrent
                                  ? 'border-2 border-[#F97316] bg-[#FFF7ED]'
                                  : 'border-slate-200 bg-slate-50/70 opacity-70'
                            }`}
                          >
                            <div
                              className={`truncate text-xs font-bold ${
                                isDone
                                  ? 'text-emerald-700'
                                  : isCurrent
                                    ? 'text-[#C2410C]'
                                    : 'text-slate-500'
                              }`}
                            >
                              {isDone ? '✓ ' : isCurrent ? '● ' : ''}
                              {idx + 1}. {translateStage(locale, st)}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {isDone
                                ? t(locale, 'stepperDone')
                                : isCurrent
                                  ? t(locale, 'stepperInProgress')
                                  : t(locale, 'stepperUpcoming')}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h2 className="mb-3 text-sm font-semibold">{t(locale, 'appTimelineHeading')}</h2>
                    <ol className="space-y-3 border-s-2 border-primary/30 ps-4">
                      {transitions.map((tr, i) => (
                        <li key={i} className="relative">
                          <span className="text-xs text-muted-foreground">
                            {formatDateInTimezone(tr.at, locale, timezone)}
                          </span>
                          <p className="text-sm font-semibold text-foreground">
                            {translateStage(locale, tr.from)} → {translateStage(locale, tr.to)}
                          </p>
                          {tr.note && <p className="text-xs text-muted-foreground">{tr.note}</p>}
                        </li>
                      ))}
                    </ol>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                    {t(locale, 'interviewsAndSlotsHeading')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {candInterviews.length === 0 ? (
                    <p className="text-xs text-muted-foreground">{t(locale, 'noSlotProposedYet')}</p>
                  ) : (
                    candInterviews.map((iv) => (
                      <div key={iv.id} className="space-y-2 rounded-md border border-border p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold">{iv.title}</span>
                          <Badge variant={iv.status === 'CONFIRMED' ? 'success' : 'warning'}>
                            {translateStatus(locale, iv.status)}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {iv.slots.map((sl) => (
                            <Button
                              key={sl.id}
                              size="sm"
                              variant={sl.selected ? 'success' : 'outline'}
                              disabled={iv.status === 'CONFIRMED'}
                              onClick={async () => {
                                if (isLiveMode) {
                                  try {
                                    await apiRequest(
                                      `/public/applications/track/${encodeURIComponent(trackingQuery)}/interviews/${iv.id}/confirm`,
                                      { method: 'POST', body: JSON.stringify({ slotId: sl.id }) },
                                    );
                                    await loadRemoteTracking(trackingQuery);
                                    setFeedback(tf(locale, 'fbCandidateSlotConfirmed', { link: iv.videoLink }));
                                  } catch (err) {
                                    setFeedback(err instanceof Error ? err.message : 'Conflict');
                                  }
                                } else {
                                  const r = confirmInterviewSlot(iv.id, sl.id);
                                  setFeedback(
                                    r.ok ? tf(locale, 'fbCandidateSlotConfirmed', { link: iv.videoLink }) : r.error || 'Conflict',
                                  );
                                }
                              }}
                            >
                              {new Date(sl.startAt).toLocaleString(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-US' : 'fr-FR', { timeZone: timezone })}
                            </Button>
                          ))}
                        </div>
                        {iv.status === 'CONFIRMED' && iv.videoLink && (
                          <p className="text-xs text-success">
                            {t(locale, 'videoReadyLabel')}{' '}
                            <a href={iv.videoLink} target="_blank" rel="noreferrer" className="underline">
                              {iv.videoLink}
                            </a>
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {tab === 'profile' && activeCandidate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t(locale, 'myCandidateProfileTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldFirstName')}</label>
                <Input
                  value={isLiveMode ? profileDraft.firstName : activeCandidate.firstName}
                  onChange={(e) =>
                    isLiveMode
                      ? setProfileDraft((d) => ({ ...d, firstName: e.target.value }))
                      : updateCandidateProfile(activeCandidate.id, { firstName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldLastName')}</label>
                <Input
                  value={isLiveMode ? profileDraft.lastName : activeCandidate.lastName}
                  onChange={(e) =>
                    isLiveMode
                      ? setProfileDraft((d) => ({ ...d, lastName: e.target.value }))
                      : updateCandidateProfile(activeCandidate.id, { lastName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldCity')}</label>
                <Input
                  value={isLiveMode ? profileDraft.location : activeCandidate.location || ''}
                  onChange={(e) =>
                    isLiveMode
                      ? setProfileDraft((d) => ({ ...d, location: e.target.value }))
                      : updateCandidateProfile(activeCandidate.id, { location: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldAvailability')}</label>
                <Input
                  value={isLiveMode ? profileDraft.availability : activeCandidate.availability || ''}
                  onChange={(e) =>
                    isLiveMode
                      ? setProfileDraft((d) => ({ ...d, availability: e.target.value }))
                      : updateCandidateProfile(activeCandidate.id, {
                          availability: e.target.value as 'Immédiate' | '1 mois' | '3 mois',
                        })
                  }
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldCvSummary')}</label>
              <textarea
                rows={4}
                value={isLiveMode ? profileDraft.cvText : activeCandidate.cvText || ''}
                onChange={(e) =>
                  isLiveMode
                    ? setProfileDraft((d) => ({ ...d, cvText: e.target.value }))
                    : updateCandidateProfile(activeCandidate.id, { cvText: e.target.value })
                }
                className="w-full rounded-md border border-border bg-surface p-2.5 text-sm"
              />
            </div>
            <Button
              onClick={async () => {
                if (isLiveMode) {
                  await apiRequest(`/public/applications/track/${encodeURIComponent(trackingQuery)}/profile`, {
                    method: 'PATCH',
                    body: JSON.stringify(profileDraft),
                  });
                  await loadRemoteTracking(trackingQuery);
                }
                setFeedback(t(locale, 'fbProfileUpdated'));
              }}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t(locale, 'saveProfileBtn')}
            </Button>
          </CardContent>
        </Card>
      )}

      {tab === 'messages' && activeCandidate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
              {t(locale, 'candMessagingTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {candMessages.map((m) => (
              <div key={m.id} className="rounded-md border border-border bg-background p-3 text-sm">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{m.sender}</span>
                  <span>{formatDateInTimezone(m.sentAt, locale, timezone)}</span>
                </div>
                <p className="mt-1 font-medium">{m.subject}</p>
                <p className="mt-1 text-xs text-foreground">{m.body}</p>
              </div>
            ))}
            <div className="flex gap-2 pt-2">
              <Input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t(locale, 'replyRecruiterPlaceholder')}
              />
              <Button
                onClick={async () => {
                  if (!replyText.trim()) return;
                  if (isLiveMode) {
                    await apiRequest(`/public/applications/track/${encodeURIComponent(trackingQuery)}/messages`, {
                      method: 'POST',
                      body: JSON.stringify({ body: replyText }),
                    });
                    await loadRemoteTracking(trackingQuery);
                  } else if (mockApp) {
                    sendMessage({
                      tenantId: mockApp.tenantId,
                      applicationId: mockApp.id,
                      sender: `${activeCandidate.firstName} ${activeCandidate.lastName}`,
                      recipient: 'recruiter@acmetech.fr',
                      subject: `Re: ${mockApp.jobTitle}`,
                      body: replyText,
                      channel: 'PORTAL',
                    });
                  }
                  setReplyText('');
                  setFeedback(t(locale, 'fbMessageSent'));
                }}
              >
                {t(locale, 'sendMessageBtn')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'data' && activeCandidate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-primary" aria-hidden="true" />
              {t(locale, 'personalDataGdprTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-2 rounded-md border border-border bg-background p-3 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isLiveMode ? profileDraft.talentPoolConsent : mockCandidate?.consents.talentPool ?? false}
                  onChange={async (e) => {
                    const next = e.target.checked;
                    if (isLiveMode) {
                      setProfileDraft((d) => ({ ...d, talentPoolConsent: next }));
                      await apiRequest(`/public/applications/track/${encodeURIComponent(trackingQuery)}/profile`, {
                        method: 'PATCH',
                        body: JSON.stringify({ consents: { talentPool: next } }),
                      });
                    } else if (mockCandidate) {
                      updateCandidateConsents(mockCandidate.id, {
                        ...mockCandidate.consents,
                        talentPool: next,
                      });
                    }
                  }}
                />
                <span>{t(locale, 'consentTalentPoolLabel')}</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isLiveMode ? profileDraft.agencyShareConsent : mockCandidate?.consents.agencyShare ?? false}
                  onChange={async (e) => {
                    const next = e.target.checked;
                    if (isLiveMode) {
                      setProfileDraft((d) => ({ ...d, agencyShareConsent: next }));
                      await apiRequest(`/public/applications/track/${encodeURIComponent(trackingQuery)}/profile`, {
                        method: 'PATCH',
                        body: JSON.stringify({ consents: { agencyShare: next } }),
                      });
                    } else if (mockCandidate) {
                      updateCandidateConsents(mockCandidate.id, {
                        ...mockCandidate.consents,
                        agencyShare: next,
                      });
                    }
                  }}
                />
                <span>{t(locale, 'consentAgencyShareLabel')}</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={handleExportJson}>
                <Download className="h-4 w-4" aria-hidden="true" />
                {t(locale, 'exportJsonBtn')}
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  if (isLiveMode) {
                    await apiRequest(`/public/applications/track/${encodeURIComponent(trackingQuery)}/anonymize`, {
                      method: 'POST',
                      body: JSON.stringify({}),
                    });
                    await loadRemoteTracking(trackingQuery);
                  } else {
                    anonymizeCandidateData(activeCandidate.id, `${activeCandidate.firstName} (${t(locale, 'navProfile')})`);
                  }
                  setFeedback(t(locale, 'fbAnonymizedNow'));
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t(locale, 'anonymizeMeBtn')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      {(tab === 'profile' || tab === 'messages' || tab === 'data') && !activeCandidate && (
        <EmptyState
          title={t(locale, 'noAppSelectedTitle')}
          description={t(locale, 'noAppSelectedDesc')}
        />
      )}
    </AppShell>
  );
}

function PortalSuspenseFallback() {
  const { locale } = useAppStore();
  return <div className="p-8 text-center text-sm">{t(locale, 'portalLoading')}</div>;
}

export default function CandidatePortalPage() {
  return (
    <Suspense fallback={<PortalSuspenseFallback />}>
      <CandidatePortalInner />
    </Suspense>
  );
}
