import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AppProviders } from '@/components/providers/AppProviders';
import { OffersWorkspace } from './OffersWorkspace';
import { useAppStore } from '@/store/useAppStore';

describe('Phase 1 — OffersWorkspace & Design System', () => {
  beforeEach(() => {
    useAppStore.setState({
      role: 'RECRUITER',
      locale: 'fr',
      timezone: 'Europe/Paris',
      activeClientId: 'acme-tech',
      searchQuery: '',
      selectedJobId: 'job-1',
      viewStateMode: 'ready',
    });
  });

  it('renders job list + detail and adapts buttons for Recruiter vs Candidate', async () => {
    render(
      <AppProviders>
        <OffersWorkspace />
      </AppProviders>,
    );

    const matches = await screen.findAllByText(/Développeur Fullstack TypeScript \/ React/i);
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Créer une offre/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Clôturer l'offre/i })).toBeInTheDocument();

    // Switch role to CANDIDATE
    fireEvent.change(screen.getByLabelText('Rôle actif'), { target: { value: 'CANDIDATE' } });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Postuler en moins de 2 min/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Créer une offre/i })).not.toBeInTheDocument();
  });

  it('switches to Arabic RTL and updates document dir', async () => {
    render(
      <AppProviders>
        <OffersWorkspace />
      </AppProviders>,
    );

    fireEvent.change(screen.getByLabelText('Langue'), { target: { value: 'ar' } });
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('rtl');
      expect(screen.getByRole('heading', { name: /عروض العمل/i })).toBeInTheDocument();
    });
  });

  it('renders loading, empty, and error states cleanly', async () => {
    render(
      <AppProviders>
        <OffersWorkspace />
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'loading' }));
    expect(screen.getByText(/Chargement des offres/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'empty' }));
    await waitFor(() => {
      expect(screen.getByText(/Aucune offre ne correspond aux filtres/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'error' }));
    await waitFor(() => {
      expect(screen.getByText(/Impossible de charger les offres/i)).toBeInTheDocument();
    });
  });
});
