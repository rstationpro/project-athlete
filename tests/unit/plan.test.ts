import { describe, expect, it } from 'vitest';
import { exercises, program } from '../../src/data/program';
import { doseFor, editTask, editableFields, overlaps, planDiff, removeTask, resolvePlanDay, updateTask } from '../../src/domain/plan';
import { allTasks } from '../../src/domain/training';
import type { ScheduleOverride, TrainingCycle, TrainingPlanVersion } from '../../src/types/schema';
import { STAMP } from '../fixtures';

const v1: TrainingPlanVersion = { id: 'p1', planId: 'v3', version: 1, title: 'V3', days: structuredClone(program), createdAt: STAMP, updatedAt: STAMP };
const v2: TrainingPlanVersion = { ...v1, id: 'p2', version: 2, title: 'V3 调整' };
const cycle = (id: string, startDate: string, planVersionId: string): TrainingCycle => ({ id, startDate, weeks: 12, planVersionId, title: id, createdAt: STAMP, updatedAt: STAMP });
const task = (day: number, name: string) => allTasks(program[day]).find((t) => exercises[t.exerciseId].name === name)!;

describe('resolvePlanDay', () => {
  const cycles = [cycle('b', '2027-03-08', 'p2'), cycle('a', '2026-12-14', 'p1')];

  it('uses the cycle containing the date and that cycle’s plan version', () => {
    expect(resolvePlanDay('2026-12-15', cycles, [v2, v1], [])).toMatchObject({ plan: { id: 'p1' }, week: 1, plannedDate: '2026-12-15' });
    expect(resolvePlanDay('2026-12-15', cycles, [v1, v2], []).template?.type).toBe('basketball');
    expect(resolvePlanDay('2027-03-10', cycles, [v1, v2], [])).toMatchObject({ plan: { id: 'p2' }, week: 1, cycle: { id: 'b' } });
  });

  it('applies date overrides, including a day moved away', () => {
    const now = STAMP;
    const overrides: ScheduleOverride[] = [
      { id: '2026-12-15', template: null, reason: '移至 2026-12-20', createdAt: now, updatedAt: now },
      { id: '2026-12-20', template: program[1], originalDate: '2026-12-15', reason: '从 2026-12-15 移入', createdAt: now, updatedAt: now },
    ];
    expect(resolvePlanDay('2026-12-15', cycles, [v1], overrides).template).toBeNull();
    expect(resolvePlanDay('2026-12-20', cycles, [v1], overrides)).toMatchObject({ plannedDate: '2026-12-15', template: { type: 'basketball' } });
  });
});

describe('overlaps', () => {
  it('detects overlap in both directions and allows adjacent cycles', () => {
    const a = { startDate: '2026-12-14', weeks: 12 };
    expect(overlaps(a, { startDate: '2027-03-08', weeks: 12 })).toBe(false); // starts the day after a ends
    expect(overlaps(a, { startDate: '2027-03-01', weeks: 4 })).toBe(true);
    expect(overlaps({ startDate: '2026-11-30', weeks: 4 }, a)).toBe(true);
  });
});

describe('plan editing', () => {
  it('only lets prescription fields change where the dose can be regenerated faithfully', () => {
    expect(editableFields(task(0, '上斜哑铃卧推'))).toEqual({ sets: true, reps: true, rest: true });
    expect(editableFields(task(1, '原地纵跳'))).toEqual({ sets: true, reps: false, rest: true });
    expect(editableFields(task(5, '短距离加速冲刺')).sets).toBe(false);
    expect(editableFields(task(1, '罚球')).sets).toBe(false);
  });

  it('regenerates dose text in the seed format', () => {
    expect(doseFor(task(0, '上斜哑铃卧推'))).toBe(task(0, '上斜哑铃卧推').dose);
    expect(doseFor(task(2, '保加利亚分腿蹲'))).toBe('每侧 2 × 8');
    expect(doseFor(task(0, '平板支撑'))).toBe('2 × 45 秒');
    const edited = editTask(task(0, '上斜哑铃卧推'), { sets: 4, repsMin: 6, repsMax: 8, rest: 150 });
    expect(edited).toMatchObject({ sets: 4, repsMin: 6, repsMax: 8, rest: 150, dose: '4 × 6–8' });
    expect(editTask(task(1, '罚球'), { sets: 5 }).sets).toBe(1);
  });

  it('reports removals, jump intensity increases and other changes separately', () => {
    const before = structuredClone(program);
    const after = structuredClone(program);
    after[0] = removeTask(after[0], task(0, '绳索面拉').id);
    after[1] = updateTask(after[1], task(1, '原地纵跳').id, { sets: 4 });
    after[0] = updateTask(after[0], task(0, '哑铃侧平举').id, { rest: 90 });
    const diff = planDiff(before, after);
    expect(diff.removed.map((c) => c.name)).toEqual(['绳索面拉']);
    expect(diff.jumpIncreases).toMatchObject([{ name: '原地纵跳', from: '3 × 3 · 休息 120 秒', to: '4 × 3 · 休息 120 秒' }]);
    expect(diff.changed).toMatchObject([{ name: '哑铃侧平举', to: '3 × 12–15 · 休息 90 秒' }]);
    expect(planDiff(before, structuredClone(program))).toEqual({ removed: [], added: [], jumpIncreases: [], changed: [] });
    // Restoring the original reports what comes back; a returning jump task is added jump intensity.
    after[1] = removeTask(after[1], task(1, '助跑摸高').id);
    const restore = planDiff(after, before);
    expect(restore.added.map((c) => c.name)).toEqual(['绳索面拉']);
    expect(restore.jumpIncreases.map((c) => c.name).sort()).toEqual(['助跑摸高']);
  });

  it('drops a mission left empty and never mutates the seed', () => {
    const day = program[6];
    const ids = allTasks(day).map((t) => t.id);
    let edited = day;
    for (const id of ids) edited = removeTask(edited, id);
    expect(edited.missions).toEqual([]);
    expect(allTasks(program[6])).toHaveLength(ids.length);
  });
});
