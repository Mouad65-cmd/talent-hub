'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, CheckCircle2, Plus, ShieldCheck, Sliders, X } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/StateView';
import { ToastBanner } from '@/components/shared/ToastBanner';
import { JobListCard } from './JobListCard';
import { JobDetailPanel } from './JobDetailPanel';
import { CLIENT_TENANTS, type JobStatus, type MockJobOffer } from '@/data/mockJobs';
import { ROLE_LABELS, t, tf, translateContract, translateRemotePolicy } from '@/lib/i18n';
import { apiRequest, getAccessToken, getStoredUser } from '@/lib/apiClient';
import { useAppStore, type ViewStateMode } from '@/store/useAppStore';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';

export function OffersWorkspace() {
  const {
    role,
    locale,
    timezone,
    activeClientId,
    searchQuery,
    selectedJobId,
    viewStateMode,
    setSearchQuery,
    setSelectedJobId,
    setViewStateMode,
  } = useAppStore();

  const {
    jobs: storeJobs,
    customPipelineStages,
    createJobOffer,
    updateJobOffer,
    updateJobStatus,
  } = usePlatformDataStore();

  const [statusFilter, setStatusFilter] = useState<'ALL' | JobStatus>('ALL');
  const [contractFilter, setContractFilter] = useState<string>('ALL');
  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);

  // Create offer form state (A1)
  const [newTitle, setNewTitle] = useState('');
  const [newDept, setNewDept] = useState('Ingénierie');
  const [newLocation, setNewLocation] = useState('Paris');
  const [newRemote, setNewRemote] = useState<'Hybride' | 'Télétravail complet' | 'Sur site'>('Hybride');
  const [newContract, setNewContract] = useState<'CDI' | 'CDD' | 'Alternance' | 'Freelance'>('CDI');
  const [newSalary, setNewSalary] = useState('50 000 – 65 000 €');
  const [newSkills, setNewSkills] = useState('TypeScript, React, PostgreSQL');
  const [newDesc, setNewDesc] = useState('');
  const [newElimRule, setNewElimRule] = useState('>= 2 ans d’expérience');

  const tenantFilterId = role === 'AGENCY' ? activeClientId : 'acme-tech';

  const { data: jobs = [], isLoading, isError, refetch } = useQuery<MockJobOffer[]>({
    queryKey: [
      'offers',
      tenantFilterId,
      role,
      statusFilter,
      contractFilter,
      searchQuery,
      viewStateMode,
      storeJobs,
    ],
    retry: false,
    queryFn: async () => {
      if (viewStateMode === 'error') {
        throw new Error('Simulated network error');
      }
      if (viewStateMode === 'empty') {
        return [];
      }

      let sourceList: MockJobOffer[] = storeJobs;
      let usedRemoteApi = false;

      // Sync with live Laravel API if authenticated via /login
      if (getAccessToken()) {
        try {
          const apiRes = await apiRequest<{
            items: Array<{
              id: string;
              tenantId: string;
              title: string;
              location: string;
              remotePolicy: string;
              contractType: string;
              salaryMin?: number;
              salaryMax?: number;
              currency: string;
              status: JobStatus;
              description: string;
              requiredSkills: string[];
              eliminatoryCriteria?: Array<{ label: string; rule: string }>;
              weightedCriteria?: Array<{ label: string; weight: number }>;
              pipelineStages: string[];
              channels: string[];
              closesAt?: string;
              publishedAt?: string;
              _count?: { applications: number };
            }>;
          }>('/jobs', { clientTenantId: role === 'AGENCY' ? activeClientId : undefined });

          if (apiRes.items.length > 0) {
            usedRemoteApi = true;
            sourceList = apiRes.items.map((j) => ({
              id: j.id,
              tenantId: tenantFilterId,
              tenantName: getStoredUser()?.tenant?.name || 'Entreprise connectée',
              title: j.title,
              department: 'Recrutement',
              location: j.location,
              remotePolicy:
                j.remotePolicy === 'FULL_REMOTE'
                  ? 'Télétravail complet'
                  : j.remotePolicy === 'ONSITE'
                    ? 'Sur site'
                    : 'Hybride',
              contractType: (j.contractType as MockJobOffer['contractType']) || 'CDI',
              salaryRange:
                j.salaryMin && j.salaryMax ? `${j.salaryMin} – ${j.salaryMax} ${j.currency}` : 'Selon profil',
              status: j.status,
              applicationsCount: j._count?.applications ?? 0,
              closesAt: j.closesAt || '2027-02-28T17:00:00Z',
              publishedAt: j.publishedAt,
              description: j.description,
              requiredSkills: Array.isArray(j.requiredSkills) ? j.requiredSkills : [],
              eliminatoryCriteria: Array.isArray(j.eliminatoryCriteria) ? j.eliminatoryCriteria : [],
              weightedCriteria: Array.isArray(j.weightedCriteria) ? j.weightedCriteria : [],
              approvalSteps: [{ step: 'Validation espace entreprise', owner: 'Plateforme', state: 'DONE' }],
              channels: j.channels || ['Site Carrière'],
              pipelineStages: Array.isArray(j.pipelineStages) ? j.pipelineStages : customPipelineStages,
            }));
          }
        } catch {
          // Graceful fallback to local store if backend unavailable in isolated test
        }
      }

      return sourceList.filter((job) => {
        if (!usedRemoteApi && role !== 'SERVICE_ADMIN' && job.tenantId !== tenantFilterId) return false;
        if (role === 'CANDIDATE' && job.status !== 'PUBLISHED') return false;
        if (statusFilter !== 'ALL' && job.status !== statusFilter) return false;
        if (contractFilter !== 'ALL' && job.contractType !== contractFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const match =
            job.title.toLowerCase().includes(q) ||
            job.location.toLowerCase().includes(q) ||
            job.requiredSkills.some((s) => s.toLowerCase().includes(q));
          if (!match) return false;
        }
        return true;
      });
    },
  });

  function startEditOffer(job: MockJobOffer) {
    setEditingJobId(job.id);
    setNewTitle(job.title);
    setNewDept(job.department);
    setNewLocation(job.location);
    setNewRemote(job.remotePolicy);
    setNewContract(job.contractType);
    setNewSalary(job.salaryRange);
    setNewSkills(job.requiredSkills.join(', '));
    setNewDesc(job.description);
    setShowCreateForm(true);
  }

  async function handleCreateOffer(e: React.FormEvent) {
    e.preventDefault();
    const skills = newSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const remoteCode =
      newRemote === 'Télétravail complet'
        ? 'FULL_REMOTE'
        : newRemote === 'Sur site'
          ? 'ONSITE'
          : 'HYBRID';

    const salaryNumbers = (newSalary.replace(/\s+/g, '').match(/\d+/g) || []).map(Number).filter((n) => n > 0);
    const salaryMin = salaryNumbers[0];
    const salaryMax = salaryNumbers[1] ?? salaryNumbers[0];
    const eliminatoryCriteria = newElimRule.trim()
      ? [{ label: t(locale, 'fieldElimRule'), rule: newElimRule.trim() }]
      : [];
    const weightedCriteria = skills.map((sk) => ({
      label: sk,
      weight: Math.round(100 / Math.max(1, skills.length)),
    }));

    if (editingJobId) {
      if (getAccessToken()) {
        try {
          await apiRequest(`/jobs/${editingJobId}`, {
            method: 'PATCH',
            clientTenantId: role === 'AGENCY' ? activeClientId : undefined,
            body: JSON.stringify({
              title: newTitle,
              description: newDesc || `Poste ${newTitle} basé à ${newLocation}.`,
              location: newLocation,
              remotePolicy: remoteCode,
              contractType: newContract,
              salaryMin,
              salaryMax,
              requiredSkills: skills,
              eliminatoryCriteria,
              weightedCriteria,
            }),
          });
          await refetch();
        } catch (err) {
          setFeedbackMessage(err instanceof Error ? err.message : t(locale, 'errorDesc'));
          return;
        }
      }
      updateJobOffer(editingJobId, {
        title: newTitle,
        department: newDept,
        location: newLocation,
        remotePolicy: newRemote,
        contractType: newContract,
        salaryRange: newSalary,
        description: newDesc,
        requiredSkills: skills,
      });
      setShowCreateForm(false);
      setEditingJobId(null);
      setFeedbackMessage(tf(locale, 'fbOfferUpdated', { title: newTitle }));
      return;
    }

    if (getAccessToken()) {
      try {
        await apiRequest('/jobs', {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle,
            description: newDesc || `Poste ${newTitle} basé à ${newLocation}.`,
            location: newLocation,
            remotePolicy: remoteCode,
            contractType: newContract,
            salaryMin,
            salaryMax,
            requiredSkills: skills,
            eliminatoryCriteria,
            weightedCriteria,
            pipelineStages: customPipelineStages,
          }),
        });
        await refetch();
      } catch (err) {
        setFeedbackMessage(err instanceof Error ? err.message : t(locale, 'errorDesc'));
        return;
      }
    }

    createJobOffer({
      tenantId: tenantFilterId,
      tenantName: activeTenant.name,
      title: newTitle,
      department: newDept,
      location: newLocation,
      remotePolicy: newRemote,
      contractType: newContract,
      salaryRange: newSalary,
      status: 'DRAFT',
      closesAt: '2027-03-15T17:00:00Z',
      description: newDesc || `Poste ${newTitle} basé à ${newLocation}.`,
      requiredSkills: skills,
      eliminatoryCriteria: newElimRule ? [{ label: 'Critère éliminatoire', rule: newElimRule }] : [],
      weightedCriteria: skills.map((sk) => ({ label: sk, weight: Math.round(100 / Math.max(1, skills.length)) })),
      approvalSteps: [{ step: 'Demande recruteur', owner: 'Équipe RH', state: 'PENDING' }],
      channels: ['Site Carrière', 'Flux XML/JSON'],
      pipelineStages: customPipelineStages,
    });

    setShowCreateForm(false);
    setNewTitle('');
    setNewDesc('');
    setFeedbackMessage(tf(locale, 'fbOfferDraftCreated', { title: newTitle }));
  }

  async function handleStatusChange(jobId: string, nextStatus: JobStatus) {
    if (getAccessToken()) {
      const actionMap: Partial<Record<JobStatus, string>> = {
        PUBLISHED: 'publish',
        PENDING_APPROVAL: 'submit-approval',
        CLOSED: 'close',
        ARCHIVED: 'archive',
      };
      const endpoint = actionMap[nextStatus];
      if (endpoint) {
        try {
          await apiRequest(`/jobs/${jobId}/${endpoint}`, { method: 'POST', body: JSON.stringify({}) });
          await refetch();
        } catch {
          // fallback to store
        }
      }
    }
    updateJobStatus(jobId, nextStatus);
  }

  async function handleDuplicate(job: MockJobOffer) {
    if (getAccessToken()) {
      try {
        await apiRequest(`/jobs/${job.id}/duplicate`, { method: 'POST', body: JSON.stringify({}) });
        await refetch();
      } catch {
        // fallback to store
      }
    }
    createJobOffer({
      ...job,
      title: `${job.title} (Copie)`,
      status: 'DRAFT',
    });
  }

  const effectiveLoading = viewStateMode === 'loading' || isLoading;
  const effectiveError = viewStateMode === 'error' || isError;
  const activeJob = jobs.find((j) => j.id === selectedJobId) || jobs[0] || null;
  const activeTenant = CLIENT_TENANTS.find((c) => c.id === tenantFilterId) || CLIENT_TENANTS[0];

  const leftSummary = (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle className="text-sm">{activeTenant.name}</CardTitle>
            <p className="text-xs text-muted-foreground">{ROLE_LABELS[locale][role]}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 pt-2 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">{t(locale, 'summaryTitle')}</p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className="flex w-full items-center justify-between rounded px-2 py-1 text-start hover:bg-background"
          >
            <span>{t(locale, 'allStatuses')}</span>
            <Badge>{jobs.length}</Badge>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PUBLISHED')}
            className="flex w-full items-center justify-between rounded px-2 py-1 text-start hover:bg-background"
          >
            <span>{t(locale, 'published')}</span>
            <Badge variant="success">
              {storeJobs.filter((j) => j.tenantId === tenantFilterId && j.status === 'PUBLISHED').length}
            </Badge>
          </button>
          {role !== 'CANDIDATE' && (
            <button
              type="button"
              onClick={() => setStatusFilter('PENDING_APPROVAL')}
              className="flex w-full items-center justify-between rounded px-2 py-1 text-start hover:bg-background"
            >
              <span>{t(locale, 'pendingApproval')}</span>
              <Badge variant="warning">
                {
                  storeJobs.filter(
                    (j) => j.tenantId === tenantFilterId && j.status === 'PENDING_APPROVAL',
                  ).length
                }
              </Badge>
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const rightIndicators = (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t(locale, 'actionsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(role === 'RECRUITER' || role === 'TENANT_ADMIN' || role === 'AGENCY') && (
            <Button
              className="w-full"
              onClick={() => {
                setEditingJobId(null);
                setNewTitle('');
                setNewDesc('');
                setShowCreateForm((v) => !v);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t(locale, 'createOffer')}
            </Button>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-700">{t(locale, 'quotaLabel')}</p>
              <p className="text-sm font-bold text-primary">
                {activeTenant.quotaUsed} / {activeTenant.quotaMax}
              </p>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1F4FD8] to-[#F97316]"
                style={{ width: `${Math.min(100, Math.round((activeTenant.quotaUsed / Math.max(1, activeTenant.quotaMax)) * 100))}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5 text-foreground">
              <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
              {t(locale, 'isolationNotice')}
            </p>
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
              {t(locale, 'noAutoRejectNotice')}
            </p>
          </div>
        </CardContent>
      </Card>

      {process.env.NODE_ENV === 'test' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              {t(locale, 'uiStatesLabel')}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {(['ready', 'loading', 'empty', 'error'] as ViewStateMode[]).map((mode) => (
              <Button
                key={mode}
                size="sm"
                variant={viewStateMode === mode ? 'default' : 'outline'}
                onClick={() => setViewStateMode(mode)}
              >
                {mode}
              </Button>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );

  return (
    <AppShell leftSummary={leftSummary} rightIndicators={rightIndicators}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t(locale, 'offersPageTitle')}</h1>
          <p className="mt-1 text-xs text-slate-500">{t(locale, 'offersSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t(locale, 'filterStatusAria')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | JobStatus)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm focus:border-primary focus:outline-none"
          >
            <option value="ALL">{t(locale, 'allStatuses')}</option>
            <option value="PUBLISHED">{t(locale, 'published')}</option>
            {role !== 'CANDIDATE' && (
              <>
                <option value="PENDING_APPROVAL">{t(locale, 'pendingApproval')}</option>
                <option value="DRAFT">{t(locale, 'draft')}</option>
                <option value="CLOSED">{t(locale, 'closed')}</option>
                <option value="ARCHIVED">{t(locale, 'archived')}</option>
              </>
            )}
          </select>

          <select
            aria-label={t(locale, 'filterContractAria')}
            value={contractFilter}
            onChange={(e) => setContractFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm focus:border-primary focus:outline-none"
          >
            <option value="ALL">{t(locale, 'allContracts')}</option>
            <option value="CDI">{translateContract(locale, 'CDI')}</option>
            <option value="CDD">{translateContract(locale, 'CDD')}</option>
          </select>
        </div>
      </div>

      {showCreateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => {
              setShowCreateForm(false);
              setEditingJobId(null);
            }}
            aria-hidden="true"
          />
          <Card
            role="dialog"
            aria-modal="true"
            aria-label={editingJobId ? t(locale, 'editOfferTitle') : t(locale, 'newOfferTitle')}
            className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto border-slate-200 shadow-2xl"
          >
            <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-3">
              <CardTitle className="text-base">
                {editingJobId ? t(locale, 'editOfferTitle') : t(locale, 'newOfferTitle')}
              </CardTitle>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => {
                  setShowCreateForm(false);
                  setEditingJobId(null);
                }}
                aria-label={t(locale, 'closeBtn')}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleCreateOffer} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldJobTitleReq')}</label>
                  <Input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={t(locale, 'fieldJobTitlePlaceholder')} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldDepartment')}</label>
                  <Input value={newDept} onChange={(e) => setNewDept(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldLocationReq')}</label>
                  <Input required value={newLocation} onChange={(e) => setNewLocation(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldRemotePolicy')}</label>
                  <select
                    value={newRemote}
                    onChange={(e) => setNewRemote(e.target.value as 'Hybride' | 'Télétravail complet' | 'Sur site')}
                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-xs"
                  >
                    <option value="Hybride">{translateRemotePolicy(locale, 'Hybride')}</option>
                    <option value="Télétravail complet">{translateRemotePolicy(locale, 'Télétravail complet')}</option>
                    <option value="Sur site">{translateRemotePolicy(locale, 'Sur site')}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldContract')}</label>
                  <select
                    value={newContract}
                    onChange={(e) => setNewContract(e.target.value as 'CDI' | 'CDD' | 'Alternance' | 'Freelance')}
                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-xs"
                  >
                    <option value="CDI">{translateContract(locale, 'CDI')}</option>
                    <option value="CDD">{translateContract(locale, 'CDD')}</option>
                    <option value="Alternance">{translateContract(locale, 'Alternance')}</option>
                    <option value="Freelance">{translateContract(locale, 'Freelance')}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldSalary')}</label>
                  <Input value={newSalary} onChange={(e) => setNewSalary(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldSkillsComma')}</label>
                  <Input value={newSkills} onChange={(e) => setNewSkills(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldElimRule')}</label>
                  <Input value={newElimRule} onChange={(e) => setNewElimRule(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">{t(locale, 'fieldJobDescReq')}</label>
                  <textarea
                    rows={3}
                    required
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface p-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowCreateForm(false);
                      setEditingJobId(null);
                    }}
                  >
                    {t(locale, 'cancelBtn')}
                  </Button>
                  <Button type="submit">
                    {editingJobId ? t(locale, 'saveChangesBtn') : t(locale, 'saveDraftBtn')}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ToastBanner message={feedbackMessage} onClose={() => setFeedbackMessage('')} />

      {effectiveLoading ? (
        <LoadingState title={t(locale, 'loadingTitle')} />
      ) : effectiveError ? (
        <ErrorState
          title={t(locale, 'errorTitle')}
          description={t(locale, 'errorDesc')}
          retryLabel={t(locale, 'retry')}
          onRetry={() => {
            setViewStateMode('ready');
            refetch();
          }}
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          title={t(locale, 'emptyTitle')}
          description={t(locale, 'emptyDesc')}
          actionLabel={t(locale, 'resetFilters')}
          onAction={() => {
            setViewStateMode('ready');
            setStatusFilter('ALL');
            setContractFilter('ALL');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-start">
          <section aria-label={t(locale, 'offersListAria')} className="space-y-2.5">
            {jobs.map((job) => (
              <JobListCard
                key={job.id}
                job={job}
                selected={activeJob?.id === job.id}
                locale={locale}
                timezone={timezone}
                onSelect={(id) => setSelectedJobId(id)}
              />
            ))}
          </section>

          <section aria-label={t(locale, 'offerDetailAria')}>
            {activeJob ? (
              <JobDetailPanel
                job={activeJob}
                role={role}
                locale={locale}
                timezone={timezone}
                onActionFeedback={(msg) => setFeedbackMessage(msg)}
                onStatusChange={handleStatusChange}
                onDuplicate={handleDuplicate}
                onEdit={startEditOffer}
              />
            ) : (
              <EmptyState
                title={t(locale, 'selectOfferPrompt')}
                description={t(locale, 'offersSubtitle')}
              />
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
