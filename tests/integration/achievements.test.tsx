import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider } from '../../src/app/context';
import { repository } from '../../src/db/repository';
import { allTasks } from '../../src/domain/training';
import { Achievements } from '../../src/features/achievements/Achievements';
import type { ReadinessCheck } from '../../src/types/schema';

const READY: ReadinessCheck = { energy: 3, sleep: 3, soreness: 1, fatigue: 1, jointPain: false, ankle: 'good', notes: '' };
const STAMP = '2026-12-14T17:00:00.000Z';

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(STAMP)); // Monday, cycle starts today
  await repository.clearAll();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const renderPage = async () => {
  render(
    <DataProvider>
      <Achievements />
    </DataProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: '成就' });
};

describe('成就 page', () => {
  it('starts empty and honest: level 1, nothing unlocked, no records, no XP', async () => {
    await renderPage();
    expect(screen.getByText('0 / 300 XP')).toBeInTheDocument();
    expect(screen.getByText('已解锁 0 / 10')).toBeInTheDocument();
    expect(screen.getByText('还没有可比较的纪录。')).toBeInTheDocument();
    expect(screen.getByText('还没有经验记录。')).toBeInTheDocument();
    const adherence = screen.getByRole('region', { name: '训练依从' });
    expect(within(adherence).getByText('已到期依从率').previousElementSibling).toHaveTextContent('—');
    expect(screen.getAllByRole('progressbar', { name: /进度$/ })).toHaveLength(10);
  });

  it('reflects a finished day: XP ledger, unlocked achievement, adherence and a measured record', async () => {
    const id = await repository.startSession('2026-12-14', READY);
    await repository.mutate(id, (s) => {
      for (const task of allTasks(s.snapshot)) s.tasks[task.id].status = 'completed';
    });
    await repository.finish(id);
    await repository.saveMeasurement({
      id: 'm1', date: '2026-12-14', weightKg: null, waistCm: null, chestCm: null, armCm: null, shoulderCm: null, thighCm: null,
      bodyFat: null, standingJumpCm: 50, approachJumpCm: null, broadJumpCm: null, sprintSeconds: null,
      protocol: '墙尺 · 双脚原地起跳', notes: '', createdAt: STAMP, updatedAt: STAMP,
    });
    await renderPage();

    expect(screen.getByText('累计经验 220 XP')).toBeInTheDocument();
    expect(screen.getByText('已解锁 1 / 10')).toBeInTheDocument();
    const first = screen.getByText('初出茅庐').closest('li')!;
    expect(first).toHaveClass('unlocked');
    expect(within(first).getByText('2026-12-14 解锁')).toBeInTheDocument();

    const adherence = screen.getByRole('region', { name: '训练依从' });
    expect(within(adherence).getByText('本周训练日').previousElementSibling).toHaveTextContent('1/6');
    expect(within(adherence).getByText('完整完成').nextElementSibling).toHaveTextContent('1');

    const ledger = screen.getAllByRole('list').find((l) => l.classList.contains('ledger-list'))!;
    expect(within(ledger).getAllByRole('listitem')).toHaveLength(4);
    expect(within(ledger).getByText('+100')).toBeInTheDocument();

    const records = screen.getAllByRole('list').find((l) => l.classList.contains('record-list'))!;
    expect(within(records).getByText('原地纵跳')).toBeInTheDocument();
    expect(within(records).getByText('首次基线')).toBeInTheDocument();
    expect(within(records).getByText(/墙尺 · 双脚原地起跳/)).toBeInTheDocument();
  });

  it('shows an undo as an appended reversal naming the reward it corrects', async () => {
    const id = await repository.startSession('2026-12-14', READY);
    const session = (await repository.database.sessions.get(id))!;
    for (const task of session.snapshot.missions[0].tasks) await repository.setTaskStatus(id, task.id, 'completed');
    await repository.setTaskStatus(id, session.snapshot.missions[0].tasks[0].id, 'pending');
    await renderPage();
    expect(screen.getByText('−30')).toBeInTheDocument();
    expect(screen.getByText('+30')).toBeInTheDocument();
    expect(screen.getByText('2026-12-14 · 动态热身 · 撤销校正')).toBeInTheDocument();
    expect(screen.getByText('累计经验 0 XP')).toBeInTheDocument();
  });

  it('labels lower-is-better sprint records and keeps the best value', async () => {
    const base = { weightKg: null, waistCm: null, chestCm: null, armCm: null, shoulderCm: null, thighCm: null, bodyFat: null,
      standingJumpCm: null, approachJumpCm: null, broadJumpCm: null, protocol: '15 米 · 手计时', notes: '', createdAt: STAMP, updatedAt: STAMP };
    await repository.saveMeasurement({ ...base, id: 's1', date: '2026-12-14', sprintSeconds: 3.2 });
    await repository.saveMeasurement({ ...base, id: 's2', date: '2026-12-14', sprintSeconds: 3.0, createdAt: '2026-12-14T18:00:00.000Z' });
    await repository.saveMeasurement({ ...base, id: 's3', date: '2026-12-14', sprintSeconds: 3.4, createdAt: '2026-12-14T19:00:00.000Z' });
    await renderPage();
    const records = screen.getAllByRole('list').find((l) => l.classList.contains('record-list'))!;
    expect(within(records).getAllByRole('listitem')).toHaveLength(1);
    expect(within(records).getByText('前值 3.2 · 突破 1 次')).toBeInTheDocument();
  });
});
