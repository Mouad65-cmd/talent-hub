'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitMerge, Mail, Search, Tag, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorState, LoadingState } from '@/components/shared/StateView';
import { ToastBanner } from '@/components/shared/ToastBanner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MESSAGE_TEMPLATES, type MockCandidate } from '@/data/mockPlatformData';
import { apiRequest, getAccessToken, getStoredUser } from '@/lib/apiClient';
import { t, tf, translateSeniority } from '@/lib/i18n';
import { useAppStore } from '@/store/useAppStore';
import { usePlatformDataStore } from '@/store/usePlatformDataStore';

interface ApiCandidateRow {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  experienceYears?: number;
  seniorityLevel?: string | null;
  normalizedSkills?: string[];
  languages?: string[];
  talentPoolTags?: string[];
}

export default function TalentPoolsAndDuplicatesPage() {
  const { locale, role, activeClientId } = useAppStore();
  const {
    candidates,
    mergeDuplicateCandidate,
    unmergeDuplicateCandidate,
    updateTalentPoolTags,
    sendMessage,
  } = usePlatformDataStore();

  const isLiveMode = process.env.NODE_ENV !== 'test' && Boolean(getAccessToken());
  const clientTenantId = role === 'AGENCY' ? activeClientId : undefined;
  const storedUser = getStoredUser();
  const actorName = storedUser ? `${storedUser.firstName} ${storedUser.lastName}` : 'Recruteur';

  const [query, setQuery] = useState('');
  const [skillFacet, setSkillFacet] = useState('');
  const [cityFacet, setCityFacet] = useState('');
  const [seniorityFacet, setSeniorityFacet] = useState('');
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [selectedTplId, setSelectedTplId] = useState(MESSAGE_TEMPLATES[0].id);
  const [feedback, setFeedback] = useState('');

  const {
    data: remotePoolData,
    isLoading: loadingPool,
    isError: loadError,
    refetch: loadRemoteData,
  } = useQuery({
    queryKey: ['talent-pool', clientTenantId, query, skillFacet, cityFacet, seniorityFacet],
    enabled: isLiveMode,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (skillFacet.trim()) params.set('skill', skillFacet.trim());
      if (cityFacet.trim()) params.set('location', cityFacet.trim());
      if (seniorityFacet.trim()) params.set('seniority', seniorityFacet.trim());

      const [searchRes, dupRes, tplRes] = await Promise.all([
        apiRequest<{ items: ApiCandidateRow[] }>(`/candidates/search?${params.toString()}`, { clientTenantId }),
        apiRequest<{ duplicateGroups: Array<Array<{ id: string; firstName: string; lastName: string; email?: string; phone?: string }>> }>('/candidates/duplicates', { clientTenantId }),
        apiRequest<{ items: Array<{ id: string; name: string; subject: string; body: string }> }>('/admin/message-templates', { clientTenantId }).catch(() => ({ items: [] })),
      ]);

      return {
        cands: searchRes.items.map((c) => ({
          id: c.id,
          tenantId: clientTenantId || storedUser?.tenant?.id || 'acme-tech',
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email || '',
          phone: c.phone || '',
          location: c.location || '',
          availability: 'Immédiate' as const,
          experienceYears: c.experienceYears ?? 0,
          seniority: (c.seniorityLevel as MockCandidate['seniority']) || 'Confirmé',
          normalizedSkills: c.normalizedSkills || [],
          languages: c.languages || ['fr'],
          cvText: '',
          talentPoolTags: c.talentPoolTags || [],
          retentionExpiresAt: '',
          consents: { recruitment: true, talentPool: true, agencyShare: false },
        })),
        duplicates: dupRes.duplicateGroups || [],
        templates: tplRes.items || [],
      };
    },
  });

  const remoteCands = remotePoolData?.cands || [];
  const remoteDuplicates = remotePoolData?.duplicates || [];
  const remoteTemplates = remotePoolData?.templates || [];

  const templates = isLiveMode && remoteTemplates.length > 0 ? remoteTemplates : MESSAGE_TEMPLATES;
  const activeCandidates = isLiveMode
    ? remoteCands
    : candidates.filter((c) => !c.mergedIntoId && !c.anonymizedAt);
  const mergedCandidates = isLiveMode ? [] : candidates.filter((c) => Boolean(c.mergedIntoId));

  const filtered = isLiveMode
    ? activeCandidates
    : activeCandidates.filter((c) => {
        if (skillFacet && !c.normalizedSkills.includes(skillFacet.toLowerCase())) return false;
        if (cityFacet && !(c.location || '').toLowerCase().includes(cityFacet.toLowerCase())) return false;
        if (seniorityFacet && c.seniority !== seniorityFacet) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          const hit =
            `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
            c.cvText.toLowerCase().includes(q) ||
            c.normalizedSkills.some((s) => s.includes(q));
          if (!hit) return false;
        }
        return true;
      });

  const mockDupPair = activeCandidates.find((c) => c.id === 'cand-3') && activeCandidates.find((c) => c.id === 'cand-1');
  const firstDupGroup = isLiveMode ? remoteDuplicates[0] : null;

  const leftSummary = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Users className="h-4 w-4 text-primary" />
          {t(locale, 'searchFacetsTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div>
          <label className="mb-1 block font-medium">{t(locale, 'facetSkillLabel')}</label>
          <Input placeholder={t(locale, 'facetSkillPlaceholder')} value={skillFacet} onChange={(e) => setSkillFacet(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block font-medium">{t(locale, 'facetCityLabel')}</label>
          <Input placeholder={t(locale, 'facetCityPlaceholder')} value={cityFacet} onChange={(e) => setCityFacet(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block font-medium">{t(locale, 'facetSeniorityLabel')}</label>
          <select
            value={seniorityFacet}
            onChange={(e) => setSeniorityFacet(e.target.value)}
            className="h-8 w-full rounded-md border border-border bg-surface px-2"
          >
            <option value="">{t(locale, 'facetAllSeniorities')}</option>
            <option value="Junior">{translateSeniority(locale, 'Junior')}</option>
            <option value="Confirmé">{translateSeniority(locale, 'Confirmé')}</option>
            <option value="Senior">{translateSeniority(locale, 'Senior')}</option>
          </select>
        </div>
      </CardContent>
    </Card>
  );

  const rightIndicators = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm">
          <GitMerge className="h-4 w-4 text-warning" />
          {t(locale, 'dedupTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {isLiveMode ? (
          firstDupGroup && firstDupGroup.length > 1 ? (
            <>
              <p className="font-medium text-foreground">
                {tf(locale, 'dupDetectedCount', { count: firstDupGroup.length })}
              </p>
              <p className="text-muted-foreground">
                {firstDupGroup[0].firstName} {firstDupGroup[0].lastName} & {firstDupGroup[1].firstName} {firstDupGroup[1].lastName}
              </p>
              <Button
                size="sm"
                className="w-full"
                onClick={async () => {
                  await apiRequest('/candidates/merge', {
                    method: 'POST',
                    clientTenantId,
                    body: JSON.stringify({ primaryId: firstDupGroup[0].id, duplicateId: firstDupGroup[1].id }),
                  });
                  await loadRemoteData();
                  setFeedback(t(locale, 'fbProfilesMerged'));
                }}
              >
                {t(locale, 'mergeDuplicatesBtn')}
              </Button>
            </>
          ) : (
            <p className="text-success">{t(locale, 'noActiveDuplicates')}</p>
          )
        ) : mockDupPair ? (
          <>
            <p className="font-medium text-foreground">{t(locale, 'dupDetectedPhone')}</p>
            <p className="text-muted-foreground">Nadia Khelifi (Site Carrière) & Doublon LinkedIn</p>
            <Button
              size="sm"
              className="w-full"
              onClick={() => {
                mergeDuplicateCandidate('cand-1', 'cand-3', actorName);
                setFeedback(t(locale, 'fbProfilesMergedReversible'));
              }}
            >
              {t(locale, 'mergeDuplicatesBtn')}
            </Button>
          </>
        ) : (
          <p className="text-success">{t(locale, 'noActiveDuplicates')}</p>
        )}

        {mergedCandidates.length > 0 && (
          <div className="space-y-1.5 border-t border-border pt-2">
            <p className="font-medium text-foreground">{t(locale, 'recentMergesTitle')}</p>
            {mergedCandidates.map((mc) => (
              <div key={mc.id} className="space-y-1">
                <p className="text-muted-foreground">{mc.firstName} {mc.lastName}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    unmergeDuplicateCandidate(mc.id, actorName);
                    setFeedback(tf(locale, 'fbMergeUndone', { name: `${mc.firstName} ${mc.lastName}` }));
                  }}
                >
                  {t(locale, 'undoMergeBtn')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <AppShell leftSummary={leftSummary} rightIndicators={rightIndicators}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t(locale, 'viviersTitle')}</h1>
          <p className="mt-1 text-xs text-slate-500">{t(locale, 'viviersSubtitle')}</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="h-9 bg-white ps-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(locale, 'searchCandidatesPlaceholder')}
          />
        </div>
      </div>

      <ToastBanner message={feedback} onClose={() => setFeedback('')} />

      {isLiveMode && loadingPool ? (
        <LoadingState title={t(locale, 'loadingDataTitle')} />
      ) : isLiveMode && loadError ? (
        <ErrorState
          title={t(locale, 'loadErrorTitle')}
          description={t(locale, 'loadErrorDesc')}
          retryLabel={t(locale, 'retry')}
          onRetry={() => void loadRemoteData()}
        />
      ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((c) => (
          <Card key={c.id} className="transition-all hover:-translate-y-0.5 hover:shadow-elevated">
            <CardContent className="space-y-3 pt-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1120] to-slate-700 text-xs font-bold text-[#FDBA74] ring-2 ring-slate-100">
                    {`${c.firstName[0] ?? ''}${c.lastName[0] ?? ''}`.toUpperCase()}
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">{c.firstName} {c.lastName}</h2>
                    <p className="text-xs text-slate-500">
                      {c.location || 'N/A'} • {translateSeniority(locale, c.seniority)} ({tf(locale, 'yearsExp', { years: c.experienceYears })})
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {c.talentPoolTags.slice(0, 3).map((tg) => (
                    <Badge key={tg} variant="warning">
                      <Tag className="me-1 h-3 w-3" />
                      {tg}
                    </Badge>
                  ))}
                  {c.talentPoolTags.length > 3 && (
                    <Badge variant="default">+{c.talentPoolTags.length - 3}</Badge>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {c.normalizedSkills.map((s) => (
                  <Badge key={s} variant="primary">{s}</Badge>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <Input
                  className="h-8 w-40 text-xs"
                  placeholder={t(locale, 'newTagPlaceholder')}
                  value={tagDrafts[c.id] || ''}
                  onChange={(e) => setTagDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const draft = (tagDrafts[c.id] || '').trim();
                    if (!draft) return;
                    const nextTags = Array.from(new Set([...c.talentPoolTags, draft]));
                    if (isLiveMode) {
                      await apiRequest(`/candidates/${c.id}/talent-pool`, {
                        method: 'PATCH',
                        clientTenantId,
                        body: JSON.stringify({ tags: nextTags }),
                      });
                      await loadRemoteData();
                    } else {
                      updateTalentPoolTags(c.id, nextTags);
                    }
                    setTagDrafts((d) => ({ ...d, [c.id]: '' }));
                  }}
                >
                  {t(locale, 'addTagBtn')}
                </Button>

                <select
                  aria-label={t(locale, 'messageTemplateAria')}
                  value={selectedTplId}
                  onChange={(e) => setSelectedTplId(e.target.value)}
                  className="h-8 rounded-md border border-border bg-surface px-2 text-xs"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>{tpl.name}</option>
                  ))}
                </select>
                <Button
                  size="sm"
                  onClick={async () => {
                    const tpl = templates.find((item) => item.id === selectedTplId) || templates[0];
                    if (isLiveMode) {
                      await apiRequest('/admin/messages/send', {
                        method: 'POST',
                        clientTenantId,
                        body: JSON.stringify({
                          candidateId: c.id,
                          recipient: c.email || 'candidat@example.com',
                          subject: tpl.subject.replace('{{jobTitle}}', 'Opportunité'),
                          body: tpl.body.replace('{{firstName}}', c.firstName).replace('{{jobTitle}}', 'Opportunité'),
                        }),
                      });
                    } else {
                      sendMessage({
                        tenantId: c.tenantId,
                        applicationId: 'app-1',
                        sender: actorName,
                        recipient: c.email || '',
                        subject: tpl.subject.replace('{{jobTitle}}', 'Opportunité Acme Tech'),
                        body: tpl.body.replace('{{firstName}}', c.firstName).replace('{{jobTitle}}', 'Opportunité Acme Tech'),
                        channel: 'EMAIL',
                      });
                    }
                    setFeedback(
                      tf(locale, 'fbReengaged', {
                        name: `${c.firstName} ${c.lastName}`,
                        template: tpl.name,
                      }),
                    );
                  }}
                >
                  <Mail className="h-3.5 w-3.5" />
                  {t(locale, 'reengageBtn')}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      )}
    </AppShell>
  );
}
