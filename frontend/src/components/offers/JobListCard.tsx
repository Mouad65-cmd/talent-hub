'use client';

import { MapPin, Users, Briefcase } from 'lucide-react';
import { cn, formatDateInTimezone } from '@/lib/utils';
import { t, translateContract, translateRemotePolicy } from '@/lib/i18n';
import type { MockJobOffer } from '@/data/mockJobs';
import type { Locale } from '@/store/useAppStore';
import { StatusBadge } from '@/components/shared/StatusBadge';

interface JobListCardProps {
  job: MockJobOffer;
  selected: boolean;
  locale: Locale;
  timezone: string;
  onSelect: (id: string) => void;
}

export function JobListCard({
  job,
  selected,
  locale,
  timezone,
  onSelect,
}: JobListCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(job.id)}
      aria-pressed={selected}
      className={cn(
        'group relative w-full rounded-xl border p-4 text-start transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        selected
          ? 'border-primary/60 bg-gradient-to-br from-primary-soft/60 to-white shadow-elevated ring-1 ring-primary/20'
          : 'border-slate-200/80 bg-surface shadow-card hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-elevated',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className={cn('text-sm font-bold transition-colors', selected ? 'text-primary' : 'text-slate-900 group-hover:text-primary')}>
          {job.title}
        </h3>
        <StatusBadge status={job.status} locale={locale} />
      </div>

      <p className="mt-1 text-xs font-medium text-slate-500">
        {job.tenantName} • {job.department}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5">
          <MapPin className="h-3 w-3 text-slate-500" aria-hidden="true" />
          {job.location} ({translateRemotePolicy(locale, job.remotePolicy)})
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5">
          <Briefcase className="h-3 w-3 text-slate-500" aria-hidden="true" />
          {translateContract(locale, job.contractType)}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-primary">
          <Users className="h-3 w-3" aria-hidden="true" />
          {job.applicationsCount} {t(locale, 'activeCandidates')}
        </span>
      </div>

      <p className="mt-2.5 text-[11px] text-slate-400">
        {t(locale, 'closingOn')} {formatDateInTimezone(job.closesAt, locale, timezone)}
      </p>
    </button>
  );
}
