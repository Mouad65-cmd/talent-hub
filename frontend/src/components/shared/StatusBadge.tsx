'use client';

import { Badge } from '@/components/ui/badge';
import type { JobStatus } from '@/data/mockJobs';
import { t } from '@/lib/i18n';
import type { Locale } from '@/store/useAppStore';

export function StatusBadge({ status, locale }: { status: JobStatus; locale: Locale }) {
  switch (status) {
    case 'PUBLISHED':
      return <Badge variant="success">{t(locale, 'published')}</Badge>;
    case 'PENDING_APPROVAL':
      return <Badge variant="warning">{t(locale, 'pendingApproval')}</Badge>;
    case 'CLOSED':
      return <Badge variant="danger">{t(locale, 'closed')}</Badge>;
    case 'ARCHIVED':
      return <Badge variant="default">{t(locale, 'archived')}</Badge>;
    case 'DRAFT':
    default:
      return <Badge variant="default">{t(locale, 'draft')}</Badge>;
  }
}
