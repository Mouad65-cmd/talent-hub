'use client';

import {
  Archive,
  CheckCircle2,
  Clock3,
  Copy,
  Globe2,
  Lock,
  Pencil,
  RotateCcw,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { JobStatus, MockJobOffer } from '@/data/mockJobs';
import { t, tf, translateContract, translateRemotePolicy, translateStage } from '@/lib/i18n';
import { formatDateInTimezone } from '@/lib/utils';
import type { Locale, UserRole } from '@/store/useAppStore';

interface JobDetailPanelProps {
  job: MockJobOffer;
  role: UserRole;
  locale: Locale;
  timezone: string;
  onActionFeedback: (message: string) => void;
  onStatusChange?: (jobId: string, nextStatus: JobStatus) => void;
  onDuplicate?: (job: MockJobOffer) => void;
  onEdit?: (job: MockJobOffer) => void;
}

export function JobDetailPanel({
  job,
  role,
  locale,
  timezone,
  onActionFeedback,
  onStatusChange,
  onDuplicate,
  onEdit,
}: JobDetailPanelProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-slate-200/80 bg-gradient-to-r from-slate-50/80 to-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={job.status} locale={locale} />
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {job.tenantName} • {job.department}
              </span>
            </div>
            <CardTitle className="pt-1 text-xl font-bold text-slate-900">{job.title}</CardTitle>
            <p className="text-sm font-medium text-slate-600">
              {job.location} • {translateRemotePolicy(locale, job.remotePolicy)} • {translateContract(locale, job.contractType)} • {job.salaryRange}
            </p>
            <p className="text-xs text-slate-400">
              {t(locale, 'closingOn')} {formatDateInTimezone(job.closesAt, locale, timezone)}
            </p>
          </div>
        </div>

        {/* Role-specific precise-verb action bar */}
        <div className="mt-4 flex flex-wrap gap-2">
          {role === 'CANDIDATE' && (
            <Button
              onClick={() =>
                onActionFeedback(tf(locale, 'fbQuickApplyOpened', { title: job.title }))
              }
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {t(locale, 'applyOffer')}
            </Button>
          )}

          {(role === 'RECRUITER' || role === 'TENANT_ADMIN' || role === 'AGENCY') && (
            <>
              {(job.status === 'DRAFT' || job.status === 'PENDING_APPROVAL') && (
                <Button
                  onClick={() => {
                    onStatusChange?.(job.id, 'PUBLISHED');
                    onActionFeedback(tf(locale, 'fbOfferPublished', { title: job.title }));
                  }}
                >
                  <Globe2 className="h-4 w-4" aria-hidden="true" />
                  {t(locale, 'publishOffer')}
                </Button>
              )}
              {(job.status === 'CLOSED' || job.status === 'ARCHIVED') && (
                <Button
                  onClick={() => {
                    onStatusChange?.(job.id, 'PUBLISHED');
                    onActionFeedback(tf(locale, 'fbOfferRepublished', { title: job.title }));
                  }}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {t(locale, 'republishOffer')}
                </Button>
              )}
              {job.status === 'DRAFT' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    onStatusChange?.(job.id, 'PENDING_APPROVAL');
                    onActionFeedback(tf(locale, 'fbOfferSubmitted', { title: job.title }));
                  }}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {t(locale, 'submitApproval')}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => onEdit?.(job)}
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                {t(locale, 'editOfferBtn')}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  onDuplicate?.(job);
                  onActionFeedback(tf(locale, 'fbOfferDuplicated', { title: job.title }));
                }}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {t(locale, 'duplicateOffer')}
              </Button>
              {job.status === 'PUBLISHED' && (
                <Button
                  variant="outline"
                  className="text-danger hover:bg-danger-soft"
                  onClick={() => {
                    onStatusChange?.(job.id, 'CLOSED');
                    onActionFeedback(tf(locale, 'fbOfferClosed', { title: job.title }));
                  }}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  {t(locale, 'closeOffer')}
                </Button>
              )}
              {job.status !== 'ARCHIVED' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    onStatusChange?.(job.id, 'ARCHIVED');
                    onActionFeedback(tf(locale, 'fbOfferArchived', { title: job.title }));
                  }}
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  {t(locale, 'archiveOffer')}
                </Button>
              )}
            </>
          )}

          {role === 'MANAGER' && job.status === 'PENDING_APPROVAL' && (
            <Button
              variant="success"
              onClick={() => {
                onStatusChange?.(job.id, 'PUBLISHED');
                onActionFeedback(tf(locale, 'fbOfferApproved', { title: job.title }));
              }}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t(locale, 'approveOffer')}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        <section>
          <p className="text-sm leading-relaxed text-foreground">{job.description}</p>
        </section>

        {/* Required Skills */}
        <section>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t(locale, 'requiredSkills')}
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {job.requiredSkills.map((skill) => (
              <Badge key={skill} variant="primary">
                {skill}
              </Badge>
            ))}
          </div>
        </section>

        {/* Weighted & Eliminatory Criteria */}
        {role !== 'CANDIDATE' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-lg border border-border bg-background p-3">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {t(locale, 'weightedCriteria')}
              </h4>
              <ul className="space-y-1.5 text-xs">
                {job.weightedCriteria.map((c) => (
                  <li key={c.label} className="flex items-center justify-between gap-2">
                    <span className="text-foreground">{c.label}</span>
                    <Badge variant="default">{c.weight}%</Badge>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-lg border border-border bg-background p-3">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <ShieldAlert className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                {t(locale, 'eliminatoryCriteria')}
              </h4>
              {job.eliminatoryCriteria.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t(locale, 'noEliminatoryCriteria')}</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {job.eliminatoryCriteria.map((c) => (
                    <li key={c.label}>
                      <span className="font-medium text-foreground">{c.label} :</span>{' '}
                      <span className="text-muted-foreground">{c.rule}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* Approval Workflow + Pipeline + Channels */}
        {role !== 'CANDIDATE' && (
          <div className="space-y-4 border-t border-border pt-4">
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t(locale, 'approvalCircuit')}
              </h4>
              <div className="flex flex-wrap gap-2">
                {job.approvalSteps.map((s) => (
                  <div
                    key={s.step}
                    className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                  >
                    {s.state === 'DONE' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    ) : (
                      <Clock3 className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                    )}
                    <span className="font-medium">{s.step}</span>
                    <span className="text-muted-foreground">({s.owner})</span>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t(locale, 'pipelineSteps')}
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                {job.pipelineStages.map((stage, idx) => (
                  <span key={stage} className="inline-flex items-center gap-1 text-xs">
                    <Badge variant="default">
                      {idx + 1}. {translateStage(locale, stage)}
                    </Badge>
                  </span>
                ))}
              </div>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t(locale, 'channels')}
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {job.channels.map((ch) => (
                  <Badge key={ch} variant="default">
                    {ch}
                  </Badge>
                ))}
              </div>
            </section>
          </div>
        )}

        <div className="flex items-center gap-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          <span>{t(locale, 'isolationNotice')}</span>
        </div>
      </CardContent>
    </Card>
  );
}
