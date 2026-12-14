import { expect, test } from '@playwright/test';
import { goTab, noHorizontalOverflow, openApp, watchErrors } from './helpers';

test('a workout is logged, survives a reload mid-session, and is saved', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await page.getByRole('button', { name: /开始训练/ }).first().click();
  await page.getByRole('button', { name: '确认状态，开始训练' }).click();
  await expect(page.getByText('FOCUS MODE')).toBeVisible();
  // Focus mode hides the global navigation.
  await expect(page.getByRole('navigation', { name: '底部导航' })).toHaveCount(0);
  await noHorizontalOverflow(page);

  // The session opens on the warm-up walk; jump to the first strength exercise.
  await page.getByRole('button', { name: '训练选项' }).click();
  await page.getByLabel('跳到动作').selectOption('5');
  await expect(page.getByRole('heading', { level: 1, name: '跑步机慢走' })).toHaveCount(0);
  const exercise = await page.getByRole('heading', { level: 1 }).textContent();
  await page.getByLabel('当前重量', { exact: true }).fill('25');
  await page.clock.fastForward('00:45');
  await page.getByRole('button', { name: '完成第 1 组' }).click();
  await page.clock.fastForward('01:30');
  await expect(page.getByRole('button', { name: '完成第 2 组' })).toBeVisible();

  // Reload in the middle of the session: the logged set comes back from IndexedDB.
  await page.reload();
  await expect(page.getByText('FOCUS MODE')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: exercise ?? '' })).toBeVisible();
  await expect(page.getByRole('button', { name: '完成第 2 组' })).toBeVisible();
  await expect(page.getByLabel('当前重量', { exact: true })).toHaveValue('25');

  await page.getByRole('button', { name: '结束训练' }).click();
  await page.getByRole('button', { name: '保存并结束' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '今天，向前一步。' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: '今天，向前一步。' })).toBeVisible();
  await goTab(page, '我的');
  await expect(page.getByText(/^训练 1 · 测量 0/)).toBeVisible();
  expect(errors).toEqual([]);
});
