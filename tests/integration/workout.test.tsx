import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider } from '../../src/app/context';
import { exercises } from '../../src/data/program';
import { repository } from '../../src/db/repository';
import { allTasks } from '../../src/domain/training';
import { Workout } from '../../src/features/workout/Workout';
import type { ReadinessCheck } from '../../src/types/schema';

const READY: ReadinessCheck = { energy: 3, sleep: 3, soreness: 1, fatigue: 1, jointPain: false, ankle: 'good', notes: '' };

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  await repository.clearAll();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Starts a session on the given (synthetic) day and opens focus mode at the named exercise. */
async function openAt(isoNoon: string, name: string, readiness: ReadinessCheck = READY) {
  vi.setSystemTime(new Date(isoNoon));
  const date = isoNoon.slice(0, 10);
  const id = await repository.startSession(date, readiness);
  const session = (await repository.database.sessions.get(id))!;
  const tasks = allTasks(session.snapshot);
  const index = tasks.findIndex((t) => exercises[t.exerciseId].name === name);
  await repository.navigate(id, index);
  render(
    <DataProvider>
      <Workout id={id} onExit={() => {}} />
    </DataProvider>,
  );
  await screen.findByRole('heading', { level: 1, name });
  const log = async () => (await repository.database.sessions.get(id))!.tasks[tasks[index].id];
  return { id, log };
}

const click = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
  });
};

describe('SetLogger', () => {
  it('logs a distance-based sprint set without a reps target or reps counter', async () => {
    const { log } = await openAt('2026-12-19T17:00:00Z', '短距离加速冲刺');
    expect(screen.getByText('每组目标').nextElementSibling).toHaveTextContent('15 米');
    expect(screen.queryByText('目标次数')).not.toBeInTheDocument();
    expect(screen.queryByText('实际次数')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/剩余次数 RIR/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /完成第 1 组/ })).toBeEnabled());
    await click(screen.getByRole('button', { name: /完成第 1 组/ }));
    await screen.findByLabelText('第 1 组已完成');
    expect((await log()).sets).toMatchObject([{ reps: 0, skipped: false }]);
  });

  it('advances past a skipped set and never reports the task completed', async () => {
    const { log } = await openAt('2026-12-14T17:00:00Z', '高位下拉');
    await click(screen.getByRole('button', { name: /完成第 1 组/ }));
    await screen.findByLabelText('第 1 组已完成');
    await waitFor(() => expect(screen.getByRole('button', { name: '跳过本组' })).toBeEnabled());
    await click(screen.getByRole('button', { name: '跳过本组' }));
    expect(await screen.findByLabelText('第 2 组已跳过')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /完成第 3 组/ })).toBeEnabled());
    await click(screen.getByRole('button', { name: /完成第 3 组/ }));
    expect(await screen.findByRole('button', { name: '已完成 2 / 3 组 · 下一个' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '跳过本组' })).toBeDisabled();
    const saved = await log();
    expect(saved.status).toBe('partial');
    expect(saved.sets.map((s) => s.skipped)).toEqual([false, true, false]);
  });

  it('undoes the last set from the logger', async () => {
    const { log } = await openAt('2026-12-14T17:00:00Z', '高位下拉');
    await click(screen.getByRole('button', { name: /完成第 1 组/ }));
    await screen.findByLabelText('第 1 组已完成');
    await waitFor(() => expect(screen.getByRole('button', { name: /撤销上一组/ })).toBeEnabled());
    await click(screen.getByRole('button', { name: /撤销上一组/ }));
    expect(await screen.findByLabelText('第 1 组当前')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /完成第 1 组/ })).toBeInTheDocument();
    expect((await log()).status).toBe('pending');
  });
});

describe('ShootingCounter', () => {
  it('counts makes and misses, undoes, and saves a short drill as partial', async () => {
    const { log } = await openAt('2026-12-15T17:00:00Z', '近距离投篮定型');
    const made = () => screen.getByRole('button', { name: '命中 +1' });
    await click(made());
    await screen.findByText('100.0');
    await click(made());
    await waitFor(() => expect(screen.getByText('命中 / 出手').parentElement).toHaveTextContent('/ 2'));
    await click(screen.getByRole('button', { name: '未命中 +1' }));
    expect(await screen.findByText('66.7')).toBeInTheDocument();
    await click(screen.getByRole('button', { name: /撤销/ }));
    expect(await screen.findByText('100.0')).toBeInTheDocument();
    await click(screen.getByRole('button', { name: '完成训练' }));
    const saved = await log();
    expect(saved.shooting).toMatchObject({ made: 2, attempted: 2 });
    expect(saved.status).toBe('partial'); // 2 of 25 target makes
  });
});

describe('adjust menu', () => {
  it('records a safety skip with its reason, without completion or XP', async () => {
    const { log } = await openAt('2026-12-14T17:00:00Z', '高位下拉');
    await click(screen.getByRole('button', { name: '训练选项' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText(/脚踝不适/), { target: { value: '肩部不适' } });
    expect(within(dialog).getByRole('checkbox')).toBeChecked();
    await click(within(dialog).getByRole('button', { name: '跳过动作并保留原因' }));
    const saved = await log();
    expect(saved).toMatchObject({ status: 'skipped', safetyAdjusted: true, reason: '肩部不适' });
    expect(await repository.database.xp.count()).toBe(0);
    expect(screen.getByRole('button', { name: /0 \/ 17/ })).toBeInTheDocument();
  });
});

describe('set adjustment control', () => {
  it('only changes data when a different set count is chosen', async () => {
    const { log } = await openAt('2026-12-14T17:00:00Z', '高位下拉');
    await click(screen.getByRole('button', { name: '训练选项' }));
    const dialog = await screen.findByRole('dialog');
    const control = within(dialog).getByLabelText('本次组数');
    fireEvent.focus(control);
    fireEvent.blur(control);
    expect((await log()).safetyAdjusted).toBe(false);
    expect(within(control).getAllByRole('option').map((o) => o.textContent)).toEqual(['1 组', '2 组', '3 组（计划）']);
    await act(async () => {
      fireEvent.change(control, { target: { value: '2' } });
    });
    await waitFor(async () => expect((await log()).adjustedSets).toBe(2));
    expect((await log()).safetyAdjusted).toBe(true);
  });

  it('is not offered for shooting drills', async () => {
    await openAt('2026-12-15T17:00:00Z', '近距离投篮定型');
    await click(screen.getByRole('button', { name: '训练选项' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/组数/)).toBeNull();
  });
});

describe('readiness safety', () => {
  it('blocks the jump logger after an ankle complaint and offers an adjustment instead', async () => {
    await openAt('2026-12-15T17:00:00Z', '原地纵跳', { ...READY, ankle: 'sore' });
    expect(screen.getByRole('heading', { name: '今天先保护好关节。' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /完成第 1 组/ })).toBeNull();
    await click(screen.getByRole('button', { name: '调整这个动作' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByPlaceholderText(/脚踝不适/)).toHaveValue('关节或脚踝不适');
  });

  it('shows the capped two-set jump dose when unapproved', async () => {
    await openAt('2026-12-15T17:00:00Z', '原地纵跳');
    expect(screen.getByText('2 × 3 · 初始保护（原 3 组）')).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^第 \d 组/)).toHaveLength(2);
  });
});

describe('drills timed on a watch', () => {
  it('logs a timed hold set by set without any countdown', async () => {
    const { id, log } = await openAt('2026-12-14T17:00:00Z', '平板支撑');
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.queryByRole('button', { name: /开始计时|暂停/ })).toBeNull();
    await click(screen.getByRole('button', { name: /^完成第 1 组/ }));
    await waitFor(async () => expect((await log()).sets).toHaveLength(1));
    const session = (await repository.database.sessions.get(id))!;
    const task = allTasks(session.snapshot).find((t) => exercises[t.exerciseId].name === '平板支撑')!;
    expect((await log()).sets[0]).toMatchObject({ reps: task.seconds, skipped: false });
    expect((await log()).status).toBe('partial');
    await waitFor(() => expect(screen.getByRole('button', { name: /撤销上一组/ })).toBeEnabled());
    await click(screen.getByRole('button', { name: /撤销上一组/ }));
    await waitFor(async () => expect((await log()).status).toBe('pending'));
  });

  it('completes a two-sided dribbling drill with one tap, and can undo it', async () => {
    const { id, log } = await openAt('2026-12-15T17:00:00Z', '左右手低位大力运球');
    await click(screen.getByRole('button', { name: '失误 +1' }));
    await waitFor(async () => expect((await log()).handling?.errors).toBe(1));
    await click(screen.getByRole('button', { name: /^完成/ }));
    await waitFor(async () => expect((await log()).status).toBe('completed'));
    expect((await log()).handling).toMatchObject({ seconds: 120, leftSeconds: 60, rightSeconds: 60, errors: 1 });

    const session = (await repository.database.sessions.get(id))!;
    await act(async () => {
      await repository.navigate(id, allTasks(session.snapshot).findIndex((t) => exercises[t.exerciseId].name === '左右手低位大力运球'));
    });
    await click(await screen.findByRole('button', { name: '撤销完成' }));
    await waitFor(async () => expect((await log()).status).toBe('pending'));
    expect((await log()).handling).toMatchObject({ seconds: 0, errors: 1 });
  });
});

describe('按计划完成', () => {
  it('logs the remaining sets with the weight and reps on screen', async () => {
    const { log } = await openAt('2026-12-14T17:00:00Z', '高位下拉');
    expect(screen.getByText(/休息 90 秒/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('当前重量'), { target: { value: '100' } });
    await click(screen.getByRole('button', { name: '按计划完成剩余 3 组' }));
    expect(await screen.findByRole('button', { name: '动作完成 · 下一个' })).toBeInTheDocument();
    const saved = await log();
    expect(saved.status).toBe('completed');
    expect(saved.sets).toHaveLength(3);
    expect(saved.sets.every((s) => Math.abs(s.weightKg! - 45.359237) < 1e-6)).toBe(true);
  });
});

describe('sessions saved by the version with timers', () => {
  it('opens a paused session with a leftover timer and keeps its stored time', async () => {
    const { id, log } = await openAt('2026-12-14T17:00:00Z', '平板支撑');
    await act(async () => {
      await repository.mutate(id, (s) => {
        s.status = 'paused';
        s.activeMs = 1_800_000;
        s.timer = { kind: 'drill', taskId: 'other-task', endAt: null, remainingMs: 30_000, durationMs: 45_000, side: 'both', notified: false };
      });
    });
    await click(screen.getByRole('button', { name: /^完成第 1 组/ }));
    await waitFor(async () => expect((await log()).sets).toHaveLength(1));
    await repository.finish(id);
    expect(await repository.database.sessions.get(id)).toMatchObject({ status: 'finished', activeMs: 1_800_000 });
  });
});
