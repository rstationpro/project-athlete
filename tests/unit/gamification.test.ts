import { describe, expect, it } from 'vitest';
import { program } from '../../src/data/program';
import {
  availableXP,
  detectRecords,
  levelForXP,
  rewardDeltas,
  rewardTargets,
  streaks,
} from '../../src/domain/gamification';
import { addDays } from '../../src/domain/time';
import type { WorkoutSession, XPTransaction } from '../../src/types/schema';
import { completeTasks, makeSession, makeSet, safetySkip, STAMP, taskByName } from '../fixtures';

const MONDAY = '2026-12-07';
const week = (overrides: Partial<WorkoutSession> = {}) =>
  Array.from({ length: 6 }, (_, i) => completeTasks(makeSession(addDays(MONDAY, i), overrides)));

const applyDeltas = (ledger: XPTransaction[], sessions: WorkoutSession[], today: string) => [
  ...ledger,
  ...rewardDeltas(sessions, ledger, today).map((d, i) => ({ ...d, id: `tx-${ledger.length + i}`, createdAt: STAMP })),
];
const net = (ledger: XPTransaction[]) => ledger.reduce((n, t) => n + t.delta, 0);

describe('levels', () => {
  it('costs 300 + 50*(L-1) per level', () => {
    expect(levelForXP(0)).toMatchObject({ level: 1, current: 0, next: 300 });
    expect(levelForXP(299).level).toBe(1);
    expect(levelForXP(300)).toMatchObject({ level: 2, current: 0, next: 350 });
    expect(levelForXP(650)).toMatchObject({ level: 3, current: 0, next: 400 });
  });
});

describe('reward targets', () => {
  it('awards each completed mission plus the daily bonus', () => {
    const session = completeTasks(makeSession('2026-12-14'));
    const targets = rewardTargets([session], '2026-12-14');
    expect([...targets.values()].map((t) => t.amount).sort((a, b) => a - b)).toEqual([30, 40, 50, 100]);
    expect(availableXP(program[0])).toBe(220);
  });

  it('withholds mission and daily XP for safety-skipped work', () => {
    const session = completeTasks(makeSession('2026-12-14'));
    safetySkip(session, taskByName(session, '高位下拉').id);
    const keys = [...rewardTargets([session], '2026-12-14').keys()];
    expect(keys.some((k) => k.startsWith('daily:'))).toBe(false);
    expect(keys.filter((k) => k.startsWith('mission:'))).toHaveLength(2); // warmup + core
  });

  it('gives optional Sunday recovery a mission reward but no daily bonus', () => {
    const sunday = completeTasks(makeSession('2026-12-20'));
    expect([...rewardTargets([sunday], '2026-12-20').values()].map((t) => t.amount)).toEqual([30]);
    expect(availableXP(program[6])).toBe(30);
  });

  it('never rewards sessions dated after today', () => {
    expect(rewardTargets([completeTasks(makeSession('2026-12-15'))], '2026-12-14').size).toBe(0);
  });

  it('awards the weekly bonus when all six training days are adherent', () => {
    const targets = rewardTargets(week(), '2026-12-14');
    expect(targets.get(`weekly:${MONDAY}`)?.amount).toBe(200);
  });

  it('counts a safety-adjusted day toward the weekly bonus', () => {
    const sessions = week();
    safetySkip(sessions[5], taskByName(sessions[5], '助跑摸高').id);
    expect(rewardTargets(sessions, '2026-12-14').has(`weekly:${MONDAY}`)).toBe(true);
  });

  it('withholds the weekly bonus when a training day is missing or unfinished', () => {
    expect(rewardTargets(week().slice(0, 5), '2026-12-14').has(`weekly:${MONDAY}`)).toBe(false);
    const sessions = week();
    sessions[2].status = 'active';
    expect(rewardTargets(sessions, '2026-12-14').has(`weekly:${MONDAY}`)).toBe(false);
  });
});

describe('append-only reconciliation', () => {
  it('is idempotent and reverses rewards after undo', () => {
    const session = completeTasks(makeSession('2026-12-14'));
    let ledger = applyDeltas([], [session], '2026-12-14');
    expect(net(ledger)).toBe(220);
    expect(rewardDeltas([session], ledger, '2026-12-14')).toEqual([]);

    session.tasks[taskByName(session, '高位下拉').id].status = 'pending';
    const before = ledger.length;
    ledger = applyDeltas(ledger, [session], '2026-12-14');
    expect(ledger.slice(before).map((t) => t.delta).sort((a, b) => a - b)).toEqual([-100, -50]);
    expect(net(ledger)).toBe(70);
    expect(ledger.slice(0, before).every((t) => t.delta > 0)).toBe(true); // history untouched

    completeTasks(session);
    ledger = applyDeltas(ledger, [session], '2026-12-14');
    expect(net(ledger)).toBe(220);
    expect(rewardDeltas([session], ledger, '2026-12-14')).toEqual([]);
  });
});

describe('streaks', () => {
  it('counts consecutive training days and lets Sunday recovery preserve the run', () => {
    const sessions = [...week(), completeTasks(makeSession('2026-12-14'))];
    expect(streaks(sessions, '2026-12-14', MONDAY)).toMatchObject({ current: 7, longest: 7, completed: 7 });
  });

  it('does not break the streak for today before training, but breaks it for a missed past day', () => {
    const sessions = week().filter((s) => s.date !== '2026-12-09');
    expect(streaks(sessions, '2026-12-14', MONDAY)).toMatchObject({ current: 3, longest: 3 });
  });
});

describe('personal records', () => {
  it('compares only the same exercise and loading convention, with the previous value', () => {
    const at = (date: string, weightKg: number) => {
      const session = makeSession(date);
      const task = taskByName(session, '上斜哑铃卧推');
      session.tasks[task.id].sets = [makeSet({ weightKg, reps: 8 })];
      return session;
    };
    const weights = detectRecords([at('2026-12-07', 20), at('2026-12-14', 22)], []).filter((r) => r.key.startsWith('weight:'));
    expect(weights.map((r) => [r.value, r.previous])).toEqual([[20, null], [22, 20]]);
    expect(weights[0].key).toContain(':single-dumbbell');
  });

  it('requires a protocol and at least 20 attempts for shooting records', () => {
    const shooting = (protocol: string, attempted: number) => {
      const session = makeSession('2026-12-15');
      const task = taskByName(session, '罚球');
      session.tasks[task.id].shooting = { made: 10, attempted, events: [], protocol };
      return session;
    };
    expect(detectRecords([shooting('', 20)], [])).toHaveLength(0);
    expect(detectRecords([shooting('标准罚球线', 19)], [])).toHaveLength(0);
    expect(detectRecords([shooting('标准罚球线', 20)], [])).toHaveLength(1);
  });
});
