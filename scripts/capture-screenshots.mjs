// Regenerates docs/screenshots from SYNTHETIC data entered through the real UI.
// Never point this at a browser profile with personal records.
//
//   npm run build && npx vite preview --port 4174 --strictPort &
//   PLAYWRIGHT_BROWSERS_PATH=0 node scripts/capture-screenshots.mjs [http://localhost:4174/]
//
// The browser clock is installed (not frozen) so rest periods can be fast-forwarded and session
// time is real elapsed app time. Output: JPEG files in docs/screenshots (no extra dependencies).
/* global window -- page.evaluate callbacks run in the browser */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const BASE = process.argv[2] ?? 'http://localhost:4174/';
const OUT = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const errors = [];
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, locale: 'zh-CN', timezoneId: 'America/New_York' });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.clock.install({ time: new Date('2026-11-30T16:00:00Z') });

const nav = async (name, heading) => {
  await page.getByRole('navigation', { name: '底部导航' }).getByRole('link', { name }).click();
  await page.getByRole('heading', { level: 1, name: heading }).waitFor();
  await page.waitForTimeout(300);
};

const shot = async (name, options = {}) => {
  await page.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 80, ...options });
};

/** Logs the upper-body mission (tasks 6–12) at a synthetic working weight in lb. */
async function mondayWorkout(weight, focusShot) {
  await page.getByRole('button', { name: /开始训练/ }).first().click();
  await page.getByRole('button', { name: '确认状态，开始训练' }).click();
  await page.getByText('FOCUS MODE').waitFor();
  await page.getByRole('button', { name: '训练选项' }).click();
  await page.getByLabel('跳到动作').selectOption('5');
  await page.waitForTimeout(300);
  for (let task = 0; task < 7; task++) {
    const load = page.getByLabel('当前重量', { exact: true });
    if (await load.count()) await load.fill(String(weight));
    if (focusShot && task === 0) await shot('mobile-focus-mode');
    for (;;) {
      const done = page.getByRole('button', { name: /完成第 \d 组/ });
      if (!(await done.count())) break;
      await page.clock.fastForward('00:45'); // working set
      await done.click();
      await page.clock.fastForward('01:30'); // rest
      await page.waitForTimeout(80);
    }
    if (task < 6) {
      await page.getByRole('button', { name: '动作完成 · 下一个' }).click();
      await page.waitForTimeout(150);
    }
  }
}


await page.goto(BASE);
await page.getByRole('heading', { level: 1 }).first().waitFor();
for (const [date, weight] of [['2026-11-30', 25], ['2026-12-07', 27.5], ['2026-12-14', 30]]) {
  await page.clock.setSystemTime(new Date(`${date}T16:00:00Z`));
  await page.reload();
  await page.getByRole('heading', { level: 1 }).first().waitFor();
  const today = date === '2026-12-14';
  await mondayWorkout(weight, today);
  if (today) {
    // Leave today's session open so the dashboard shows a workout in progress.
    await page.getByRole('button', { name: '返回今日' }).click();
  } else {
    await page.getByRole('button', { name: '结束训练' }).click();
    await page.getByRole('button', { name: '保存并结束' }).click();
  }
  await page.getByRole('navigation', { name: '底部导航' }).waitFor();
}

await nav('数据', '数据');
for (const [date, weight] of [['2026-12-01', 161.2], ['2026-12-03', 160.6], ['2026-12-05', 160.9], ['2026-12-08', 160.2], ['2026-12-10', 159.8], ['2026-12-12', 160.0]]) {
  await page.getByRole('button', { name: '记录测量' }).click();
  const dialog = page.getByRole('dialog', { name: '记录测量' });
  await dialog.getByLabel('日期').fill(date);
  await dialog.getByLabel('体重（lb）').fill(String(weight));
  await dialog.getByRole('button', { name: '保存测量' }).click();
  await dialog.waitFor({ state: 'detached' });
}
await page.waitForTimeout(6000); // let the last toast expire
await page.getByRole('region', { name: '力量' }).scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, -120));
await shot('mobile-data');

await nav('今日', '今天，向前一步。');
await shot('mobile-today');
await nav('成就', '成就');
await shot('mobile-achievements');
await nav('计划', '训练计划');
await shot('mobile-plan');

await page.setViewportSize({ width: 1280, height: 800 });
await page.getByRole('navigation', { name: '侧边导航' }).getByRole('link', { name: '今日' }).click();
await page.getByRole('heading', { level: 1 }).first().waitFor();
await page.waitForTimeout(400);
await shot('desktop-today');

await browser.close();
if (errors.length) {
  console.error('Console errors during capture:', errors);
  process.exit(1);
}
console.log('Screenshots written to docs/screenshots');
