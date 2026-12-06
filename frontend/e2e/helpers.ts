import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { E2E_PASSWORD } from '../playwright.config';

/**
 * Fails on WCAG 2.1 A/AA problems axe can find automatically on the page as it is now. Lists
 * each problem with the elements involved so it can be fixed.
 */
export async function expectAccessible(page: Page, what: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const report = violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n${v.nodes
        .slice(0, 5)
        .map((n) => `    ${n.target.join(' ')}: ${n.any[0]?.message ?? ''}`)
        .join('\n')}`,
  );
  expect(report, `Accessibility problems on ${what}`).toEqual([]);
}

export async function signIn(page: Page, role: 'owner' | 'coordinator') {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(`${role}@demo.pluggus.lk`);
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/admin\/login/);
  await expect(page.getByRole('navigation', { name: 'Dashboard' }).first()).toBeVisible();
}

/** A unique mobile number in the sample 555 range: 077 555 NNNN. */
export const samplePhone = () => `077555${String(Date.now()).slice(-4)}`;
