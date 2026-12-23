import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider } from '../../src/app/context';
import { exercises, REVISED_DAYS } from '../../src/data/program';
import { repository } from '../../src/db/repository';
import { allTasks } from '../../src/domain/training';
import { Plan } from '../../src/features/training-plan/Plan';

const STAMP = '2026-12-14T17:00:00.000Z'; // Monday; the first cycle starts today

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(STAMP));
  await repository.clearAll();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const renderPage = async () => {
  render(
    <DataProvider>
      <Plan />
    </DataProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: '训练计划' });
};
const region = (name: string) => screen.getByRole('region', { name });
const versions = async () => (await repository.database.planVersions.orderBy('version').toArray()).map((v) => v.version);
const names = (days: { missions: { tasks: { exerciseId: string }[] }[] }) => allTasks(days as never).map((t) => exercises[t.exerciseId].name);

describe('计划 page', () => {
  it('shows the current cycle, plan version and today’s plan', async () => {
    await renderPage();
    const cycle = region('第一训练周期');
    expect(within(cycle).getByText('2026-12-14 — 2027-03-07')).toBeInTheDocument();
    expect(within(cycle).getByText('第 1 / 12 周')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '周一' })).toHaveAttribute('aria-selected', 'true');
    expect(within(screen.getByRole('tabpanel', { name: '周一计划' })).getByText('上斜哑铃卧推')).toBeInTheDocument();
  });

  it('saves edits as a new version only after removals are confirmed one by one', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: '编辑计划' }));
    fireEvent.change(screen.getByLabelText('上斜哑铃卧推 组数'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: '从计划中移除 绳索面拉' }));
    expect(screen.queryByText('绳索面拉')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '保存为新版本…' }));

    const dialog = await screen.findByRole('dialog', { name: '保存为新计划版本' });
    expect(within(dialog).getByText('周一 · 上斜哑铃卧推').nextElementSibling).toHaveTextContent('3 × 8–12 · 休息 120 秒 → 4 × 8–12 · 休息 120 秒');
    expect(within(dialog).getByText('周一 · 绳索面拉')).toBeInTheDocument();
    const save = within(dialog).getByRole('button', { name: '保存新版本' });
    expect(save).toBeDisabled();
    fireEvent.click(within(dialog).getByLabelText('我确认从计划中移除以上动作。'));
    fireEvent.click(save);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(await versions()).toEqual([1, 2]);
    const v2 = (await repository.database.planVersions.toArray()).find((v) => v.version === 2)!;
    expect(names(v2.days[0])).not.toContain('绳索面拉');
    expect(await screen.findByText('VERSION 2')).toBeInTheDocument();

    // Restoring v1 is itself a new version and reports what comes back.
    fireEvent.click(screen.getByRole('button', { name: '恢复为 v1' }));
    const restore = await screen.findByRole('dialog', { name: '保存为新计划版本' });
    expect(within(restore).getByText('加入 1 个动作')).toBeInTheDocument();
    fireEvent.click(within(restore).getByRole('button', { name: '保存新版本' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await versions()).toEqual([1, 2, 3]);
  });

  it('requires explicit confirmation to add jump intensity and keeps the protection note', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('tab', { name: '周二' }));
    fireEvent.click(screen.getByRole('button', { name: '编辑计划' }));
    fireEvent.change(screen.getByLabelText('原地纵跳 组数'), { target: { value: '4' } });
    expect(screen.queryByLabelText('短距离加速冲刺 组数')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '保存为新版本…' }));
    const dialog = await screen.findByRole('dialog', { name: '保存为新计划版本' });
    expect(within(dialog).getByText('你还没有确认完整弹跳训练量，开始训练时这些动作仍按最多 2 组执行。')).toBeInTheDocument();
    const save = within(dialog).getByRole('button', { name: '保存新版本' });
    expect(save).toBeDisabled();
    fireEvent.click(within(dialog).getByLabelText('我确认增加跳跃训练强度。'));
    expect(save).toBeEnabled();
  });

  it('moves an unstarted day onto a rest day and shows both ends of the move', async () => {
    await renderPage();
    const week = region('本周安排');
    fireEvent.click(within(week).getByRole('button', { name: '移动 2026-12-15 的训练' }));
    const dialog = await screen.findByRole('dialog', { name: '移动 2026-12-15 的训练' });
    fireEvent.change(within(dialog).getByLabelText('移到'), { target: { value: '2026-12-20' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '移动训练' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await within(week).findByText('移至 2026-12-20')).toBeInTheDocument();
    expect(within(week).getByText('从 2026-12-15 移入')).toBeInTheDocument();
    expect((await repository.planForDate('2026-12-20')).template?.type).toBe('basketball');
  });

  it('adjusts the cycle start from a list of Mondays', async () => {
    await renderPage();
    fireEvent.click(within(region('第一训练周期')).getByRole('button', { name: '调整开始日期' }));
    const dialog = await screen.findByRole('dialog', { name: '调整周期开始日期' });
    fireEvent.change(within(dialog).getByLabelText('开始于（周一）'), { target: { value: '2026-12-07' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));
    expect(await within(region('第一训练周期')).findByText('第 2 / 12 周')).toBeInTheDocument();
  });
});

describe('revised default days', () => {
  it('are offered to a saved older plan and disappear once adopted', async () => {
    const [plan] = await repository.database.planVersions.toArray();
    const markers = REVISED_DAYS.map((r) => r.marker);
    const days = plan.days.map((d, i) =>
      REVISED_DAYS.some((r) => r.day === i) ? { ...d, missions: d.missions.map((m) => ({ ...m, tasks: m.tasks.filter((t) => !markers.includes(t.exerciseId)) })) } : d,
    );
    await repository.database.planVersions.update(plan.id, { days });
    await renderPage();
    expect(screen.getByText(/^周二：加入落地稳定和小弹跳/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '更新计划' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: '更新计划' })).not.toBeInTheDocument());
    expect(await versions()).toEqual([1, 2]);
  });
});

describe('放假在家训练', () => {
  it('saves and clears the home period', async () => {
    await renderPage();
    const card = region('放假在家训练');
    fireEvent.change(within(card).getByLabelText('开始日期'), { target: { value: '2026-12-16' } });
    fireEvent.change(within(card).getByLabelText('结束日期'), { target: { value: '2027-01-10' } });
    fireEvent.click(within(card).getByRole('button', { name: '保存日期' }));
    expect(await screen.findByText(/已设置：2026-12-16 至 2027-01-10/)).toBeInTheDocument();
    expect(screen.getAllByText('家里版')).toHaveLength(2); // Wednesday and Friday this week
    fireEvent.click(within(card).getByRole('button', { name: '清除' }));
    await waitFor(() => expect(screen.queryByText('家里版')).not.toBeInTheDocument());
  });
});
