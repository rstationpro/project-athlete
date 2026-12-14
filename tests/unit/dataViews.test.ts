import { describe, expect, it } from 'vitest';
import { earliestDate, latestValues, rangeWeeks, shootingByDrill, weeklyPoints } from '../../src/domain/dataViews';
import type { BodyMeasurement } from '../../src/types/schema';
import { makeSession, makeSet, STAMP, taskByName } from '../fixtures';

const measurement = (partial: Partial<BodyMeasurement>): BodyMeasurement => ({
  id: crypto.randomUUID(), date: '2026-12-07', weightKg: null, waistCm: null, chestCm: null, armCm: null, shoulderCm: null,
  thighCm: null, bodyFat: null, standingJumpCm: null, approachJumpCm: null, broadJumpCm: null, sprintSeconds: null,
  protocol: '', notes: '', createdAt: STAMP, updatedAt: STAMP, ...partial,
});

describe('rangeWeeks', () => {
  it('returns Monday week starts, oldest first, ending with the current week', () => {
    expect(rangeWeeks('4w', '2026-12-16', null)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']);
    expect(rangeWeeks('12w', '2026-12-16', null)).toHaveLength(12);
  });

  it('spans from the earliest record for "all", at least one week', () => {
    expect(rangeWeeks('all', '2026-12-16', '2026-11-25')).toEqual(['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']);
    expect(rangeWeeks('all', '2026-12-16', null)).toEqual(['2026-12-14']);
    expect(rangeWeeks('all', '2026-12-16', '2020-01-01')).toHaveLength(104);
  });
});

describe('weeklyPoints', () => {
  it('aggregates only actual logs per week, in canonical units', () => {
    const mon = makeSession('2026-12-07', { activeMs: 3_600_000 });
    const bench = taskByName(mon, '平板哑铃卧推');
    mon.tasks[bench.id].sets = [makeSet({ weightKg: 20, reps: 10 }), makeSet({ weightKg: 20, reps: 8 }), makeSet({ skipped: true })];
    const tue = makeSession('2026-12-08', { activeMs: 1_800_000 });
    tue.tasks[taskByName(tue, '罚球').id].shooting = { made: 14, attempted: 20, events: [], protocol: '罚球线' };
    tue.tasks[taskByName(tue, '弱侧手运球').id].handling = { seconds: 180, leftSeconds: 0, rightSeconds: 0, errors: 2, difficulty: 3, standardizedSeconds: null, protocol: '' };
    tue.tasks[taskByName(tue, '原地纵跳').id].sets = [makeSet({ weightKg: null, reps: 3 }), makeSet({ weightKg: null, reps: 3 })];
    const weighIns = ['2026-12-07', '2026-12-09', '2026-12-11'].map((date, i) => measurement({ date, weightKg: 70 + i }));

    const [empty, week] = weeklyPoints(['2026-11-30', '2026-12-07'], [mon, tue], weighIns);
    expect(empty).toMatchObject({ minutes: 0, sessions: 0, attempted: 0, percentage: null, weightKg: null });
    expect(week).toMatchObject({
      label: '12/7', minutes: 90, sessions: 2, volumeKg: 360, strengthSets: 2,
      made: 14, attempted: 20, percentage: 70, handlingMinutes: 3, weakMinutes: 3, errors: 2, jumps: 6,
      weightKg: 71, weighIns: 3,
    });
  });

  it('withholds the weekly weight average below three weigh-ins', () => {
    const [week] = weeklyPoints(['2026-12-07'], [], [measurement({ weightKg: 70 }), measurement({ weightKg: 72, date: '2026-12-08' })]);
    expect(week).toMatchObject({ weightKg: null, weighIns: 2 });
  });
});

describe('shootingByDrill', () => {
  it('groups by drill and protocol so only comparable attempts are pooled', () => {
    const a = makeSession('2026-12-08');
    const b = makeSession('2026-12-15');
    a.tasks[taskByName(a, '罚球').id].shooting = { made: 14, attempted: 20, events: [], protocol: '罚球线' };
    b.tasks[taskByName(b, '罚球').id].shooting = { made: 16, attempted: 20, events: [], protocol: '罚球线' };
    b.tasks[taskByName(b, '三分球投篮').id].shooting = { made: 3, attempted: 10, events: [], protocol: 'FIBA' };
    b.tasks[taskByName(b, '中距离投篮').id].shooting = { made: 0, attempted: 0, events: [], protocol: '' };
    expect(shootingByDrill([a, b])).toEqual([
      { drill: '罚球', protocol: '罚球线', made: 30, attempted: 40, percentage: 75 },
      { drill: '三分球投篮', protocol: 'FIBA', made: 3, attempted: 10, percentage: 30 },
    ]);
  });
});

describe('measurements', () => {
  it('reports the latest value per field and the earliest date across data', () => {
    const rows = latestValues([
      measurement({ date: '2026-12-01', weightKg: 72, waistCm: 80 }),
      measurement({ date: '2026-12-08', weightKg: 71 }),
      measurement({ date: '2026-12-05', standingJumpCm: 52, protocol: '墙尺' }),
    ]);
    expect(rows.map((r) => [r.label, r.value, r.date])).toEqual([
      ['体重', 71, '2026-12-08'],
      ['腰围', 80, '2026-12-01'],
      ['原地纵跳', 52, '2026-12-05'],
    ]);
    expect(earliestDate([makeSession('2026-12-10')], [measurement({ date: '2026-12-03' })])).toBe('2026-12-03');
    expect(earliestDate([], [])).toBeNull();
  });
});
