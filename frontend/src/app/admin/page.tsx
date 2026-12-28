'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, FileSearch, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/shared/StateView';
import { ToastBanner } from '@/components/shared/ToastBanner';
import { apiRequest, getAccessToken, getStoredUser } from '@/lib/apiClient';
import { ROLE_LABELS, t, tf } from '@/lib/i18n';
import { formatDateInTimezone } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';

interface ApiAuditLog {
  id: string;
  action: string;
  resourceType: string;
  actorRole?: string;
  actorId?: string;
  createdAt: string;
}

interface ApiUserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  active: boolean;
}

export default function AdminConsolePage() {
  const { role, locale, timezone } = useAppStore();
  const {
    auditLogs,
    retentionDays,
    subscriptionPlan,
    applications,
    jobs,
    careerDomain,
    careerThemeColor,
    customPipelineStages,
    runGdprRetentionPurge,
    setRetentionDays,
    setSubscriptionPlan,
    updateCareerSettings,
    updatePipelineTemplate,
  } = usePlatformDataStore();

  const isLiveMode = process.env.NODE_ENV !== 'test' && Boolean(getAccessToken());
  const storedUser = getStoredUser();
  const actorName = storedUser ? `${storedUser.firstName} ${storedUser.lastName}` : 'Admin';

  const [daysInput, setDaysInput] = useState(retentionDays);
  const [domainInput, setDomainInput] = useState(careerDomain);
  const [colorInput, setColorInput] = useState(careerThemeColor);
  const [stagesInput, setStagesInput] = useState(customPipelineStages.join(', '));
  const [feedback, setFeedback] = useState('');
  const [activeTab, setActiveTab] = useState<'privacy' | 'team' | 'career' | 'audit'>('privacy');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserFirst, setNewUserFirst] = useState('');
  const [newUserLast, setNewUserLast] = useState('');
  const [newUserPass] = useState('TalentHub2026!');
  const [newUserRole, setNewUserRole] = useState<'RECRUITER' | 'MANAGER' | 'TENANT_ADMIN'>('RECRUITER');

  const {
    data: remoteAdminData,
    isLoading: loadingAdmin,
    isError: loadError,
    refetch: loadRemoteAdmin,
  } = useQuery({
    queryKey: ['admin-console', storedUser?.tenant?.id],
    enabled: isLiveMode,
    queryFn: async () => {
      const [tenantRes, anaRes, logsRes, usersRes] = await Promise.all([
        apiRequest<{
          retentionDays: number;
          careerDomain?: string;
          careerTheme?: { primaryColor?: string; defaultPipelineStages?: string[] };
          plan: 'STARTER' | 'PRO' | 'ENTERPRISE';
        }>('/admin/tenant'),
        apiRequest<{
          totalApplications: number;
          quotas?: {
            offers: { used: number; max: number; alert80: boolean };
            applications: { used: number; max: number };
          };
        }>('/admin/analytics'),
        apiRequest<{ items: ApiAuditLog[] }>('/admin/audit-logs').catch(() => ({ items: [] })),
        apiRequest<{ items: ApiUserRow[] }>('/admin/users').catch(() => ({ items: [] })),
      ]);

      return {
        plan: tenantRes.plan,
        retentionDays: tenantRes.retentionDays,
        careerDomain: tenantRes.careerDomain,
        careerTheme: tenantRes.careerTheme,
        auditLogs: logsRes.items,
        users: usersRes.items,
        quotas: anaRes.quotas
          ? {
              offersUsed: anaRes.quotas.offers.used,
              offersMax: anaRes.quotas.offers.max,
              appsUsed: anaRes.quotas.applications.used,
              appsMax: anaRes.quotas.applications.max,
              alert80: anaRes.quotas.offers.alert80,
            }
          : null,
      };
    },
  });

  useEffect(() => {
    if (!remoteAdminData) return;
    setDaysInput(remoteAdminData.retentionDays);
    if (remoteAdminData.careerDomain) setDomainInput(remoteAdminData.careerDomain);
    if (remoteAdminData.careerTheme?.primaryColor) setColorInput(remoteAdminData.careerTheme.primaryColor);
    if (Array.isArray(remoteAdminData.careerTheme?.defaultPipelineStages) && remoteAdminData.careerTheme.defaultPipelineStages.length > 0) {
      setStagesInput(remoteAdminData.careerTheme.defaultPipelineStages.join(', '));
    }
  }, [remoteAdminData]);

  const remotePlan = remoteAdminData?.plan ?? subscriptionPlan;
  const remoteRetention = remoteAdminData?.retentionDays ?? retentionDays;
  const remoteAuditLogs = remoteAdminData?.auditLogs ?? [];
  const remoteUsers = remoteAdminData?.users ?? [];
  const remoteQuotas = remoteAdminData?.quotas ?? null;

  const activePlan = isLiveMode ? remotePlan : subscriptionPlan;
  const activeRetention = isLiveMode ? remoteRetention : retentionDays;

  const leftSummary = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <ShieldCheck className="h-4 w-4 text-primary" />
          {tf(locale, 'consoleTitle', {
            scope: role === 'SERVICE_ADMIN' ? t(locale, 'consoleScopeSaas') : t(locale, 'consoleScopeCompany'),
          })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-muted-foreground">
        <p>{t(locale, 'activePlanLabel')} <strong className="text-foreground">{activePlan}</strong></p>
        <p>{t(locale, 'gdprRetentionLabel')} <strong className="text-foreground">{tf(locale, 'daysUnit', { days: activeRetention })}</strong></p>
        <p>
          {t(locale, 'preservedStatsLabel')}{' '}
          <strong className="text-success">
            {tf(locale, 'aggregatedAppsCount', {
              count: isLiveMode && remoteQuotas ? remoteQuotas.appsUsed : applications.length,
            })}
          </strong>
        </p>
      </CardContent>
    </Card>
  );

  const rightIndicators = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t(locale, 'autoPurgeTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <p className="text-muted-foreground">
          {t(locale, 'autoPurgeDesc')}
        </p>
        <Button
          variant="danger"
          size="sm"
          className="w-full"
          onClick={async () => {
            if (isLiveMode) {
              const res = await apiRequest<{ purgedCount: number }>('/admin/gdpr/purge', {
                method: 'POST',
                body: JSON.stringify({}),
              });
              await loadRemoteAdmin();
              setFeedback(tf(locale, 'fbGdprPurgeDone', { count: res.purgedCount }));
            } else {
              const count = runGdprRetentionPurge(actorName);
              setFeedback(tf(locale, 'fbGdprPurgeDone', { count }));
            }
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t(locale, 'runGdprPurgeBtn')}
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <AppShell fullWidth>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t(locale, 'adminTitle')}</h1>
            <p className="mt-1 text-xs text-slate-500">{t(locale, 'adminSubtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{activePlan}</Badge>
            <Badge variant="default">{tf(locale, 'daysUnit', { days: activeRetention })}</Badge>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (isLiveMode) {
                  const res = await apiRequest<{ purgedCount: number }>('/admin/gdpr/purge', {
                    method: 'POST',
                    body: JSON.stringify({}),
                  });
                  await loadRemoteAdmin();
                  setFeedback(tf(locale, 'fbGdprPurgeDone', { count: res.purgedCount }));
                } else {
                  const count = runGdprRetentionPurge(actorName);
                  setFeedback(tf(locale, 'fbGdprPurgeDone', { count }));
                }
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t(locale, 'runGdprPurgeBtn')}
            </Button>
          </div>
        </div>

        <ToastBanner message={feedback} onClose={() => setFeedback('')} />

        {isLiveMode && loadingAdmin ? (
          <LoadingState title={t(locale, 'loadingDataTitle')} />
        ) : isLiveMode && loadError ? (
          <ErrorState
            title={t(locale, 'loadErrorTitle')}
            description={t(locale, 'loadErrorDesc')}
            retryLabel={t(locale, 'retry')}
            onRetry={() => void loadRemoteAdmin()}
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm">
              {(['privacy', 'team', 'career', 'audit'] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    activeTab === tabKey
                      ? 'bg-[#0B1120] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tabKey === 'privacy' && t(locale, 'adminTabPrivacy')}
                  {tabKey === 'team' && t(locale, 'adminTabTeam')}
                  {tabKey === 'career' && t(locale, 'adminTabCareer')}
                  {tabKey === 'audit' && t(locale, 'adminTabAudit')}
                </button>
              ))}
            </div>

            {activeTab === 'privacy' && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      {t(locale, 'gdprRetentionCardTitle')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-xs text-slate-500">{t(locale, 'autoPurgeDesc')}</p>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={daysInput}
                        onChange={(e) => setDaysInput(Number(e.target.value))}
                        className="w-32"
                      />
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (isLiveMode) {
                            await apiRequest('/admin/tenant', {
                              method: 'PATCH',
                              body: JSON.stringify({ retentionDays: daysInput }),
                            });
                            await loadRemoteAdmin();
                          } else {
                            setRetentionDays(daysInput, actorName);
                          }
                          setFeedback(tf(locale, 'fbRetentionUpdated', { days: daysInput }));
                        }}
                      >
                        {t(locale, 'saveRetentionBtn')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <CreditCard className="h-4 w-4 text-primary" />
                      {t(locale, 'subscriptionQuotasTitle')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {(['STARTER', 'PRO', 'ENTERPRISE'] as const).map((plan) => (
                        <Button
                          key={plan}
                          size="sm"
                          variant={activePlan === plan ? 'default' : 'outline'}
                          onClick={async () => {
                            if (isLiveMode) {
                              await apiRequest('/admin/tenant', {
                                method: 'PATCH',
                                body: JSON.stringify({ plan }),
                              });
                              await loadRemoteAdmin();
                            } else {
                              setSubscriptionPlan(plan, actorName);
                            }
                            setFeedback(tf(locale, 'fbPlanChanged', { plan }));
                          }}
                        >
                          {plan}
                        </Button>
                      ))}
                    </div>
                    <p className="text-xs text-slate-500">
                      {tf(locale, 'quotasUsedSummary', {
                        offersUsed: isLiveMode && remoteQuotas ? remoteQuotas.offersUsed : jobs.length,
                        offersMax: isLiveMode && remoteQuotas ? remoteQuotas.offersMax : 50,
                        appsUsed: isLiveMode && remoteQuotas ? remoteQuotas.appsUsed : applications.length,
                        appsMax: isLiveMode && remoteQuotas ? remoteQuotas.appsMax : 10000,
                      })}
                    </p>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'team' && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <UserPlus className="h-4 w-4 text-primary" />
                    {tf(locale, 'teamAccessTitle', { count: remoteUsers.length })}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5 text-xs">
                  <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:grid-cols-5">
                    <Input placeholder={t(locale, 'firstNamePlaceholder')} value={newUserFirst} onChange={(e) => setNewUserFirst(e.target.value)} />
                    <Input placeholder={t(locale, 'lastNamePlaceholder')} value={newUserLast} onChange={(e) => setNewUserLast(e.target.value)} />
                    <Input placeholder={t(locale, 'emailPlaceholder')} type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} />
                    <select
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value as 'RECRUITER' | 'MANAGER' | 'TENANT_ADMIN')}
                      className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                    >
                      <option value="RECRUITER">{ROLE_LABELS[locale].RECRUITER}</option>
                      <option value="MANAGER">{ROLE_LABELS[locale].MANAGER}</option>
                      <option value="TENANT_ADMIN">{ROLE_LABELS[locale].TENANT_ADMIN}</option>
                    </select>
                    <Button
                      size="sm"
                      onClick={async () => {
                        if (!newUserEmail || !newUserFirst || !newUserLast) return;
                        try {
                          await apiRequest('/admin/users', {
                            method: 'POST',
                            body: JSON.stringify({
                              email: newUserEmail,
                              firstName: newUserFirst,
                              lastName: newUserLast,
                              password: newUserPass,
                              role: newUserRole,
                            }),
                          });
                          setNewUserEmail('');
                          setNewUserFirst('');
                          setNewUserLast('');
                          await loadRemoteAdmin();
                          setFeedback(t(locale, 'fbUserAdded'));
                        } catch (err) {
                          setFeedback(err instanceof Error ? err.message : t(locale, 'errUserCreate'));
                        }
                      }}
                    >
                      {t(locale, 'addMemberBtn')}
                    </Button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-start text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2.5 text-start font-semibold">{t(locale, 'firstNamePlaceholder')} & {t(locale, 'lastNamePlaceholder')}</th>
                          <th className="py-2.5 text-start font-semibold">{t(locale, 'emailPlaceholder')}</th>
                          <th className="py-2.5 text-start font-semibold">{t(locale, 'activeRoleAria')}</th>
                          <th className="py-2.5 text-end font-semibold">{t(locale, 'tblStatus')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {remoteUsers.map((u) => (
                          <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                            <td className="py-3">
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0B1120] text-[10px] font-bold text-[#FDBA74]">
                                  {`${u.firstName[0] ?? ''}${u.lastName[0] ?? ''}`.toUpperCase()}
                                </span>
                                <span className="font-semibold text-slate-900">{u.firstName} {u.lastName}</span>
                              </div>
                            </td>
                            <td className="py-3 text-slate-500">{u.email}</td>
                            <td className="py-3">
                              <select
                                aria-label={tf(locale, 'userRoleAria', { email: u.email })}
                                value={u.role}
                                disabled={u.id === storedUser?.id}
                                onChange={async (e) => {
                                  const nextRole = e.target.value;
                                  await apiRequest(`/admin/users/${u.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ role: nextRole }),
                                  });
                                  await loadRemoteAdmin();
                                  setFeedback(tf(locale, 'fbUserRoleUpdated', { name: `${u.firstName} ${u.lastName}` }));
                                }}
                                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                              >
                                <option value="RECRUITER">{ROLE_LABELS[locale].RECRUITER}</option>
                                <option value="MANAGER">{ROLE_LABELS[locale].MANAGER}</option>
                                <option value="TENANT_ADMIN">{ROLE_LABELS[locale].TENANT_ADMIN}</option>
                                <option value="AGENCY">{ROLE_LABELS[locale].AGENCY}</option>
                              </select>
                            </td>
                            <td className="py-3 text-end">
                              <Button
                                size="sm"
                                variant={u.active ? 'outline' : 'success'}
                                disabled={u.id === storedUser?.id}
                                onClick={async () => {
                                  await apiRequest(`/admin/users/${u.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ active: !u.active }),
                                  });
                                  await loadRemoteAdmin();
                                  setFeedback(
                                    tf(locale, u.active ? 'fbUserDeactivated' : 'fbUserReactivated', { email: u.email }),
                                  );
                                }}
                              >
                                {u.active ? t(locale, 'deactivateBtn') : t(locale, 'reactivateBtn')}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {activeTab === 'career' && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">{t(locale, 'careerCustomizationTitle')}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <Input value={domainInput} onChange={(e) => setDomainInput(e.target.value)} placeholder={t(locale, 'careerDomainPlaceholder')} />
                    <div className="flex items-center gap-3">
                      <input type="color" value={colorInput} onChange={(e) => setColorInput(e.target.value)} aria-label={t(locale, 'themeColorAria')} className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 p-0.5" />
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (isLiveMode) {
                            await apiRequest('/admin/tenant', {
                              method: 'PATCH',
                              body: JSON.stringify({ careerDomain: domainInput, careerTheme: { primaryColor: colorInput } }),
                            });
                            await loadRemoteAdmin();
                          } else {
                            updateCareerSettings(domainInput, colorInput, actorName);
                          }
                          setFeedback(tf(locale, 'fbCareerUpdated', { domain: domainInput }));
                        }}
                      >
                        {t(locale, 'saveCareerBtn')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">{t(locale, 'defaultStagesTitle')}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <Input value={stagesInput} onChange={(e) => setStagesInput(e.target.value)} />
                    <Button
                      size="sm"
                      onClick={async () => {
                        const list = stagesInput.split(',').map((s) => s.trim()).filter(Boolean);
                        if (list.length < 2) return;
                        if (isLiveMode) {
                          await apiRequest('/admin/tenant', {
                            method: 'PATCH',
                            body: JSON.stringify({ defaultPipelineStages: list }),
                          });
                          await loadRemoteAdmin();
                        }
                        updatePipelineTemplate(list, actorName);
                        setFeedback(tf(locale, 'fbStagesUpdated', { count: list.length }));
                      }}
                    >
                      {t(locale, 'saveStagesBtn')}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'audit' && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <FileSearch className="h-4 w-4 text-primary" />
                    {tf(locale, 'auditLogTitle', { count: isLiveMode ? remoteAuditLogs.length : auditLogs.length })}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {isLiveMode
                    ? remoteAuditLogs.map((log) => (
                        <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                          <div>
                            <Badge variant="primary" className="me-2">{log.action}</Badge>
                            <span className="font-medium text-slate-900">{log.resourceType}</span>
                            {log.actorRole && <span className="text-slate-500"> — ({log.actorRole})</span>}
                          </div>
                          <span className="text-slate-500">
                            {formatDateInTimezone(log.createdAt, locale, timezone)}
                          </span>
                        </div>
                      ))
                    : auditLogs.map((log) => (
                        <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                          <div>
                            <Badge variant="primary" className="me-2">{log.action}</Badge>
                            <span className="font-medium text-slate-900">{log.resource}</span>
                            <span className="text-slate-500"> — {t(locale, 'byActor')} {log.actor} ({log.role})</span>
                          </div>
                          <span className="text-slate-500">
                            {formatDateInTimezone(log.at, locale, timezone)}
                          </span>
                        </div>
                      ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
