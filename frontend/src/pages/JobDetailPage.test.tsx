import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asListJob, mockApi, sampleJob, sampleSettings } from '../test/api';
import { renderWithProviders } from '../test/render';
import { JobDetailPage } from './JobDetailPage';

const page = (slug: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/jobs/:slug" element={<JobDetailPage />} />
    </Routes>,
    { route: `/jobs/${slug}` },
  );

afterEach(() => vi.unstubAllGlobals());

describe('JobDetailPage', () => {
  it('shows the job, the apply form, share links and similar jobs', async () => {
    const job = sampleJob();
    const other = sampleJob({ slug: 'other-s02', title: 'Event Usher' });
    mockApi({
      [`/jobs/${job.slug}`]: { job, related: [asListJob(other)] },
      '/settings/public': sampleSettings(),
    });
    page(job.slug);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sampling Promoter' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Wear the brand T-shirt.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Submit application' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Share on Facebook/ })).toHaveAttribute(
      'href',
      expect.stringContaining(encodeURIComponent(`/api/share/jobs/${job.slug}`)),
    );
    expect(await screen.findByRole('link', { name: /Ask on WhatsApp/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:\/\/wa\.me\/94775550000\?text=/),
    );
    expect(screen.getByRole('link', { name: 'Event Usher' })).toHaveAttribute(
      'href',
      '/jobs/other-s02',
    );
  });

  it('replaces the form with a notice once applications close', async () => {
    const job = sampleJob({ acceptingApplications: false });
    mockApi({ [`/jobs/${job.slug}`]: { job, related: [] }, '/settings/public': sampleSettings() });
    page(job.slug);
    expect(await screen.findByText(/no longer taking applications/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit application' })).not.toBeInTheDocument();
  });

  it('shows a not-found page for an unknown job', async () => {
    mockApi({ '/settings/public': sampleSettings() });
    page('missing-job');
    expect(
      await screen.findByRole('heading', { name: "We couldn't find that job" }),
    ).toBeInTheDocument();
  });
});
