import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppProviders } from '@/components/providers/AppProviders';
import CandidatePortalPage from '@/app/candidat/page';
import RecruiterPipelinePage from '@/app/recruteur/pipeline/page';
import InterviewsAndEvaluationsPage from '@/app/entretiens/page';
import AdminConsolePage from '@/app/admin/page';
import { useAppStore } from '@/store/useAppStore';

describe('Phases 2-5 — Core Business Rules & UI Flows', () => {
  beforeEach(() => {
    useAppStore.setState({ role: 'RECRUITER', locale: 'fr', timezone: 'Europe/Paris' });
  });

  it('Phase 2: renders Candidate Portal timeline, GDPR controls, and blocks fallback on invalid token', () => {
    render(
      <AppProviders>
        <CandidatePortalPage />
      </AppProviders>,
    );
    expect(screen.getByRole('heading', { name: /Portail Candidat/i })).toBeInTheDocument();
    expect(screen.getByText(/Timeline de la candidature/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Code de suivi candidature/i), {
      target: { value: 'UNKNOWN-TOKEN-999' },
    });
    expect(screen.getByText(/Aucune candidature trouvée/i)).toBeInTheDocument();
  });

  it('Phase 3: renders full-width Kanban & List views with score explanation', () => {
    render(
      <AppProviders>
        <RecruiterPipelinePage />
      </AppProviders>,
    );
    expect(screen.getByRole('heading', { name: /Suivi des candidatures/i })).toBeInTheDocument();
    expect(screen.getByText(/Score expliqué/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Vue Liste/i }));
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('Phase 4: hides other evaluators scorecards from Manager until Manager submits', () => {
    useAppStore.setState({ role: 'MANAGER' });
    render(
      <AppProviders>
        <InterviewsAndEvaluationsPage />
      </AppProviders>,
    );
    fireEvent.click(screen.getAllByText(/Grilles d’évaluation/i)[0]);
    expect(screen.getByText(/1 masqué\(s\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Soumettre mon évaluation/i }));
    expect(screen.getByText(/0 masqué\(s\)/i)).toBeInTheDocument();
  });

  it('Phase 5: executes GDPR retention purge in Admin Console', () => {
    useAppStore.setState({ role: 'TENANT_ADMIN' });
    render(
      <AppProviders>
        <AdminConsolePage />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Exécuter la purge RGPD/i }));
    expect(screen.getByText(/1 profil\(s\) expiré\(s\) anonymisé\(s\)/i)).toBeInTheDocument();
  });

  it('translates tables, drawers, and forms cleanly across EN and AR', () => {
    useAppStore.setState({ role: 'RECRUITER', locale: 'en' });
    const { rerender } = render(
      <AppProviders>
        <RecruiterPipelinePage />
      </AppProviders>,
    );
    expect(screen.getByRole('heading', { name: /Candidate Tracking/i })).toBeInTheDocument();
    expect(screen.getByText(/Human Decision & Validation/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /List View/i }));
    expect(screen.getByRole('columnheader', { name: /Candidate/i })).toBeInTheDocument();

    useAppStore.setState({ locale: 'ar' });
    rerender(
      <AppProviders>
        <RecruiterPipelinePage />
      </AppProviders>,
    );
    expect(screen.getByRole('heading', { name: /متابعة المتقدمين/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /المرشح/i })).toBeInTheDocument();
  });
});
