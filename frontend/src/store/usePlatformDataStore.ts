import { create } from 'zustand';
import { MOCK_JOBS, type JobStatus, type MockJobOffer } from '@/data/mockJobs';
import {
  INITIAL_APPLICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CANDIDATES,
  INITIAL_EVALUATIONS,
  INITIAL_INTERVIEWS,
  INITIAL_MESSAGES,
  INITIAL_OFFER_LETTERS,
  type MockApplication,
  type MockAuditEntry,
  type MockCandidate,
  type MockEvaluation,
  type MockInterview,
  type MockMessage,
  type MockOfferLetter,
} from '@/data/mockPlatformData';

interface PlatformDataState {
  jobs: MockJobOffer[];
  candidates: MockCandidate[];
  applications: MockApplication[];
  messages: MockMessage[];
  interviews: MockInterview[];
  evaluations: MockEvaluation[];
  offerLetters: MockOfferLetter[];
  auditLogs: MockAuditEntry[];
  retentionDays: number;
  subscriptionPlan: 'STARTER' | 'PRO' | 'ENTERPRISE';
  careerDomain: string;
  careerThemeColor: string;
  customPipelineStages: string[];
  testSubmissions: Array<{
    id: string;
    candidateName: string;
    autoScore: number;
    manualScore: number | null;
    finalScore: number;
    openAnswerPreview: string;
  }>;

  // Phase 2 Actions
  submitPublicApplication: (input: {
    tenantId: string;
    jobId: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    location?: string;
    cvText: string;
    skills: string[];
    consentRecruitment: boolean;
    consentTalentPool: boolean;
  }) => { ok: boolean; trackingToken?: string; error?: string };
  updateCandidateProfile: (candidateId: string, patch: Partial<MockCandidate>) => void;
  updateCandidateConsents: (candidateId: string, consents: MockCandidate['consents']) => void;
  anonymizeCandidateData: (candidateId: string, actor: string) => void;

  // Phase 3 Actions
  createJobOffer: (job: Omit<MockJobOffer, 'id' | 'applicationsCount'>) => void;
  updateJobOffer: (jobId: string, patch: Partial<MockJobOffer>) => void;
  updateJobStatus: (jobId: string, status: JobStatus) => void;
  moveApplicationStage: (appId: string, toStage: string, actor: string) => void;
  bulkMoveStage: (appIds: string[], toStage: string, actor: string) => void;
  validateEliminatoryDecision: (appId: string, reject: boolean, reason: string, actor: string) => void;
  overrideMatchScore: (appId: string, score: number, reason: string, actor: string) => void;
  addApplicationNote: (appId: string, author: string, content: string) => void;
  mergeDuplicateCandidate: (primaryId: string, duplicateId: string, actor: string) => void;
  unmergeDuplicateCandidate: (duplicateId: string, actor: string) => void;
  updateTalentPoolTags: (candidateId: string, tags: string[]) => void;
  sendMessage: (msg: Omit<MockMessage, 'id' | 'sentAt'>) => void;

  // Phase 4 Actions
  scheduleInterview3Clicks: (input: {
    tenantId: string;
    applicationId: string;
    title: string;
    slotStartIso: string;
    slotEndIso: string;
  }) => { ok: boolean; error?: string };
  confirmInterviewSlot: (interviewId: string, slotId: string) => { ok: boolean; error?: string };
  simulateExternalCalendarBusy: (interviewId: string, email: string, busyStartIso: string, busyEndIso: string) => void;
  submitEvaluation: (ev: Omit<MockEvaluation, 'id' | 'submittedAt' | 'weightedTotal'>) => void;
  gradeTestManual: (submissionId: string, manualScore: number) => void;
  createOfferLetter: (offer: Omit<MockOfferLetter, 'id' | 'status'>) => void;
  signOfferLetter: (offerId: string) => void;

  // Phase 5 Actions
  runGdprRetentionPurge: (actor: string) => number;
  setRetentionDays: (days: number, actor: string) => void;
  setSubscriptionPlan: (plan: 'STARTER' | 'PRO' | 'ENTERPRISE', actor: string) => void;
  updateCareerSettings: (domain: string, themeColor: string, actor: string) => void;
  updatePipelineTemplate: (stages: string[], actor: string) => void;
}

export const usePlatformDataStore = create<PlatformDataState>((set, get) => ({
  jobs: MOCK_JOBS,
  candidates: INITIAL_CANDIDATES,
  applications: INITIAL_APPLICATIONS,
  messages: INITIAL_MESSAGES,
  interviews: INITIAL_INTERVIEWS,
  evaluations: INITIAL_EVALUATIONS,
  offerLetters: INITIAL_OFFER_LETTERS,
  auditLogs: INITIAL_AUDIT_LOGS,
  retentionDays: 730,
  subscriptionPlan: 'ENTERPRISE',
  careerDomain: 'careers.acmetech.fr',
  careerThemeColor: '#1F4FD8',
  customPipelineStages: ['Tri initial', 'Entretien RH', 'Test technique', 'Entretien manager', 'Offre', 'Embauche'],
  testSubmissions: [
    {
      id: 'sub-1',
      candidateName: 'Nadia Khelifi',
      autoScore: 90,
      manualScore: null,
      finalScore: 90,
      openAnswerPreview:
        'Isolation stricte via tenantId issu du JWT côté serveur + index Meilisearch séparé par locataire.',
    },
  ],

  submitPublicApplication: (input) => {
    const state = get();
    const job = state.jobs.find((j) => j.id === input.jobId && j.tenantId === input.tenantId);
    if (!job) return { ok: false, error: 'Offre introuvable dans cette entreprise.' };
    if (!input.consentRecruitment) {
      return { ok: false, error: 'Le consentement RGPD est obligatoire pour postuler.' };
    }

    const normEmail = input.email.trim().toLowerCase();
    const existingCand = state.candidates.find(
      (c) => c.tenantId === input.tenantId && !c.mergedIntoId && c.email?.toLowerCase() === normEmail,
    );

    if (existingCand) {
      const activeApp = state.applications.find(
        (a) => a.jobId === input.jobId && a.candidateId === existingCand.id && a.status === 'ACTIVE',
      );
      if (activeApp) {
        return {
          ok: false,
          error: `Une candidature active existe déjà pour cette offre (code suivi : ${activeApp.trackingToken}).`,
        };
      }
    }

    const candId = existingCand?.id || `cand-${Date.now()}`;
    const trackingToken = `TH-2026-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const newCand: MockCandidate | null = existingCand
      ? null
      : {
          id: candId,
          tenantId: input.tenantId,
          firstName: input.firstName,
          lastName: input.lastName,
          email: normEmail,
          phone: input.phone || null,
          location: input.location || null,
          availability: '1 mois',
          seniority: 'Confirmé',
          experienceYears: 3,
          normalizedSkills: input.skills.map((s) => s.trim().toLowerCase()).filter(Boolean),
          languages: ['fr'],
          cvText: input.cvText,
          talentPoolTags: input.consentTalentPool ? ['Vivier RGPD'] : [],
          consents: {
            recruitment: input.consentRecruitment,
            talentPool: input.consentTalentPool,
            agencyShare: false,
          },
          retentionExpiresAt: new Date(Date.now() + state.retentionDays * 86400_000).toISOString(),
        };

    // Simple explainable score calculation
    const matchedSkills = job.requiredSkills.filter((req) =>
      input.skills.some((s) => s.toLowerCase().includes(req.toLowerCase())) ||
      input.cvText.toLowerCase().includes(req.toLowerCase()),
    );
    const skillRatio = job.requiredSkills.length ? matchedSkills.length / job.requiredSkills.length : 1;
    const score = Math.round(40 + skillRatio * 60);

    const newApp: MockApplication = {
      id: `app-${Date.now()}`,
      tenantId: input.tenantId,
      jobId: job.id,
      jobTitle: job.title,
      candidateId: candId,
      source: 'Site Carrière',
      trackingToken,
      currentStage: job.pipelineStages[0] || 'Tri initial',
      status: 'ACTIVE',
      eliminatoryFlagged: matchedSkills.length === 0 && job.eliminatoryCriteria.length > 0,
      eliminatoryReason:
        matchedSkills.length === 0 && job.eliminatoryCriteria.length > 0
          ? 'Compétences clés non détectées — validation recruteur requise'
          : undefined,
      eliminatoryValidated: false,
      globalScore: score,
      criteriaBreakdown: [
        {
          criterion: 'Compétences requises',
          weight: 60,
          score: Math.round(skillRatio * 100),
          satisfied: skillRatio >= 0.5,
          reason: `${matchedSkills.length}/${job.requiredSkills.length} compétences détectées (${matchedSkills.join(', ') || 'aucune'}).`,
        },
        {
          criterion: 'Localisation / Disponibilité',
          weight: 40,
          score: input.location ? 85 : 60,
          satisfied: true,
          reason: input.location ? `Localisation : ${input.location}` : 'Localisation non précisée.',
        },
      ],
      transitions: [
        {
          from: 'Nouveau',
          to: job.pipelineStages[0] || 'Tri initial',
          at: new Date().toISOString(),
          note: 'Candidature déposée en moins de 2 minutes',
        },
      ],
      notes: [],
    };

    const ackMsg: MockMessage = {
      id: `msg-${Date.now()}`,
      tenantId: input.tenantId,
      applicationId: newApp.id,
      sender: `${job.tenantName} Recrutement`,
      recipient: normEmail,
      subject: `Candidature enregistrée — ${job.title}`,
      body: `Bonjour ${input.firstName}, votre candidature est bien reçue. Lien de suivi : ${trackingToken}`,
      sentAt: new Date().toISOString(),
      channel: 'EMAIL',
    };

    set((s) => ({
      candidates: newCand ? [newCand, ...s.candidates] : s.candidates,
      applications: [newApp, ...s.applications],
      messages: [ackMsg, ...s.messages],
      jobs: s.jobs.map((j) => (j.id === job.id ? { ...j, applicationsCount: j.applicationsCount + 1 } : j)),
    }));

    return { ok: true, trackingToken };
  },

  updateCandidateProfile: (candidateId, patch) =>
    set((s) => ({
      candidates: s.candidates.map((c) => (c.id === candidateId ? { ...c, ...patch } : c)),
    })),

  updateCandidateConsents: (candidateId, consents) =>
    set((s) => ({
      candidates: s.candidates.map((c) => (c.id === candidateId ? { ...c, consents } : c)),
    })),

  anonymizeCandidateData: (candidateId, actor) =>
    set((s) => ({
      candidates: s.candidates.map((c) =>
        c.id === candidateId
          ? {
              ...c,
              firstName: 'Anonyme',
              lastName: c.id.slice(-6),
              email: null,
              phone: null,
              location: null,
              cvText: '[Données personnelles purgées conformément au RGPD]',
              consents: { recruitment: false, talentPool: false, agencyShare: false },
              anonymizedAt: new Date().toISOString(),
            }
          : c,
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'GDPR_SYSTEM',
          action: 'GDPR_ANONYMIZE_CANDIDATE',
          resource: `Candidate ${candidateId}`,
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),

  createJobOffer: (jobInput) =>
    set((s) => ({
      jobs: [
        {
          ...jobInput,
          id: `job-${Date.now()}`,
          applicationsCount: 0,
        },
        ...s.jobs,
      ],
    })),

  updateJobOffer: (jobId, patch) =>
    set((s) => ({
      jobs: s.jobs.map((j) => (j.id === jobId ? { ...j, ...patch } : j)),
    })),

  updateJobStatus: (jobId, status) =>
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.id === jobId
          ? { ...j, status, publishedAt: status === 'PUBLISHED' ? new Date().toISOString() : j.publishedAt }
          : j,
      ),
    })),

  moveApplicationStage: (appId, toStage, actor) =>
    set((s) => ({
      applications: s.applications.map((a) =>
        a.id === appId
          ? {
              ...a,
              currentStage: toStage,
              transitions: [
                ...a.transitions,
                { from: a.currentStage, to: toStage, at: new Date().toISOString(), note: `Par ${actor}` },
              ],
            }
          : a,
      ),
    })),

  bulkMoveStage: (appIds, toStage, actor) =>
    set((s) => ({
      applications: s.applications.map((a) =>
        appIds.includes(a.id)
          ? {
              ...a,
              currentStage: toStage,
              transitions: [
                ...a.transitions,
                { from: a.currentStage, to: toStage, at: new Date().toISOString(), note: `Action groupée (${actor})` },
              ],
            }
          : a,
      ),
    })),

  validateEliminatoryDecision: (appId, reject, reason, actor) =>
    set((s) => ({
      applications: s.applications.map((a) =>
        a.id === appId
          ? {
              ...a,
              eliminatoryValidated: true,
              status: reject ? 'REJECTED' : 'ACTIVE',
              rejectionReason: reject ? reason : undefined,
              transitions: [
                ...a.transitions,
                {
                  from: a.currentStage,
                  to: reject ? 'Refusé' : a.currentStage,
                  at: new Date().toISOString(),
                  note: reject ? `Refus validé par ${actor} : ${reason}` : `Critère éliminatoire levé par ${actor}`,
                },
              ],
            }
          : a,
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'RECRUITER',
          action: reject ? 'REJECTION_VALIDATED' : 'ELIMINATORY_WAIVED',
          resource: `Application ${appId} (${reason})`,
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),

  overrideMatchScore: (appId, score, reason, actor) =>
    set((s) => ({
      applications: s.applications.map((a) =>
        a.id === appId
          ? {
              ...a,
              recruiterOverrideScore: Math.max(0, Math.min(100, score)),
              recruiterOverrideReason: reason,
            }
          : a,
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'RECRUITER',
          action: `SCORE_OVERRIDDEN (${score}%)`,
          resource: `Application ${appId}`,
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),

  addApplicationNote: (appId, author, content) =>
    set((s) => ({
      applications: s.applications.map((a) =>
        a.id === appId
          ? {
              ...a,
              notes: [
                {
                  id: `n-${Date.now()}`,
                  author,
                  content,
                  mentions: (content.match(/@\w+/g) || []).map((m) => m.slice(1)),
                  at: new Date().toISOString(),
                },
                ...a.notes,
              ],
            }
          : a,
      ),
    })),

  mergeDuplicateCandidate: (primaryId, duplicateId, actor) =>
    set((s) => {
      const dup = s.candidates.find((c) => c.id === duplicateId);
      return {
        candidates: s.candidates.map((c) => {
          if (c.id === primaryId && dup) {
            return {
              ...c,
              normalizedSkills: Array.from(new Set([...c.normalizedSkills, ...dup.normalizedSkills])),
            };
          }
          if (c.id === duplicateId) {
            return { ...c, mergedIntoId: primaryId };
          }
          return c;
        }),
        auditLogs: [
          {
            id: `aud-${Date.now()}`,
            tenantId: 'acme-tech',
            actor,
            role: 'RECRUITER',
            action: 'CANDIDATE_DUPLICATE_MERGED',
            resource: `${duplicateId} -> ${primaryId}`,
            at: new Date().toISOString(),
          },
          ...s.auditLogs,
        ],
      };
    }),

  unmergeDuplicateCandidate: (duplicateId, actor) =>
    set((s) => ({
      candidates: s.candidates.map((c) =>
        c.id === duplicateId ? { ...c, mergedIntoId: undefined } : c,
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'RECRUITER',
          action: 'CANDIDATE_UNMERGED',
          resource: `Restauration doublon ${duplicateId}`,
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),

  updateTalentPoolTags: (candidateId, tags) =>
    set((s) => ({
      candidates: s.candidates.map((c) => (c.id === candidateId ? { ...c, talentPoolTags: tags } : c)),
    })),

  sendMessage: (msg) =>
    set((s) => ({
      messages: [
        { ...msg, id: `msg-${Date.now()}`, sentAt: new Date().toISOString() },
        ...s.messages,
      ],
    })),

  scheduleInterview3Clicks: ({ tenantId, applicationId, title, slotStartIso, slotEndIso }) => {
    const state = get();
    const app = state.applications.find((a) => a.id === applicationId);
    const cand = state.candidates.find((c) => c.id === app?.candidateId);
    if (!app || !cand) return { ok: false, error: 'Candidature introuvable.' };

    const newIv: MockInterview = {
      id: `iv-${Date.now()}`,
      tenantId,
      applicationId,
      candidateName: `${cand.firstName} ${cand.lastName}`,
      jobTitle: app.jobTitle,
      stage: app.currentStage,
      title,
      timezone: 'Europe/Paris',
      status: 'PROPOSED',
      videoLink: `https://meet.jit.si/talenthub-${Date.now().toString(36)}`,
      participants: [
        { name: 'Camille Laurent', email: 'recruiter@acmetech.fr', isMandatory: true, calendarType: 'CalDAV', busyRanges: [] },
        { name: 'Karim Benali', email: 'manager@acmetech.fr', isMandatory: true, calendarType: 'Google', busyRanges: [] },
      ],
      slots: [
        { id: `slot-${Date.now()}`, startAt: slotStartIso, endAt: slotEndIso, selected: false, conflict: false },
      ],
    };

    set((s) => ({ interviews: [newIv, ...s.interviews] }));
    return { ok: true };
  },

  confirmInterviewSlot: (interviewId, slotId) => {
    const state = get();
    const iv = state.interviews.find((i) => i.id === interviewId);
    const slot = iv?.slots.find((sl) => sl.id === slotId);
    if (!iv || !slot) return { ok: false, error: 'Créneau introuvable.' };

    // Critical Rule 5: Check mandatory participants are free
    const sStart = new Date(slot.startAt).getTime();
    const sEnd = new Date(slot.endAt).getTime();
    for (const p of iv.participants) {
      if (!p.isMandatory) continue;
      const busy = p.busyRanges.some((b) => new Date(b.start).getTime() < sEnd && sStart < new Date(b.end).getTime());
      if (busy || slot.conflict) {
        return {
          ok: false,
          error: `Conflit détecté : l'intervenant obligatoire ${p.name} n'est plus libre sur ce créneau.`,
        };
      }
    }

    set((s) => ({
      interviews: s.interviews.map((i) =>
        i.id === interviewId
          ? {
              ...i,
              status: 'CONFIRMED',
              slots: i.slots.map((sl) => ({ ...sl, selected: sl.id === slotId })),
            }
          : i,
      ),
    }));
    return { ok: true };
  },

  simulateExternalCalendarBusy: (interviewId, email, busyStartIso, busyEndIso) =>
    set((s) => ({
      interviews: s.interviews.map((iv) => {
        if (iv.id !== interviewId) return iv;
        const bStart = new Date(busyStartIso).getTime();
        const bEnd = new Date(busyEndIso).getTime();
        return {
          ...iv,
          participants: iv.participants.map((p) =>
            p.email === email
              ? { ...p, busyRanges: [...p.busyRanges, { start: busyStartIso, end: busyEndIso }] }
              : p,
          ),
          slots: iv.slots.map((sl) => {
            const overlaps = new Date(sl.startAt).getTime() < bEnd && bStart < new Date(sl.endAt).getTime();
            return overlaps ? { ...sl, conflict: true } : sl;
          }),
        };
      }),
    })),

  submitEvaluation: (ev) => {
    const totalW = ev.criteriaScores.reduce((a, c) => a + c.weight, 0) || 1;
    const weightedTotal = Number(
      (ev.criteriaScores.reduce((a, c) => a + c.score * c.weight, 0) / totalW).toFixed(1),
    );
    set((s) => ({
      evaluations: [
        ...s.evaluations.filter(
          (e) => !(e.applicationId === ev.applicationId && e.stage === ev.stage && e.evaluatorId === ev.evaluatorId),
        ),
        { ...ev, id: `eval-${Date.now()}`, weightedTotal, submittedAt: new Date().toISOString() },
      ],
    }));
  },

  gradeTestManual: (submissionId, manualScore) =>
    set((s) => ({
      testSubmissions: s.testSubmissions.map((sub) =>
        sub.id === submissionId
          ? {
              ...sub,
              manualScore,
              finalScore: Number(((sub.autoScore + manualScore) / 2).toFixed(1)),
            }
          : sub,
      ),
    })),

  createOfferLetter: (offer) =>
    set((s) => ({
      offerLetters: [
        { ...offer, id: `offer-${Date.now()}`, status: 'SENT' },
        ...s.offerLetters,
      ],
    })),

  signOfferLetter: (offerId) =>
    set((s) => ({
      offerLetters: s.offerLetters.map((o) =>
        o.id === offerId
          ? {
              ...o,
              status: 'SIGNED',
              signedAt: new Date().toISOString(),
              signatureHash: `SIG-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
            }
          : o,
      ),
    })),

  runGdprRetentionPurge: (actor) => {
    const state = get();
    const now = Date.now();
    const expired = state.candidates.filter(
      (c) => !c.anonymizedAt && new Date(c.retentionExpiresAt).getTime() <= now,
    );
    for (const c of expired) {
      get().anonymizeCandidateData(c.id, actor);
    }
    return expired.length;
  },

  setRetentionDays: (days, actor) =>
    set((s) => ({
      retentionDays: days,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'TENANT_ADMIN',
          action: `RETENTION_POLICY_UPDATED (${days} jours)`,
          resource: 'Tenant acme-tech',
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),

  setSubscriptionPlan: (plan, actor) =>
    set((s) => ({
      subscriptionPlan: plan,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'SERVICE_ADMIN',
          action: `SUBSCRIPTION_PLAN_CHANGED (${plan})`,
          resource: 'Tenant acme-tech',
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),

  updateCareerSettings: (domain, themeColor, actor) =>
    set((s) => ({
      careerDomain: domain,
      careerThemeColor: themeColor,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'TENANT_ADMIN',
          action: `CAREER_SITE_UPDATED (${domain})`,
          resource: 'Site Carrière',
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),

  updatePipelineTemplate: (stages, actor) =>
    set((s) => ({
      customPipelineStages: stages,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          tenantId: 'acme-tech',
          actor,
          role: 'TENANT_ADMIN',
          action: `PIPELINE_TEMPLATE_UPDATED (${stages.length} étapes)`,
          resource: 'Pipeline par défaut',
          at: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    })),
}));
