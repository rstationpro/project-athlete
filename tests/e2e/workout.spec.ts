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
  await page.getByLabel('跳到动作').selectOption('8');
  await expect(page.getByRole('heading', { level: 1, name: '跑步机慢走' })).toHaveCount(0);
  const exercise = await page.getByRole('heading', { level: 1 }).textContent();
  await page.getByLabel('当前重量', { exact: true }).fill('25');
  await page.getByRole('button', { name: '完成第 1 组' }).click();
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

test("yesterday's workout can be logged today without a timer or readiness check", async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, new Date('2026-12-15T16:00:00Z')); // Tuesday
  await page.getByRole('button', { name: /^2026-12-14/ }).click();
  await page.getByRole('button', { name: '补记训练' }).click();
  await expect(page.getByText('补记 · 12月14日')).toBeVisible();

  // The timed warm-up walk is confirmed with one tap and moves on to the next exercise.
  await expect(page.getByRole('heading', { level: 1, name: '跑步机慢走' })).toBeVisible();
  await expect(page.getByRole('button', { name: /计时|暂停/ })).toHaveCount(0);
  await page.getByRole('button', { name: '完成', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: '跑步机慢走' })).toHaveCount(0);

  // A strength exercise is logged in one go.
  await page.getByRole('button', { name: '训练选项' }).click();
  await page.getByLabel('跳到动作').selectOption('8');
  await page.getByLabel('当前重量', { exact: true }).fill('25');
  await page.getByRole('button', { name: /^按计划完成剩余/ }).click();
  await expect(page.getByRole('button', { name: '动作完成 · 下一个' })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: '结束训练' }).click();
  await page.getByRole('button', { name: '保存并结束' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '每一步，都算数。' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: /^2026-12-14/ }).click();
  await expect(page.getByRole('button', { name: '查看训练总结' })).toBeVisible();
  await expect(page.getByText('2 / 17 动作完成')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a forgotten workout is ticked off from the daily list', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await page.getByRole('button', { name: /MISSION 02/ }).click();
  await page.getByRole('button', { name: '勾选完成杠铃深蹲' }).click();
  await page.getByRole('dialog', { name: '已经做完了吗？' }).getByRole('button', { name: '已经做完，直接勾选' }).click();
  await expect(page.getByText('已完成 · 未记录数据')).toBeVisible();
  await expect(page.getByText('1 / 17 动作完成')).toBeVisible();

  // One tap undoes it, the mission button ticks the rest.
  await page.getByRole('button', { name: '撤销杠铃深蹲' }).click();
  await expect(page.getByText('0 / 17 动作完成')).toBeVisible();
  for (const [mission, count] of [[2, 7], [1, 8], [3, 2]]) {
    if (mission !== 2) await page.getByRole('button', { name: new RegExp(`MISSION 0${mission}`) }).click();
    await page.getByRole('button', { name: `都做完了，勾选这 ${count} 个动作` }).click();
  }
  await expect(page.getByText('今日计划已达成')).toBeVisible();
  await noHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test('strength switches to home equipment and a cold basketball day can be skipped', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await page.getByRole('button', { name: /MISSION 02/ }).click();
  await page.getByRole('button', { name: '家里', exact: true }).click();
  await expect(page.getByRole('button', { name: '勾选完成史密斯深蹲' })).toBeVisible();
  await noHorizontalOverflow(page);

  // The date fields stay inside their card on a phone.
  await goTab(page, '计划', '训练计划');
  const card = await page.getByRole('region', { name: '放假在家训练' }).boundingBox();
  const field = await page.getByLabel('结束日期').boundingBox();
  expect(field!.x + field!.width).toBeLessThanOrEqual(card!.x + card!.width);
  await goTab(page, '今日', '今天，向前一步。');

  await page.getByRole('button', { name: /^2026-12-15/ }).click();
  await expect(page.getByRole('group', { name: '训练地点' })).toHaveCount(0);
  const choice = page.getByRole('group', { name: '篮球或弹性' });
  await choice.getByRole('button', { name: '弹性' }).click();
  await expect(page.getByRole('heading', { name: '弹性日：往上跳' }).first()).toBeVisible();
  await expect(page.getByText('第 1 / 3 阶段')).toBeVisible();
  await page.getByRole('button', { name: /MISSION 02/ }).click();
  await expect(page.getByRole('button', { name: '勾选完成悬垂高翻' })).toBeVisible();
  await page.getByRole('group', { name: '训练地点' }).getByRole('button', { name: '家里' }).click();
  await expect(page.getByRole('button', { name: '勾选完成哑铃高翻' })).toBeVisible();
  await noHorizontalOverflow(page);
  await choice.getByRole('button', { name: '篮球' }).click();
  await expect(page.getByRole('heading', { name: '篮球技术与弹跳专项' }).first()).toBeVisible();
  await page.getByRole('button', { name: '太冷或没场地，跳过这天' }).click();
  await expect(page.getByText('这天已跳过。')).toBeVisible();
  await page.getByRole('button', { name: '又能练了，恢复训练' }).click();
  await expect(page.getByRole('button', { name: '太冷或没场地，跳过这天' })).toBeVisible();
  expect(errors).toEqual([]);
});
