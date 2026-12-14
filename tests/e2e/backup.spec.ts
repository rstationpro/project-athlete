import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { goTab, openApp, watchErrors } from './helpers';

test('backup export, clear and restore round-trip keeps the records', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await openApp(page);

  await goTab(page, '数据');
  await page.getByRole('button', { name: '记录测量' }).click();
  const dialog = page.getByRole('dialog', { name: '记录测量' });
  await dialog.getByLabel('日期').fill('2026-12-12');
  await dialog.getByLabel('体重（lb）').fill('160.4');
  await dialog.getByRole('button', { name: '保存测量' }).click();
  await expect(dialog).toBeHidden();

  await goTab(page, '我的');
  await expect(page.getByText('训练 0 · 测量 1 · 照片 0')).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出完整备份' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('project-athlete-backup-2026-12-14.json');
  const file = testInfo.outputPath('synthetic-backup.json');
  await download.saveAs(file);
  const backup = JSON.parse(await readFile(file, 'utf8')) as { measurements: Array<{ date: string }> };
  expect(backup.measurements.map((m) => m.date)).toEqual(['2026-12-12']);
  await expect(page.getByText('从未备份')).toHaveCount(0);

  await page.getByRole('button', { name: '清除所有数据…' }).click();
  await page.getByLabel('输入「清除」以确认').fill('清除');
  await page.getByRole('button', { name: '永久清除' }).click();
  await expect(page.getByText('训练 0 · 测量 0 · 照片 0')).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(file);
  const restore = page.getByRole('dialog', { name: '从备份恢复' });
  await expect(restore.getByText('训练 0 · 测量 1 · 照片 0', { exact: false })).toBeVisible();
  await restore.getByRole('button', { name: '合并备份' }).click();
  await expect(restore).toBeHidden();
  await expect(page.getByText('训练 0 · 测量 1 · 照片 0')).toBeVisible();

  await page.reload();
  await goTab(page, '我的');
  await expect(page.getByText('训练 0 · 测量 1 · 照片 0')).toBeVisible();
  expect(errors).toEqual([]);
});

test('an invalid backup file is rejected without writing anything', async ({ page }, testInfo) => {
  await openApp(page);
  await goTab(page, '我的');
  const file = testInfo.outputPath('not-a-backup.json');
  await import('node:fs/promises').then((fs) => fs.writeFile(file, '{"hello":"world"}'));
  await page.locator('input[type="file"]').setInputFiles(file);
  await expect(page.getByText('备份文件无效或版本不受支持，未写入任何数据。')).toBeVisible();
  await expect(page.getByRole('dialog', { name: '从备份恢复' })).toHaveCount(0);
  await expect(page.getByText('训练 0 · 测量 0 · 照片 0')).toBeVisible();
});
