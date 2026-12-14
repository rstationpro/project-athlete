import { expect, type Page } from '@playwright/test';

/** A Monday in the approved schedule (gym day). Synthetic date only. */
export const MONDAY = new Date('2026-12-14T16:00:00Z');

/** Collects uncaught page errors and console errors so each test can assert there were none. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** Opens the app at a fixed (but running) clock and waits for the dashboard. */
export async function openApp(page: Page, time = MONDAY) {
  await page.clock.install({ time });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: '今天，向前一步。' })).toBeVisible();
}

/** Navigates with the visible navigation (bottom bar on phones, sidebar on desktop). */
export async function goTab(page: Page, name: string, heading = name) {
  const width = page.viewportSize()?.width ?? 390;
  const nav = page.getByRole('navigation', { name: width >= 900 ? '侧边导航' : '底部导航' });
  await nav.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
}

export async function noHorizontalOverflow(page: Page) {
  const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(scroll, 'page should not scroll sideways').toBeLessThanOrEqual(client);
}
