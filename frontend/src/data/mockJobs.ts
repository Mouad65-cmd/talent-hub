export type JobStatus = 'PUBLISHED' | 'PENDING_APPROVAL' | 'DRAFT' | 'CLOSED' | 'ARCHIVED';

export interface MockJobOffer {
  id: string;
  tenantId: string;
  tenantName: string;
  title: string;
  department: string;
  location: string;
  remotePolicy: 'Hybride' | 'Télétravail complet' | 'Sur site';
  contractType: 'CDI' | 'CDD' | 'Alternance' | 'Freelance';
  salaryRange: string;
  status: JobStatus;
  applicationsCount: number;
  closesAt: string;
  publishedAt?: string;
  description: string;
  requiredSkills: string[];
  eliminatoryCriteria: Array<{ label: string; rule: string }>;
  weightedCriteria: Array<{ label: string; weight: number }>;
  approvalSteps: Array<{ step: string; owner: string; state: 'DONE' | 'PENDING' | 'WAITING' }>;
  channels: string[];
  pipelineStages: string[];
}

export const CLIENT_TENANTS = [
  { id: 'acme-tech', name: 'Acme Tech', quotaUsed: 4, quotaMax: 50 },
  { id: 'atlas-fintech', name: 'Atlas FinTech', quotaUsed: 2, quotaMax: 25 },
];

export const MOCK_JOBS: MockJobOffer[] = [
  {
    id: 'job-1',
    tenantId: 'acme-tech',
    tenantName: 'Acme Tech',
    title: 'Développeur Fullstack TypeScript / React',
    department: 'Ingénierie Produit',
    location: 'Paris',
    remotePolicy: 'Hybride',
    contractType: 'CDI',
    salaryRange: '52 000 – 65 000 €',
    status: 'PUBLISHED',
    applicationsCount: 38,
    closesAt: '2027-01-30T17:00:00Z',
    publishedAt: '2026-12-10T09:00:00Z',
    description:
      "Concevoir et industrialiser les interfaces React/TypeScript et les API de la plateforme SaaS d'Acme Tech, en lien direct avec l'équipe produit.",
    requiredSkills: ['TypeScript', 'React 18', 'Node.js', 'PostgreSQL', 'Docker'],
    eliminatoryCriteria: [
      { label: 'Expérience minimale', rule: '>= 2 ans en développement web' },
      { label: 'Langue de travail', rule: 'Français courant exigé' },
    ],
    weightedCriteria: [
      { label: 'Maîtrise TypeScript & React', weight: 35 },
      { label: 'Expérience API REST & PostgreSQL', weight: 30 },
      { label: 'Localisation / Hybride Paris', weight: 20 },
      { label: 'Fourchette salariale alignée', weight: 15 },
    ],
    approvalSteps: [
      { step: 'Demande manager', owner: 'Karim Benali', state: 'DONE' },
      { step: 'Validation budgétaire', owner: 'Direction Finance', state: 'DONE' },
      { step: 'Publication multi-canaux', owner: 'Camille Laurent', state: 'DONE' },
    ],
    channels: ['Site Carrière', 'Flux XML/JSON', 'LinkedIn Jobs', 'Welcome to the Jungle'],
    pipelineStages: ['Tri initial', 'Entretien RH', 'Test technique', 'Entretien manager', 'Offre', 'Embauche'],
  },
  {
    id: 'job-2',
    tenantId: 'acme-tech',
    tenantName: 'Acme Tech',
    title: 'Product Manager — Expérience Candidat',
    department: 'Produit',
    location: 'Lyon',
    remotePolicy: 'Hybride',
    contractType: 'CDI',
    salaryRange: '55 000 – 68 000 €',
    status: 'PENDING_APPROVAL',
    applicationsCount: 0,
    closesAt: '2027-02-15T17:00:00Z',
    description:
      'Piloter la feuille de route du portail candidat accessible (WCAG 2.1 AA) et optimiser le taux de complétion des candidatures.',
    requiredSkills: ['Product Discovery', 'Accessibilité WCAG', 'Analytics', 'SQL'],
    eliminatoryCriteria: [{ label: 'Expérience Produit SaaS B2B', rule: '>= 3 ans' }],
    weightedCriteria: [
      { label: 'Expérience SaaS B2B / ATS', weight: 40 },
      { label: 'Accessibilité & UX mobile', weight: 35 },
      { label: 'Culture data & entonnoirs', weight: 25 },
    ],
    approvalSteps: [
      { step: 'Demande manager', owner: 'Karim Benali', state: 'DONE' },
      { step: 'Validation budgétaire', owner: 'Direction Finance', state: 'PENDING' },
      { step: 'Publication multi-canaux', owner: 'Camille Laurent', state: 'WAITING' },
    ],
    channels: ['Site Carrière', 'Flux JSON'],
    pipelineStages: ['Tri initial', 'Entretien RH', 'Étude de cas', 'Entretien direction', 'Offre', 'Embauche'],
  },
  {
    id: 'job-3',
    tenantId: 'acme-tech',
    tenantName: 'Acme Tech',
    title: 'Ingénieur DevSecOps & Cloud',
    department: 'Infrastructure',
    location: 'Casablanca / Remote',
    remotePolicy: 'Télétravail complet',
    contractType: 'CDI',
    salaryRange: '48 000 – 62 000 €',
    status: 'PUBLISHED',
    applicationsCount: 19,
    closesAt: '2027-01-25T17:00:00Z',
    publishedAt: '2026-12-14T10:30:00Z',
    description:
      'Garantir la sécurité, le cloisonnement multi-locataires, les sauvegardes PostgreSQL et les pipelines CI/CD sous Docker/Kubernetes.',
    requiredSkills: ['Docker', 'Kubernetes', 'PostgreSQL', 'Redis', 'CI/CD'],
    eliminatoryCriteria: [{ label: 'Sécurité applicative & réseau', rule: 'Expérience production requise' }],
    weightedCriteria: [
      { label: 'Conteneurisation & Kubernetes', weight: 40 },
      { label: 'Administration PostgreSQL & Redis', weight: 35 },
      { label: 'Automatisation CI/CD', weight: 25 },
    ],
    approvalSteps: [
      { step: 'Demande manager', owner: 'CTO', state: 'DONE' },
      { step: 'Validation budgétaire', owner: 'Finance', state: 'DONE' },
      { step: 'Publication', owner: 'Camille Laurent', state: 'DONE' },
    ],
    channels: ['Site Carrière', 'Flux XML/JSON'],
    pipelineStages: ['Tri initial', 'Entretien technique', 'Test sécurité', 'Offre', 'Embauche'],
  },
  {
    id: 'job-4',
    tenantId: 'acme-tech',
    tenantName: 'Acme Tech',
    title: 'Chargé de Recrutement IT (H/F)',
    department: 'Ressources Humaines',
    location: 'Paris',
    remotePolicy: 'Sur site',
    contractType: 'CDD',
    salaryRange: '38 000 – 44 000 €',
    status: 'DRAFT',
    applicationsCount: 0,
    closesAt: '2027-02-28T17:00:00Z',
    description:
      'Gérer le sourcing, la qualification téléphonique et la coordination des entretiens avec les managers techniques.',
    requiredSkills: ['Recrutement IT', 'Entretiens structurés', 'Conformité RGPD'],
    eliminatoryCriteria: [],
    weightedCriteria: [
      { label: 'Recrutement profils techniques', weight: 50 },
      { label: 'Maîtrise outils ATS & RGPD', weight: 50 },
    ],
    approvalSteps: [
      { step: 'Demande manager', owner: 'DRH', state: 'PENDING' },
    ],
    channels: ['Site Carrière'],
    pipelineStages: ['Tri initial', 'Entretien RH', 'Entretien DRH', 'Offre', 'Embauche'],
  },
  {
    id: 'job-5',
    tenantId: 'atlas-fintech',
    tenantName: 'Atlas FinTech',
    title: 'Analyste Conformité & Risques (Client Cabinet)',
    department: 'Risques & Conformité',
    location: 'Casablanca',
    remotePolicy: 'Hybride',
    contractType: 'CDI',
    salaryRange: '360 000 – 440 000 MAD',
    status: 'PUBLISHED',
    applicationsCount: 14,
    closesAt: '2027-02-10T17:00:00Z',
    publishedAt: '2026-12-18T08:00:00Z',
    description:
      'Superviser la conformité réglementaire, les audits internes et les contrôles LCB-FT pour le compte du client Atlas FinTech.',
    requiredSkills: ['Conformité', 'Audit', 'RGPD', 'Analyse risques'],
    eliminatoryCriteria: [{ label: 'Diplôme Bac+5 Finance/Droit', rule: 'Exigé' }],
    weightedCriteria: [
      { label: 'Audit & Conformité réglementaire', weight: 60 },
      { label: 'Français & Anglais professionnels', weight: 40 },
    ],
    approvalSteps: [
      { step: 'Mandat client validé', owner: 'Atlas FinTech', state: 'DONE' },
    ],
    channels: ['Site Carrière Client', 'Partage Cabinet'],
    pipelineStages: ['Tri cabinet', 'Entretien cabinet', 'Présentation client (consentie)', 'Offre', 'Embauche'],
  },
];
