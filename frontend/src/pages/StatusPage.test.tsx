import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../test/render';
import { StatusPage } from './StatusPage';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('StatusPage', () => {
  it('shows ok when the API and database answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ status: 'ok', database: 'ok', latencyMs: 4, time: '' })),
    );
    renderWithProviders(<StatusPage />);
    expect(await screen.findByText('Everything is working')).toBeInTheDocument();
    expect(screen.getByText(/answered in 4 ms/)).toBeInTheDocument();
  });

  it('explains when the database is down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ status: 'error', database: 'unreachable' }, 503)),
    );
    renderWithProviders(<StatusPage />);
    expect(await screen.findByText('The API is up but the database is not')).toBeInTheDocument();
  });

  it('explains when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderWithProviders(<StatusPage />);
    expect(await screen.findByText('The API cannot be reached')).toBeInTheDocument();
  });
});
