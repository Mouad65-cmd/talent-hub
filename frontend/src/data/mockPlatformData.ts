import type { MockJobOffer } from './mockJobs';

export interface MockCandidate {
  id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  availability: 'Immédiate' | '1 mois' | '3 mois';
  seniority: 'Junior' | 'Confirmé' | 'Senior';
  experienceYears: number;
  normalizedSkills: string[];
  languages: string[];
  cvText: string;
  talentPoolTags: string[];
  consents: {
    recruitment: boolean;
    talentPool: boolean;
    agencyShare: boolean;
  };
  retentionExpiresAt: string;
  anonymizedAt?: string;
  mergedIntoId?: string;
}

export interface ScoreCriterionItem {
  criterion: string;
  weight: number;
  score: number;
  satisfied: boolean;
  reason: string;
}

export interface MockApplication {
  id: string;
  tenantId: string;
  jobId: string;
  jobTitle: string;
  candidateId: string;
  source: string;
  trackingToken: string;
  currentStage: string;
  status: 'ACTIVE' | 'REJECTED' | 'HIRED';
  rejectionReason?: string;
  eliminatoryFlagged: boolean;
  eliminatoryReason?: string;
  eliminatoryValidated: boolean;
  globalScore: number;
  recruiterOverrideScore?: number;
  recruiterOverrideReason?: string;
  criteriaBreakdown: ScoreCriterionItem[];
  transitions: Array<{ from: string; to: string; at: string; note?: string }>;
  notes: Array<{ id: string; author: string; content: string; mentions: string[]; at: string }>;
}

export interface MockMessage {
  id: string;
  tenantId: string;
  applicationId: string;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  sentAt: string;
  channel: 'EMAIL' | 'PORTAL';
}

export interface MockInterview {
  id: string;
  tenantId: string;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  stage: string;
  title: string;
  timezone: string;
  status: 'PROPOSED' | 'CONFIRMED';
  videoLink: string;
  participants: Array<{
    name: string;
    email: string;
    isMandatory: boolean;
    calendarType: 'CalDAV' | 'Google' | 'Outlook';
    busyRanges: Array<{ start: string; end: string }>;
  }>;
  slots: Array<{ id: string; startAt: string; endAt: string; selected: boolean; conflict: boolean }>;
}

export interface MockEvaluation {
  id: string;
  tenantId: string;
  applicationId: string;
  stage: string;
  evaluatorId: string;
  evaluatorName: string;
  criteriaScores: Array<{ name: string; weight: number; score: number }>;
  weightedTotal: number;
  comment: string;
  recommendation: 'STRONG_YES' | 'YES' | 'NEUTRAL' | 'NO';
  submittedAt: string;
}

export interface MockOnlineTest {
  id: string;
  title: string;
  durationMinutes: number;
  questions: Array<{
    id: string;
    type: 'MCQ' | 'CODE' | 'OPEN';
    prompt: string;
    options?: string[];
    correctAnswer?: string;
    points: number;
  }>;
}

export interface MockOfferLetter {
  id: string;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  salary: number;
  startDate: string;
  status: 'DRAFT' | 'SENT' | 'SIGNED';
  signedAt?: string;
  signatureHash?: string;
}

export interface MockAuditEntry {
  id: string;
  tenantId: string;
  actor: string;
  role: string;
  action: string;
  resource: string;
  at: string;
}

export const INITIAL_CANDIDATES: MockCandidate[] = [
  {
    id: 'cand-1',
    tenantId: 'acme-tech',
    firstName: 'Nadia',
    lastName: 'Khelifi',
    email: 'nadia.khelifi@example.com',
    phone: '+33 6 12 34 56 78',
    location: 'Paris',
    availability: 'Immédiate',
    seniority: 'Senior',
    experienceYears: 5,
    normalizedSkills: ['typescript', 'react', 'node.js', 'postgresql', 'docker'],
    languages: ['fr', 'en', 'ar'],
    cvText:
      'Nadia Khelifi\nDéveloppeur Fullstack Senior — 5 ans d’expérience\nParis\nCompétences : TypeScript, React 18, Node.js, PostgreSQL, Docker\nLangues : Français, Anglais, Arabe',
    talentPoolTags: ['Fullstack Top', 'React 18'],
    consents: { recruitment: true, talentPool: true, agencyShare: false },
    retentionExpiresAt: '2028-12-01T00:00:00Z',
  },
  {
    id: 'cand-2',
    tenantId: 'acme-tech',
    firstName: 'Thomas',
    lastName: 'Dubois',
    email: 'thomas.dubois@example.com',
    phone: '+33 6 45 23 11 90',
    location: 'Lyon',
    availability: '1 mois',
    seniority: 'Junior',
    experienceYears: 1,
    normalizedSkills: ['javascript', 'react', 'figma'],
    languages: ['fr'],
    cvText:
      'Thomas Dubois\nDéveloppeur Frontend — 1 an d’expérience\nLyon\nCompétences : JavaScript, React, Figma',
    talentPoolTags: ['Frontend Junior'],
    consents: { recruitment: true, talentPool: false, agencyShare: false },
    retentionExpiresAt: '2027-06-01T00:00:00Z',
  },
  {
    id: 'cand-3',
    tenantId: 'acme-tech',
    firstName: 'Nadia',
    lastName: 'Khelifi (Doublon LinkedIn)',
    email: 'n.khelifi.pro@example.com',
    phone: '+33612345678',
    location: 'Paris',
    availability: 'Immédiate',
    seniority: 'Senior',
    experienceYears: 5,
    normalizedSkills: ['typescript', 'react', 'kubernetes'],
    languages: ['fr', 'en'],
    cvText: 'Profil importé depuis LinkedIn Jobs — même numéro +33612345678.',
    talentPoolTags: ['À vérifier doublon'],
    consents: { recruitment: true, talentPool: true, agencyShare: false },
    retentionExpiresAt: '2028-12-01T00:00:00Z',
  },
  {
    id: 'cand-4',
    tenantId: 'acme-tech',
    firstName: 'Salma',
    lastName: 'Bennani',
    email: 'salma.bennani@example.com',
    phone: '+212 6 61 00 22 33',
    location: 'Casablanca / Remote',
    availability: '1 mois',
    seniority: 'Confirmé',
    experienceYears: 4,
    normalizedSkills: ['docker', 'kubernetes', 'postgresql', 'redis', 'ci/cd'],
    languages: ['fr', 'en', 'ar'],
    cvText:
      'Salma Bennani\nIngénieure DevSecOps — 4 ans d’expérience\nDocker, Kubernetes, PostgreSQL, Redis, CI/CD',
    talentPoolTags: ['Cloud & DevSecOps'],
    consents: { recruitment: true, talentPool: true, agencyShare: true },
    retentionExpiresAt: '2026-01-01T00:00:00Z', // Expiré pour tester la purge RGPD
  },
];

export const INITIAL_APPLICATIONS: MockApplication[] = [
  {
    id: 'app-1',
    tenantId: 'acme-tech',
    jobId: 'job-1',
    jobTitle: 'Développeur Fullstack TypeScript / React',
    candidateId: 'cand-1',
    source: 'Site Carrière',
    trackingToken: 'TH-2026-NADIA',
    currentStage: 'Entretien manager',
    status: 'ACTIVE',
    eliminatoryFlagged: false,
    eliminatoryValidated: false,
    globalScore: 94,
    criteriaBreakdown: [
      { criterion: 'Maîtrise TypeScript & React', weight: 35, score: 100, satisfied: true, reason: 'TypeScript et React présents dans le CV (5 ans).' },
      { criterion: 'Expérience API REST & PostgreSQL', weight: 30, score: 100, satisfied: true, reason: 'Node.js et PostgreSQL maîtrisés.' },
      { criterion: 'Localisation / Hybride Paris', weight: 20, score: 100, satisfied: true, reason: 'Basée à Paris.' },
      { criterion: 'Fourchette salariale alignée', weight: 15, score: 80, satisfied: true, reason: 'Prétentions compatibles avec le budget.' },
    ],
    transitions: [
      { from: 'Nouveau', to: 'Tri initial', at: '2026-12-15T10:00:00Z', note: 'Candidature soumise via Site Carrière' },
      { from: 'Tri initial', to: 'Entretien RH', at: '2026-12-16T14:30:00Z', note: 'Score 94% — retenue' },
      { from: 'Entretien RH', to: 'Entretien manager', at: '2026-12-19T11:00:00Z', note: 'Entretien RH positif' },
    ],
    notes: [
      { id: 'n-1', author: 'Camille Laurent', content: 'Très solide sur Next.js et PostgreSQL. @Karim à voir en priorité.', mentions: ['Karim'], at: '2026-12-16T15:00:00Z' },
    ],
  },
  {
    id: 'app-2',
    tenantId: 'acme-tech',
    jobId: 'job-1',
    jobTitle: 'Développeur Fullstack TypeScript / React',
    candidateId: 'cand-2',
    source: 'Flux XML/JSON',
    trackingToken: 'TH-2026-THOMAS',
    currentStage: 'Tri initial',
    status: 'ACTIVE',
    eliminatoryFlagged: true,
    eliminatoryReason: 'Expérience minimale : 1 an < 2 ans requis (attente validation recruteur)',
    eliminatoryValidated: false,
    globalScore: 46,
    criteriaBreakdown: [
      { criterion: 'Maîtrise TypeScript & React', weight: 35, score: 50, satisfied: false, reason: 'React présent, TypeScript manquant.' },
      { criterion: 'Expérience API REST & PostgreSQL', weight: 30, score: 0, satisfied: false, reason: 'PostgreSQL et Node.js absents du CV.' },
      { criterion: 'Localisation / Hybride Paris', weight: 20, score: 40, satisfied: false, reason: 'Basé à Lyon (hybride Paris).' },
      { criterion: 'Fourchette salariale alignée', weight: 15, score: 100, satisfied: true, reason: 'Compatible.' },
    ],
    transitions: [
      { from: 'Nouveau', to: 'Tri initial', at: '2026-12-20T09:15:00Z' },
    ],
    notes: [],
  },
  {
    id: 'app-3',
    tenantId: 'acme-tech',
    jobId: 'job-3',
    jobTitle: 'Ingénieur DevSecOps & Cloud',
    candidateId: 'cand-4',
    source: 'Site Carrière',
    trackingToken: 'TH-2026-SALMA',
    currentStage: 'Test technique',
    status: 'ACTIVE',
    eliminatoryFlagged: false,
    eliminatoryValidated: false,
    globalScore: 91,
    criteriaBreakdown: [
      { criterion: 'Conteneurisation & Kubernetes', weight: 40, score: 100, satisfied: true, reason: 'Docker & Kubernetes validés.' },
      { criterion: 'Administration PostgreSQL & Redis', weight: 35, score: 100, satisfied: true, reason: 'PostgreSQL & Redis présents.' },
      { criterion: 'Automatisation CI/CD', weight: 25, score: 65, satisfied: true, reason: 'CI/CD mentionné.' },
    ],
    transitions: [
      { from: 'Nouveau', to: 'Tri initial', at: '2026-12-18T08:00:00Z' },
      { from: 'Tri initial', to: 'Test technique', at: '2026-12-21T10:00:00Z' },
    ],
    notes: [],
  },
];

export const INITIAL_MESSAGES: MockMessage[] = [
  {
    id: 'msg-1',
    tenantId: 'acme-tech',
    applicationId: 'app-1',
    sender: 'Camille Laurent (Acme Tech)',
    recipient: 'nadia.khelifi@example.com',
    subject: 'Accusé de réception — Développeur Fullstack TypeScript / React',
    body: 'Bonjour Nadia, votre candidature a bien été enregistrée. Suivez son avancement avec le code TH-2026-NADIA.',
    sentAt: '2026-12-15T10:02:00Z',
    channel: 'EMAIL',
  },
];

export const INITIAL_INTERVIEWS: MockInterview[] = [
  {
    id: 'iv-1',
    tenantId: 'acme-tech',
    applicationId: 'app-1',
    candidateName: 'Nadia Khelifi',
    jobTitle: 'Développeur Fullstack TypeScript / React',
    stage: 'Entretien manager',
    title: 'Entretien Technique & Architecture',
    timezone: 'Europe/Paris',
    status: 'PROPOSED',
    videoLink: 'https://meet.jit.si/talenthub-acme-nadia-2026',
    participants: [
      {
        name: 'Camille Laurent',
        email: 'recruiter@acmetech.fr',
        isMandatory: true,
        calendarType: 'CalDAV',
        busyRanges: [{ start: '2026-12-29T09:00:00Z', end: '2026-12-29T10:30:00Z' }],
      },
      {
        name: 'Karim Benali (Manager)',
        email: 'manager@acmetech.fr',
        isMandatory: true,
        calendarType: 'Google',
        busyRanges: [{ start: '2026-12-29T13:00:00Z', end: '2026-12-29T14:00:00Z' }],
      },
      {
        name: 'Alex Moreau (Tech Lead)',
        email: 'techlead@acmetech.fr',
        isMandatory: true,
        calendarType: 'Outlook',
        busyRanges: [],
      },
    ],
    slots: [
      { id: 'slot-1', startAt: '2026-12-29T11:00:00Z', endAt: '2026-12-29T11:45:00Z', selected: false, conflict: false },
      { id: 'slot-2', startAt: '2026-12-29T15:00:00Z', endAt: '2026-12-29T15:45:00Z', selected: false, conflict: false },
    ],
  },
];

export const INITIAL_EVALUATIONS: MockEvaluation[] = [
  {
    id: 'eval-1',
    tenantId: 'acme-tech',
    applicationId: 'app-1',
    stage: 'Entretien manager',
    evaluatorId: 'recruiter-1',
    evaluatorName: 'Camille Laurent (Recruteur)',
    criteriaScores: [
      { name: 'Architecture & TypeScript', weight: 50, score: 90 },
      { name: 'Communication & Esprit équipe', weight: 50, score: 95 },
    ],
    weightedTotal: 92.5,
    comment: 'Excellente maîtrise technique, très claire sur ses choix passés.',
    recommendation: 'STRONG_YES',
    submittedAt: '2026-12-20T16:00:00Z',
  },
];

export const INITIAL_ONLINE_TEST: MockOnlineTest = {
  id: 'test-1',
  title: 'Test Technique — TypeScript, React & SQL',
  durationMinutes: 20,
  questions: [
    {
      id: 'q1',
      type: 'MCQ',
      prompt: 'Quelle méthode PostgreSQL garantit l’atomicité entre la création d’une candidature et son score initial ?',
      options: ['Une transaction SQL (BEGIN / COMMIT)', 'Un index B-Tree', 'Une requête GET asynchrone'],
      correctAnswer: 'Une transaction SQL (BEGIN / COMMIT)',
      points: 40,
    },
    {
      id: 'q2',
      type: 'CODE',
      prompt: 'Écrivez une fonction TypeScript `normalizeSkill(s: string): string` qui nettoie et mappe "TS" vers "typescript".',
      points: 40,
    },
    {
      id: 'q3',
      type: 'OPEN',
      prompt: 'Comment concevez-vous le cloisonnement multi-entreprises sur une API REST ?',
      points: 20,
    },
  ],
};

export const INITIAL_OFFER_LETTERS: MockOfferLetter[] = [
  {
    id: 'offer-1',
    applicationId: 'app-1',
    candidateName: 'Nadia Khelifi',
    jobTitle: 'Développeur Fullstack TypeScript / React',
    salary: 60000,
    startDate: '2027-02-01',
    status: 'DRAFT',
  },
];

export const MESSAGE_TEMPLATES = [
  {
    id: 'tpl-1',
    name: 'Invitation entretien',
    subject: 'Invitation à un entretien — {{jobTitle}}',
    body: 'Bonjour {{firstName}}, nous souhaitons vous rencontrer pour le poste {{jobTitle}}. Choisissez un créneau sur votre portail.',
  },
  {
    id: 'tpl-2',
    name: 'Refus normalisé après étude',
    subject: 'Suite à votre candidature — {{jobTitle}}',
    body: 'Bonjour {{firstName}}, malgré la qualité de votre parcours, nous ne retenons pas votre candidature pour {{jobTitle}}.',
  },
];

export const REJECTION_REASONS = [
  'Compétences techniques insuffisantes',
  'Expérience inférieure au seuil requis',
  'Prétentions salariales hors budget',
  'Poste pourvu',
];

export const INITIAL_AUDIT_LOGS: MockAuditEntry[] = [
  {
    id: 'aud-1',
    tenantId: 'acme-tech',
    actor: 'Camille Laurent',
    role: 'RECRUITER',
    action: 'APPLICATION_PROFILE_VIEWED',
    resource: 'Application app-1 (Nadia Khelifi)',
    at: '2026-12-20T14:12:00Z',
  },
  {
    id: 'aud-2',
    tenantId: 'acme-tech',
    actor: 'Sophie Martin',
    role: 'TENANT_ADMIN',
    action: 'RETENTION_POLICY_UPDATED (730 jours)',
    resource: 'Tenant acme-tech',
    at: '2026-12-18T09:05:00Z',
  },
];

export type { MockJobOffer };
