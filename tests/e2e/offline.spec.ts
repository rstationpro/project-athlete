import { expect, test } from '@playwright/test';
import { goTab, openApp, watchErrors } from './helpers';

test('after the first online load the app reloads and logs data offline', async ({ page, context }) => {
  const errors = watchErrors(page);
  await openApp(page);
  // The app tells the user when it has been cached; that is the cue DEPLOYMENT.md gives before going offline.
  await expect(page.getByText('已可离线使用：应用已保存到本机，断网也能打开和记录训练。')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: '知道了' }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: '今天，向前一步。' })).toBeVisible();
  // The lazily loaded 数据 chunk is precached too.
  await goTab(page, '数据');
  await page.getByRole('button', { name: '记录测量' }).click();
  const dialog = page.getByRole('dialog', { name: '记录测量' });
  await dialog.getByLabel('体重（lb）').fill('159.9');
  await dialog.getByRole('button', { name: '保存测量' }).click();
  await expect(dialog).toBeHidden();
  await goTab(page, '我的');
  await expect(page.getByText('训练 0 · 测量 1 · 照片 0')).toBeVisible();
  await context.setOffline(false);
  // Offline network failures are expected; anything else is not.
  expect(errors.filter((e) => !/net::|Failed to load resource|network/i.test(e))).toEqual([]);
});
