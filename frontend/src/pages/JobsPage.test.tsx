import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asListJob, mockApi, sampleJob, sampleSettings } from '../test/api';
import { renderWithProviders } from '../test/render';
import { JobsPage } from './JobsPage';

afterEach(() => vi.unstubAllGlobals());

describe('JobsPage', () => {
  it('sends the filters from the address to the API and lists the results', async () => {
    const fetch = mockApi({
      '/jobs': { data: [asListJob(sampleJob())], page: 1, pageSize: 12, total: 1 },
      '/settings/public': sampleSettings(),
    });
    renderWithProviders(<JobsPage />, { route: '/jobs?type=PROMOTION&district=Colombo' });
    expect(await screen.findByRole('link', { name: 'Sampling Promoter' })).toBeInTheDocument();
    const jobsCall = fetch.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/api/jobs'));
    expect(jobsCall).toContain('type=PROMOTION');
    expect(jobsCall).toContain('district=Colombo');
  });

  it('explains when nothing matches', async () => {
    mockApi({
      '/jobs': { data: [], page: 1, pageSize: 12, total: 0 },
      '/settings/public': sampleSettings(),
    });
    renderWithProviders(<JobsPage />, { route: '/jobs?q=astronaut' });
    expect(await screen.findByText(/No jobs match these filters yet/)).toBeInTheDocument();
  });
});
