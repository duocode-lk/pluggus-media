import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, sampleSettings } from '../test/api';
import { renderWithProviders } from '../test/render';
import { PrivacyPage } from './PrivacyPage';

afterEach(() => vi.unstubAllGlobals());

describe('PrivacyPage', () => {
  it('renders headings and paragraphs from settings as text, never as HTML', async () => {
    mockApi({
      '/settings/public': sampleSettings({
        privacyNotice: {
          updated: '1 December 2026',
          text: '## Your rights\n\nAsk us to delete your data.\n\n<img src=x onerror="alert(1)">',
        },
      }),
    });
    const { container } = renderWithProviders(<PrivacyPage />);
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Your rights' }),
    ).toBeInTheDocument();
    expect(screen.getByText('<img src=x onerror="alert(1)">')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });
});
