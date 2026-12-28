'use client';

import { useState } from 'react';
import { CheckCircle2, FileUp, Globe2, MapPin, Send, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { MockJobOffer } from '@/data/mockJobs';
import { apiRequest } from '@/lib/apiClient';
import { t, tf, translateContract, translateRemotePolicy } from '@/lib/i18n';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';
import { useAppStore } from '@/store/useAppStore';

export function CareerSiteClient({
  tenantSlug,
  tenantName,
  brandColor = '#1F4FD8',
  ssrJobs,
}: {
  tenantSlug: string;
  tenantName: string;
  brandColor?: string;
  ssrJobs: MockJobOffer[];
}) {
  const { locale } = useAppStore();
  const submitPublicApplication = usePlatformDataStore((s) => s.submitPublicApplication);
  const [selectedJob, setSelectedJob] = useState<MockJobOffer>(ssrJobs[0]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('Paris');
  const [skillsRaw, setSkillsRaw] = useState('TypeScript, React');
  const [cvText, setCvText] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [consentRecruitment, setConsentRecruitment] = useState(true);
  const [consentTalentPool, setConsentTalentPool] = useState(true);
  const [resultMsg, setResultMsg] = useState<{ type: 'ok' | 'err'; text: string; token?: string } | null>(null);

  function applySelectedFile(file?: File) {
    if (!file) return;
    setCvFile(file);
    setCvFileName(file.name);
    if (!cvText) {
      setCvText(`CV importé (${file.name}) — ${firstName} ${lastName} — Compétences : ${skillsRaw}`);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    applySelectedFile(e.target.files?.[0]);
  }

  function handleDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
    applySelectedFile(e.dataTransfer.files?.[0]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;

    if (process.env.NODE_ENV !== 'test') {
      setSubmitting(true);
      setResultMsg(null);
      try {
        const formData = new FormData();
        formData.append('firstName', firstName);
        formData.append('lastName', lastName);
        formData.append('email', email);
        formData.append('phone', phone);
        formData.append('location', location);
        formData.append('skills', skillsRaw);
        formData.append('cvText', cvText);
        formData.append('consentGranted', String(consentRecruitment));
        if (cvFile) {
          formData.append('cv', cvFile);
        }

        const res = await apiRequest<{
          applicationId: string;
          trackingToken: string;
          currentStage: string;
          matchScore: number;
        }>(`/public/careers/${encodeURIComponent(tenantSlug)}/jobs/${encodeURIComponent(selectedJob.id)}/apply`, {
          method: 'POST',
          body: formData,
        });

        setResultMsg({
          type: 'ok',
          text: tf(locale, 'fbAppSubmittedLive', { score: res.matchScore }),
          token: res.trackingToken,
        });
      } catch (err) {
        setResultMsg({
          type: 'err',
          text: err instanceof Error ? err.message : t(locale, 'errSubmissionGeneric'),
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const res = submitPublicApplication({
      tenantId: tenantSlug,
      jobId: selectedJob.id,
      firstName,
      lastName,
      email,
      phone,
      location,
      cvText,
      skills: skillsRaw.split(','),
      consentRecruitment,
      consentTalentPool,
    });
    if (res.ok) {
      setResultMsg({
        type: 'ok',
        text: t(locale, 'fbAppSubmittedMock'),
        token: res.trackingToken,
      });
    } else {
      setResultMsg({ type: 'err', text: res.error || t(locale, 'errSubmissionGeneric') });
    }
  }

  const leftSummary = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Globe2 className="h-4 w-4 text-primary" aria-hidden="true" />
          {tf(locale, 'careerSiteTitlePrefix', { name: tenantName })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-muted-foreground">
        <p>{t(locale, 'careerSiteIntro')}</p>
        <div className="flex flex-wrap gap-1 pt-1">
          <Badge variant="primary">FR</Badge>
          <Badge variant="primary">EN</Badge>
          <Badge variant="primary">AR (RTL)</Badge>
        </div>
      </CardContent>
    </Card>
  );

  const rightIndicators = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t(locale, 'appAndPrivacyTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5 text-foreground">
          <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
          {t(locale, 'quickApplyRule')}
        </p>
        <p className="flex items-center gap-1.5 text-foreground">
          <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
          {t(locale, 'singleActiveAppRule')}
        </p>
        <p>{t(locale, 'careerRetentionInfo')}</p>
      </CardContent>
    </Card>
  );

  const tenantInitials = tenantName
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <AppShell requireAuth={false} leftSummary={leftSummary} rightIndicators={rightIndicators}>
      <div
        className="relative overflow-hidden rounded-2xl p-6 text-white shadow-elevated"
        style={{ background: `linear-gradient(135deg, ${brandColor} 0%, #0B1120 100%)` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-base font-extrabold text-[#0B1120] shadow-sm">
              {tenantInitials || 'TH'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-white">
                  {tf(locale, 'careerOpenPositionsHeading', { name: tenantName, count: ssrJobs.length })}
                </h1>
                <span className="rounded-full bg-[#F97316] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  {tf(locale, 'careerOpenCountBadge', { count: ssrJobs.length })}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-200">
                {tf(locale, 'careerDedicatedSubtitle', { lang: locale.toUpperCase() })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {resultMsg && (
        <div
          role={resultMsg.type === 'err' ? 'alert' : 'status'}
          className={`rounded-lg border px-4 py-3 text-sm ${
            resultMsg.type === 'ok'
              ? 'border-success/40 bg-success-soft text-success'
              : 'border-danger/40 bg-danger-soft text-danger'
          }`}
        >
          <p className="font-medium">{resultMsg.text}</p>
          {resultMsg.token && (
            <a
              href={`/candidat?token=${encodeURIComponent(resultMsg.token)}`}
              className="mt-1 inline-block font-bold underline"
            >
              {tf(locale, 'openMyTrackingLink', { token: resultMsg.token })}
            </a>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[320px_minmax(0,1fr)] xl:items-start">
        <section aria-label={t(locale, 'publicOffersAria')} className="space-y-2.5">
          {ssrJobs.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => {
                setSelectedJob(job);
                setResultMsg(null);
              }}
              className={`w-full rounded-lg border p-3.5 text-start transition-colors ${
                selectedJob?.id === job.id
                  ? 'border-primary bg-primary-soft/40'
                  : 'border-border bg-surface hover:border-primary/40'
              }`}
            >
              <h2 className="text-sm font-semibold text-foreground">{job.title}</h2>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {job.location} • {translateRemotePolicy(locale, job.remotePolicy)} • {translateContract(locale, job.contractType)}
              </p>
            </button>
          ))}
        </section>

        {selectedJob && (
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="text-base">{selectedJob.title}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {selectedJob.location} • {translateContract(locale, selectedJob.contractType)} • {selectedJob.salaryRange}
              </p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <p className="text-sm text-foreground">{selectedJob.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {selectedJob.requiredSkills.map((sk) => (
                  <Badge key={sk} variant="primary">
                    {sk}
                  </Badge>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3 border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-foreground">
                  {t(locale, 'applyHeadingNoAccount')}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cand-fn" className="mb-1 block text-xs font-medium">
                      {t(locale, 'fieldFirstNameReq')}
                    </label>
                    <Input id="cand-fn" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cand-ln" className="mb-1 block text-xs font-medium">
                      {t(locale, 'fieldLastNameReq')}
                    </label>
                    <Input id="cand-ln" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cand-em" className="mb-1 block text-xs font-medium">
                      {t(locale, 'fieldEmailReq')}
                    </label>
                    <Input id="cand-em" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cand-ph" className="mb-1 block text-xs font-medium">
                      {t(locale, 'fieldPhone')}
                    </label>
                    <Input id="cand-ph" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cand-loc" className="mb-1 block text-xs font-medium">
                      {t(locale, 'fieldCity')}
                    </label>
                    <Input id="cand-loc" value={location} onChange={(e) => setLocation(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cand-sk" className="mb-1 block text-xs font-medium">
                      {t(locale, 'fieldKeySkills')}
                    </label>
                    <Input id="cand-sk" value={skillsRaw} onChange={(e) => setSkillsRaw(e.target.value)} />
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium">{t(locale, 'importCvLabel')}</span>
                  <label
                    htmlFor="cand-cv-file"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                      isDragging
                        ? 'border-[#F97316] bg-[#FFF7ED]'
                        : cvFileName
                          ? 'border-emerald-400 bg-emerald-50/60'
                          : 'border-slate-300 bg-slate-50/80 hover:border-primary hover:bg-blue-50/40'
                    }`}
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-primary shadow-sm">
                      <FileUp className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 text-xs font-semibold text-slate-800">
                      {cvFileName ? tf(locale, 'dropzoneSelected', { file: cvFileName }) : t(locale, 'dropzonePrompt')}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">{t(locale, 'dropzoneHint')}</p>
                    <input
                      id="cand-cv-file"
                      type="file"
                      accept=".pdf,.doc,.docx,.txt"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div>
                  <label htmlFor="cand-cv-txt" className="mb-1 block text-xs font-medium">
                    {t(locale, 'manualCvFallbackLabel')}
                  </label>
                  <textarea
                    id="cand-cv-txt"
                    rows={3}
                    value={cvText}
                    onChange={(e) => setCvText(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface p-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>

                <div className="space-y-2 rounded-md border border-border bg-background p-3 text-xs">
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={consentRecruitment}
                      onChange={(e) => setConsentRecruitment(e.target.checked)}
                      required
                    />
                    <span>{t(locale, 'consentRecruitmentReq')}</span>
                  </label>
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={consentTalentPool}
                      onChange={(e) => setConsentTalentPool(e.target.checked)}
                    />
                    <span>{t(locale, 'consentTalentPoolFuture')}</span>
                  </label>
                </div>

                <Button type="submit" disabled={submitting}>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {submitting ? t(locale, 'submittingApplicationBtn') : t(locale, 'submitApplicationBtn')}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
