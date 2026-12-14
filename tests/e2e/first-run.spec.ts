import { expect, test } from '@playwright/test';
import { goTab, noHorizontalOverflow, openApp, watchErrors } from './helpers';

const TABS: Array<[string, string]> = [
  ['计划', '训练计划'],
  ['数据', '数据'],
  ['成就', '成就'],
  ['我的', '我的'],
  ['今日', '今天，向前一步。'],
];

test('first run starts empty and every tab renders without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  // No fabricated progress on a fresh install.
  await goTab(page, '我的');
  await expect(page.getByText('训练 0 · 测量 0 · 照片 0')).toBeVisible();
  await expect(page.getByText('从未备份')).toBeVisible();
  for (const [name, heading] of TABS) await goTab(page, name, heading);
  expect(errors).toEqual([]);
});

test('no page scrolls sideways at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const errors = watchErrors(page);
  await openApp(page);
  await noHorizontalOverflow(page);
  for (const [name, heading] of TABS) {
    await goTab(page, name, heading);
    await noHorizontalOverflow(page);
  }
  expect(errors).toEqual([]);
});

test('desktop width shows the sidebar instead of the bottom bar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page);
  await expect(page.getByRole('navigation', { name: '侧边导航' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: '底部导航' })).toBeHidden();
  await goTab(page, '数据');
  await noHorizontalOverflow(page);
});

test('dropdowns keep the 44px touch target (WebKit ignores min-height on native selects)', async ({ page }) => {
  await openApp(page);
  const heights = () => page.evaluate(() => [...document.querySelectorAll('select')].filter((s) => s.offsetParent).map((s) => s.getBoundingClientRect().height));
  await page.getByRole('button', { name: /开始训练/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const readiness = await heights();
  expect(readiness.length).toBeGreaterThan(0);
  for (const h of readiness) expect(h).toBeGreaterThanOrEqual(44);
  await page.getByRole('dialog').getByRole('button', { name: '关闭窗口' }).click();
  await goTab(page, '我的');
  const settings = await heights();
  expect(settings.length).toBeGreaterThan(0);
  for (const h of settings) expect(h).toBeGreaterThanOrEqual(44);
});
