import { describe, expect, it } from 'vitest';
import { elasticDay, exercises, program } from '../../src/data/program';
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

describe('elastic versions of the basketball days', () => {
  const versions = ([1, 3, 5] as const).flatMap((day) => ([1, 2, 3] as const).flatMap((stage) => [false, true].map((home) => elasticDay(day, stage, home))));
  const names = (day: 1 | 3 | 5, stage: 1 | 2 | 3, home = false) => allTasks(elasticDay(day, stage, home)).map((t) => exercises[t.exerciseId].name);

  it('are valid, with unique tasks and exercises and nothing that needs a ball', () => {
    for (const day of versions) {
      expect(templateSchema.safeParse(day).success, day.id).toBe(true);
      const tasks = allTasks(day);
      expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length);
      const exerciseIds = tasks.filter((t) => !t.dose.includes('很轻')).map((t) => t.exerciseId);
      expect(new Set(exerciseIds).size).toBe(exerciseIds.length);
      for (const t of tasks) {
        expect(exercises[t.exerciseId], t.id).toBeDefined();
        expect(exercises[t.exerciseId].equipment).not.toContain('篮球');
      }
    }
  });

  it('keep depth jumps out of the first stage and Thursday free of full jumps', () => {
    expect(names(1, 1)).toEqual(expect.arrayContaining(['悬垂高翻', '原地纵跳', '弓步跳']));
    expect(names(1, 1)).not.toContain('跳深');
    expect(names(1, 2)).toEqual(expect.arrayContaining(['跳深', '哑铃负重蹲跳']));
    expect(names(5, 1)).toEqual(expect.arrayContaining(['立定跳远', '哑铃弓步蹲']));
    expect(names(5, 3)).toEqual(expect.arrayContaining(['三连跳远', '单脚起跳']));
    for (const stage of [1, 2, 3] as const)
      expect(allTasks(elasticDay(3, stage, false)).some((t) => exercises[t.exerciseId].kind === 'jump')).toBe(false);
  });

  it('use dumbbells for the clean at home', () => {
    for (const day of [1, 5] as const)
      for (const stage of [1, 2, 3] as const) {
        expect(names(day, stage, true)).toContain('哑铃高翻');
        expect(names(day, stage, true)).not.toContain('悬垂高翻');
      }
  });

  it('stop cleans and jumps after an ankle complaint, but not lunges or calf raises', () => {
    const impact = new Set(versions.flatMap(allTasks).filter((t) => highImpact(t)).map((t) => exercises[t.exerciseId].name));
    for (const name of ['悬垂高翻', '哑铃高翻', '跳深', '弓步跳', '三连跳远', '单脚起跳', '滑冰跳', '单脚落地稳定']) expect(impact).toContain(name);
    for (const name of ['哑铃弓步蹲', '单腿提踵', '单脚平衡']) expect(impact).not.toContain(name);
  });
});
