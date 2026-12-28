import { CLIENT_TENANTS, MOCK_JOBS, type MockJobOffer } from '@/data/mockJobs';
import { CareerSiteClient } from '@/components/careers/CareerSiteClient';

export const dynamic = 'force-dynamic';

export default async function CareerSiteSSRPage({
  params,
}: {
  params: { tenantSlug: string };
}) {
  const tenantSlug = params.tenantSlug || 'acme-tech';
  let tenantName = CLIENT_TENANTS.find((t) => t.id === tenantSlug)?.name || tenantSlug;
  let brandColor = '#1F4FD8';
  let publishedJobs: MockJobOffer[] = [];

  try {
    const apiBase = process.env.API_INTERNAL_URL || 'http://localhost:3001/api/v1';
    const res = await fetch(`${apiBase}/public/careers/${encodeURIComponent(tenantSlug)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        tenant?: { id: string; name: string; slug: string; careerTheme?: { primaryColor?: string } };
        jobs?: Array<{
          id: string;
          tenantId: string;
          title: string;
          description: string;
          location: string;
          remotePolicy: string;
          contractType: string;
          salaryMin?: number;
          salaryMax?: number;
          currency?: string;
          status: MockJobOffer['status'];
          closesAt?: string;
          publishedAt?: string;
          requiredSkills?: string[];
          pipelineStages?: string[];
          channels?: string[];
        }>;
      };
      if (data.tenant?.name) {
        tenantName = data.tenant.name;
      }
      if (data.tenant?.careerTheme?.primaryColor) {
        brandColor = data.tenant.careerTheme.primaryColor;
      }
      if (Array.isArray(data.jobs)) {
        publishedJobs = data.jobs.map((j) => ({
          id: j.id,
          tenantId: tenantSlug,
          tenantName,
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
            j.salaryMin && j.salaryMax
              ? `${j.salaryMin} – ${j.salaryMax} ${j.currency || 'EUR'}`
              : 'Selon profil',
          status: j.status,
          applicationsCount: 0,
          closesAt: j.closesAt || '2027-02-28T17:00:00Z',
          publishedAt: j.publishedAt,
          description: j.description,
          requiredSkills: Array.isArray(j.requiredSkills) ? j.requiredSkills : [],
          eliminatoryCriteria: [],
          weightedCriteria: [],
          approvalSteps: [],
          channels: j.channels || ['Site Carrière'],
          pipelineStages: Array.isArray(j.pipelineStages) ? j.pipelineStages : [],
        }));
      }
    }
  } catch {
    // Fallback below if backend is unreachable during static build
  }

  if (publishedJobs.length === 0) {
    const fallbackTenant = CLIENT_TENANTS.find((t) => t.id === tenantSlug) || CLIENT_TENANTS[0];
    tenantName = fallbackTenant.name;
    publishedJobs = MOCK_JOBS.filter(
      (j) => j.tenantId === fallbackTenant.id && j.status === 'PUBLISHED',
    );
  }

  const jsonLd = publishedJobs.map((j) => ({
    '@context': 'https://schema.org/',
    '@type': 'JobPosting',
    title: j.title,
    description: j.description,
    employmentType: j.contractType,
    datePosted: j.publishedAt || '2026-12-10T09:00:00Z',
    validThrough: j.closesAt,
    hiringOrganization: {
      '@type': 'Organization',
      name: tenantName,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: j.location,
      },
    },
  }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CareerSiteClient
        tenantSlug={tenantSlug}
        tenantName={tenantName}
        brandColor={brandColor}
        ssrJobs={publishedJobs}
      />
    </>
  );
}
