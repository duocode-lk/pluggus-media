import { expect, test } from '@playwright/test';
import { expectAccessible, samplePhone, signIn } from './helpers';

test('a visitor finds a job and applies', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectAccessible(page, 'the home page');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Jobs' }).click();
  await expect(page).toHaveURL(/\/jobs$/);
  const first = page.locator('article h3 a').first();
  await expect(first).toBeVisible();
  await expectAccessible(page, 'the job board');

  const title = (await first.textContent()) ?? '';
  await first.click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await page.getByLabel(/Full name/).fill('Smoke Test Applicant');
  await page.getByLabel(/WhatsApp number/).fill(samplePhone());
  await expectAccessible(page, 'a job page');
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByText('Please agree to the privacy notice')).toBeVisible();
  await page.getByRole('checkbox', { name: /privacy notice/ }).check();
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByRole('status').getByText('Application sent')).toBeVisible();
});

test('a company asks for staff', async ({ page }) => {
  await page.goto('/companies');
  const form = page.getByRole('form', { name: 'Company request' });
  await form.getByRole('button', { name: 'Promotion' }).click();
  await form.getByLabel(/Company name/).fill('Sample Smoke Foods (Pvt) Ltd');
  await form.getByLabel(/Contact person/).fill('Smoke Tester');
  await form.getByLabel(/^Phone/).fill(samplePhone());
  await form.getByLabel(/^Email/).fill('smoke@example.com');
  await form.getByLabel(/Location/).selectOption('Kandy');
  await form.getByRole('checkbox', { name: /privacy notice/ }).check();
  await expectAccessible(page, 'the companies page');
  await form.getByRole('button', { name: /Send|Submit/ }).click();
  await expect(page.getByText('Request received')).toBeVisible();
});

test('the owner creates and publishes a job, and it goes live', async ({ page }) => {
  await signIn(page, 'owner');
  await expectAccessible(page, 'the overview');
  const title = `Smoke test promoter ${Date.now().toString().slice(-5)}`;

  await page.goto('/admin/jobs/new');
  await page.getByLabel(/Job title/).fill(title);
  await page.getByLabel(/Description/).fill('Hand out samples at a supermarket in Kandy.');
  await page.getByLabel(/District/).selectOption('Kandy');
  await expect(page.getByLabel(/Pay rate/)).not.toHaveValue('');
  await expectAccessible(page, 'the job form');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

  await page.getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Job updated')).toBeVisible();
  await expectAccessible(page, 'a job in the dashboard');

  await page.goto(`/jobs?q=${encodeURIComponent(title)}`);
  await expect(page.getByRole('link', { name: title })).toBeVisible();
});

test('a coordinator marks attendance on a phone and the site supervisor confirms', async ({
  browser,
}) => {
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await phone.newPage();
  await signIn(page, 'coordinator');
  await page
    .getByRole('navigation', { name: 'Dashboard' })
    .last()
    .getByRole('link', { name: 'Today' })
    .click();
  const person = page.getByRole('group', { name: /^Attendance for / }).first();
  await expect(person).toBeVisible();
  await expectAccessible(page, "today's roster");
  const present = person.getByRole('button', { name: 'Present' });
  await present.click();
  await expect(present).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

  // The job of that shift: make a supervisor link and open it as the supervisor would.
  const who = (await person.getAttribute('aria-label')) ?? '';
  const card = page.locator('section', {
    has: page.getByRole('group', { name: who, exact: true }),
  });
  await card.getByRole('heading', { level: 2 }).getByRole('link').click();
  await page.getByRole('button', { name: 'Attendance' }).click();
  await page.getByRole('button', { name: 'Supervisor link' }).click();
  const url = await page.getByLabel('Supervisor link').inputValue();
  expect(url).toMatch(/\/supervisor\/[\w-]{20,}$/);

  const supervisor = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const site = await supervisor.newPage();
  await site.goto(url);
  await expect(site.getByText('Present').first()).toBeVisible();
  expect(await site.content()).not.toMatch(/\+94\d{9}/);
  await expectAccessible(site, 'the supervisor page');
  await site.getByRole('button', { name: 'Confirm this list is right' }).click();
  await expect(site.getByText('You confirmed this list')).toBeVisible();
  await supervisor.close();
  await phone.close();
});
