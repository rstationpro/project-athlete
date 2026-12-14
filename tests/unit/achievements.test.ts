import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/db/repository';
import {
  ACHIEVEMENT_ORDER,
  adherenceSummary,
  currentRecords,
  ledgerHistory,
  orderedAchievements,
} from '../../src/domain/achievements';
import { achievementState } from '../../src/domain/gamification';
import { addDays } from '../../src/domain/time';
import type { PersonalRecord, ScheduleOverride, XPTransaction } from '../../src/types/schema';
import { completeTasks, makeSession, safetySkip, STAMP, taskByName } from '../fixtures';

const MONDAY = '2026-12-07';

describe('adherenceSummary', () => {
  it('separates completed, safety-adjusted and missed days, ignoring Sunday and open today', () => {
    const mon = completeTasks(makeSession(MONDAY));
    const tue = completeTasks(makeSession(addDays(MONDAY, 1)));
    safetySkip(tue, taskByName(tue, '原地纵跳').id);
    // Wed missed; Thu-Sat complete; Sun rest; Mon 12-14 is today without a session.
    const rest = [3, 4, 5].map((i) => completeTasks(makeSession(addDays(MONDAY, i))));
    const summary = adherenceSummary([mon, tue, ...rest], [], MONDAY, '2026-12-14');
    expect(summary).toMatchObject({ due: 6, completed: 4, adjusted: 1, missed: 1, rate: 83 });
  });

  it('counts today once it is adherent and reports this week against six training days', () => {
    const today = completeTasks(makeSession('2026-12-14'));
    expect(adherenceSummary([today], [], '2026-12-14', '2026-12-14')).toMatchObject({ due: 1, completed: 1, rate: 100, weekDone: 1, weekTotal: 6 });
  });

  it('has no rate before anything is due and treats a moved-away day as rest', () => {
    expect(adherenceSummary([], [], '2026-12-14', '2026-12-14').rate).toBeNull();
    const moved: ScheduleOverride = { id: '2026-12-08', template: null, reason: '移至 2026-12-13', createdAt: STAMP, updatedAt: STAMP };
    expect(adherenceSummary([], [moved], MONDAY, '2026-12-09')).toMatchObject({ due: 1, missed: 1 });
  });

  it('does not count an unfinished session as adherent', () => {
    const active = completeTasks(makeSession(MONDAY, { status: 'active' }));
    expect(adherenceSummary([active], [], MONDAY, addDays(MONDAY, 1))).toMatchObject({ due: 1, missed: 1 });
  });
});

describe('ledgerHistory', () => {
  const tx = (id: string, rewardKey: string, delta: number, reason: string, createdAt: string): XPTransaction => ({ id, rewardKey, delta, reason, createdAt });

  it('lists newest first and names the reward a reversal corrects', () => {
    const history = ledgerHistory(
      [
        tx('a', 'mission:s1:d0-m0', 30, '2026-12-14 · 动态热身', '2026-12-14T17:00:00.000Z'),
        tx('b', 'daily:s1', 50, '2026-12-14 · 全部必要任务完成', '2026-12-14T18:00:00.000Z'),
        tx('c', 'mission:s1:d0-m0', -30, '撤销后奖励校正', '2026-12-14T19:00:00.000Z'),
      ],
      'America/New_York',
    );
    expect(history.map((h) => [h.delta, h.kind, h.label])).toEqual([
      [-30, 'mission', '2026-12-14 · 动态热身 · 撤销校正'],
      [50, 'daily', '2026-12-14 · 全部必要任务完成'],
      [30, 'mission', '2026-12-14 · 动态热身'],
    ]);
    expect(history[0].date).toBe('2026-12-14');
  });
});

describe('currentRecords', () => {
  const record = (partial: Partial<PersonalRecord>): PersonalRecord => ({
    id: crypto.randomUUID(), key: 'k', label: 'L', value: 0, previous: null, unit: 'kg', direction: 'higher',
    date: MONDAY, sessionId: null, protocol: 'p', createdAt: STAMP, ...partial,
  });

  it('keeps the best per key, honours direction and converts to display units', () => {
    const rows = currentRecords(
      [
        record({ key: 'weight:x', label: '卧推', value: 20, unit: 'kg' }),
        record({ key: 'weight:x', label: '卧推', value: 22.5, previous: 20, unit: 'kg', date: '2026-12-10' }),
        record({ key: 'sprint:y', label: '冲刺', value: 3.2, unit: '秒', direction: 'lower', date: '2026-12-08' }),
        record({ key: 'sprint:y', label: '冲刺', value: 3.0, previous: 3.2, unit: '秒', direction: 'lower', date: '2026-12-09' }),
        record({ key: 'jump:z', label: '纵跳', value: 50, unit: 'cm', date: '2026-12-11' }),
      ],
      { weightUnit: 'lb', distanceUnit: 'in' },
    );
    expect(rows.map((r) => [r.label, r.value, r.unit, r.previous, r.improvements])).toEqual([
      ['纵跳', 19.69, 'in', null, 0],
      ['卧推', 49.6, 'lb', 44.1, 1],
      ['冲刺', 3, '秒', 3.2, 1],
    ]);
  });
});

describe('record protocol labels', () => {
  it('shows loading conventions in Chinese and leaves user protocols untouched', () => {
    const base = { id: 'r', previous: null, direction: 'higher' as const, date: MONDAY, sessionId: null, createdAt: STAMP, label: 'L', value: 10 };
    const rows = currentRecords(
      [
        { ...base, key: 'a', unit: 'kg', protocol: 'single-dumbbell' },
        { ...base, key: 'b', unit: 'kg', protocol: 'total' },
        { ...base, key: 'c', unit: 'cm', protocol: '墙尺 · 双脚' },
      ],
      { weightUnit: 'kg', distanceUnit: 'cm' },
    );
    expect(rows.map((r) => r.protocol).sort()).toEqual(['单只哑铃重量', '器械或杠铃总重量', '墙尺 · 双脚'].sort());
  });
});

describe('orderedAchievements', () => {
  it('matches the definition order used by achievementState', () => {
    const state = achievementState([], [], [], [], defaultSettings(), [], STAMP);
    expect(state.map((a) => a.id)).toEqual([...ACHIEVEMENT_ORDER]);
    const shuffled = [...state].sort((a, b) => a.id.localeCompare(b.id));
    expect(orderedAchievements(shuffled).map((a) => a.id)).toEqual([...ACHIEVEMENT_ORDER]);
  });
});
