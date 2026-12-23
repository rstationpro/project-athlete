import { describe, expect, it } from 'vitest';
import { exercises, program } from '../../src/data/program';
import { allTasks, highImpact } from '../../src/domain/training';
import { templateSchema } from '../../src/types/schema';

describe('approved V3 seed program', () => {
  it('keeps every prescribed task per day', () => {
    expect(program.map((day) => allTasks(day).length)).toEqual([17, 21, 14, 18, 15, 17, 7]);
  });

  it('follows the gym/basketball/recovery weekly pattern', () => {
    expect(program.map((day) => day.type)).toEqual(['gym', 'basketball', 'gym', 'basketball', 'gym', 'basketball', 'recovery']);
  });

  it('validates against the template schema with unique task ids', () => {
    for (const day of program) expect(templateSchema.safeParse(day).success).toBe(true);
    const ids = program.flatMap(allTasks).map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('references only known exercises with instructions', () => {
    for (const task of program.flatMap(allTasks)) {
      const exercise = exercises[task.exerciseId];
      expect(exercise, task.id).toBeDefined();
      expect(exercise.instructions[0].length).toBeGreaterThan(0);
    }
  });

  it('makes only Sunday recovery optional', () => {
    program.forEach((day, index) => {
      expect(allTasks(day).every((t) => t.optional === (index === 6))).toBe(true);
    });
  });

  it('prescribes three-set jumps in the seed and none on Thursday', () => {
    const jumps = (index: number) => allTasks(program[index]).filter((t) => exercises[t.exerciseId].kind === 'jump');
    expect(jumps(1).map((t) => t.sets)).toEqual([3, 3]);
    expect(jumps(3)).toHaveLength(0);
  });

  it('records the Thursday step-back target as 10 makes', () => {
    const stepBack = allTasks(program[3]).find((t) => exercises[t.exerciseId].name === '后撤步投篮');
    expect(stepBack?.target).toBe(10);
  });

  it('gives Monday moderate leg work and drops the overlapping press and curls', () => {
    const names = allTasks(program[0]).map((t) => exercises[t.exerciseId].name);
    expect(names).toEqual(expect.arrayContaining(['杠铃深蹲', '罗马尼亚硬拉', '徒手臀桥', '轻重量杠铃深蹲']));
    expect(names).not.toContain('平板哑铃卧推');
    expect(names).not.toContain('哑铃二头肌弯举');
  });

  it('still defines the retired curl for older sessions and backups', () => {
    expect(Object.values(exercises).some((e) => e.name === '哑铃二头肌弯举')).toBe(true);
  });

  it('lists each exercise once per day, which plan comparison relies on', () => {
    for (const day of program) {
      const ids = allTasks(day).map((t) => t.exerciseId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('adds elastic and landing work on Tuesday and Saturday only, stopped by an ankle complaint', () => {
    const elastic = /落地稳定|小弹跳|跳绳|减速急停/;
    const perDay = program.map((day) => allTasks(day).filter((t) => elastic.test(exercises[t.exerciseId].name)));
    expect(perDay.map((tasks) => tasks.length)).toEqual([0, 2, 0, 0, 0, 2, 0]);
    expect(perDay.flat().every((t) => highImpact(t))).toBe(true);
  });
});
