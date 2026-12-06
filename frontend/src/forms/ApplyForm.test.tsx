import { fireEvent, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi } from '../test/api';
import { renderWithProviders } from '../test/render';
import { ApplyForm } from './ApplyForm';

afterEach(() => vi.unstubAllGlobals());

describe('ApplyForm', () => {
  it('shows field errors and sends nothing when the form is incomplete', async () => {
    const fetch = mockApi({});
    renderWithProviders(<ApplyForm jobSlug="job-s01" />);
    await userEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute('aria-invalid', 'true');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects a CV that is not a PDF or Word file', async () => {
    mockApi({});
    renderWithProviders(<ApplyForm jobSlug="job-s01" />);
    const file = new File(['x'], 'cv.exe', { type: 'application/octet-stream' });
    fireEvent.change(screen.getByLabelText(/CV/), { target: { files: [file] } });
    expect(await screen.findByText(/Choose a/)).toBeInTheDocument();
  });

  it('sends a valid application and thanks the candidate', async () => {
    const fetch = mockApi({ '/applications': () => new Response('{"ok":true}', { status: 201 }) });
    renderWithProviders(<ApplyForm jobSlug="job-s01" />);
    await userEvent.type(screen.getByLabelText(/Full name/), 'Nimali Perera');
    await userEvent.type(screen.getByLabelText(/WhatsApp number/), '0775550123');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(await screen.findByText('Application sent')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledOnce();
  });
});
