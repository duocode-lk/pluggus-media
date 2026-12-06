import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RouteError } from './RouteError';

const reload = vi.fn();
const realLocation = window.location;

beforeEach(() => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...realLocation, reload },
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
  sessionStorage.clear();
  reload.mockReset();
  vi.restoreAllMocks();
});

function renderFailing(error: Error) {
  const router = createMemoryRouter([
    {
      path: '/',
      errorElement: <RouteError standalone />,
      loader: () => {
        throw error;
      },
      element: <p>Never shown</p>,
    },
  ]);
  render(<RouterProvider router={router} />);
}

it('offers a reload and a way home when a page crashes', async () => {
  renderFailing(new Error('boom'));
  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  expect(reload).not.toHaveBeenCalled();
});

it('reloads once by itself when a release removed the page file', async () => {
  const stale = new Error('Failed to fetch dynamically imported module: /assets/JobsPage-old.js');
  renderFailing(stale);
  expect(
    await screen.findByRole('heading', { name: 'A newer version is available' }),
  ).toBeInTheDocument();
  expect(reload).toHaveBeenCalledTimes(1);
});

it('does not reload in a loop if the page file is still missing after reloading', async () => {
  sessionStorage.setItem('pluggus:reloaded-for-update', '1');
  renderFailing(new Error('Importing a module script failed.'));
  expect(
    await screen.findByRole('heading', { name: 'A newer version is available' }),
  ).toBeInTheDocument();
  expect(reload).not.toHaveBeenCalled();
});
