import { describe, expect, it } from 'vitest';
import { exercises, program } from '../../src/data/program';
import { defaultSettings } from '../../src/db/repository';
import {
  adaptTemplate,
  adherent,
  allTasks,
  emptyLog,
  fullyComplete,
  hasRecordedPerformance,
  overloadSuggestion,
  progress,
  totalSets,
  updateSetStatus, previousPerformance } from '../../src/domain/training';
import { completeTasks, makeSession, makeSet, safetySkip, taskByName } from '../fixtures';

const jumpSets = (index: number, approved: boolean) =>
  allTasks(adaptTemplate(program[index], { ...defaultSettings(), jumpVolumeApproved: approved }))
    .filter((t) => exercises[t.exerciseId].kind === 'jump')
    .map((t) => [exercises[t.exerciseId].name, t.sets]);

describe('adaptTemplate jump protection', () => {
  it('caps jumps at two sets until explicitly approved', () => {
    expect(jumpSets(1, false)).toEqual([['原地纵跳', 2], ['助跑摸高', 2]]);
    expect(jumpSets(1, true)).toEqual([['原地纵跳', 3], ['助跑摸高', 3]]);
  });

  it('leaves the sprint uncapped (documented decision) and never mutates the seed', () => {
    expect(jumpSets(5, false)).toEqual([['立定跳远', 2], ['助跑摸高', 2], ['短距离加速冲刺', 3]]);
    expect(allTasks(program[1]).filter((t) => exercises[t.exerciseId].kind === 'jump').map((t) => t.sets)).toEqual([3, 3]);
  });

  it('states the capped dose openly instead of showing the seed dose', () => {
    const doses = (approved: boolean) =>
      allTasks(adaptTemplate(program[1], { ...defaultSettings(), jumpVolumeApproved: approved }))
        .filter((t) => exercises[t.exerciseId].kind === 'jump')
        .map((t) => t.dose);
    expect(doses(false)).toEqual(['2 × 3 · 初始保护（原 3 组）', '2 × 3 · 初始保护（原 3 组）']);
    expect(doses(true)).toEqual(['3 × 3', '3 × 3']);
    expect(allTasks(program[1]).find((t) => exercises[t.exerciseId].name === '原地纵跳')?.dose).toBe('3 × 3');
  });
});

describe('completion and adherence', () => {
  it('requires every required task actually completed for full completion', () => {
    const session = completeTasks(makeSession('2026-12-14'));
    expect(fullyComplete(session)).toBe(true);
    expect(adherent(session)).toBe(true);
    expect(progress(session.snapshot, session)).toEqual({ done: 17, total: 17, percent: 100 });
  });

  it('counts a safety skip toward adherence but not completion', () => {
    const session = completeTasks(makeSession('2026-12-14'));
    safetySkip(session, taskByName(session, '高位下拉').id);
    expect(fullyComplete(session)).toBe(false);
    expect(adherent(session)).toBe(true);
    expect(progress(session.snapshot, session).done).toBe(16);
  });

  it('does not treat a plain skip or an unfinished session as adherent', () => {
    const skipped = completeTasks(makeSession('2026-12-14'));
    skipped.tasks[taskByName(skipped, '高位下拉').id].status = 'skipped';
    expect(adherent(skipped)).toBe(false);
    expect(adherent(completeTasks(makeSession('2026-12-14', { status: 'active' })))).toBe(false);
  });

  it('never marks all-optional recovery as adherent', () => {
    expect(adherent(completeTasks(makeSession('2026-12-20')))).toBe(false);
  });
});

describe('set logging', () => {
  it('derives status from set slots: completed, partial, skipped, pending', () => {
    const session = makeSession('2026-12-16');
    const task = taskByName(session, '保加利亚分腿蹲');
    const log = emptyLog(task.id);
    expect(totalSets(task, log)).toBe(4); // 2 sets per side
    log.sets.push(makeSet({ skipped: true }));
    updateSetStatus(task, log);
    expect(log.status).toBe('in-progress');
    log.sets.push(makeSet(), makeSet());
    updateSetStatus(task, log);
    expect(log.status).toBe('partial');
    log.sets.push(makeSet());
    updateSetStatus(task, log);
    expect(log.status).toBe('partial'); // all slots used, one skipped: never "completed"
    log.sets.splice(0, 1, makeSet());
    updateSetStatus(task, log);
    expect(log.status).toBe('completed');
  });

  it('marks a task skipped when every set slot was skipped, and pending when emptied', () => {
    const session = makeSession('2026-12-14');
    const task = taskByName(session, '高位下拉');
    const log = emptyLog(task.id);
    log.sets.push(makeSet({ skipped: true }), makeSet({ skipped: true }), makeSet({ skipped: true }));
    updateSetStatus(task, log);
    expect(log.status).toBe('skipped');
    log.sets.length = 0;
    updateSetStatus(task, log);
    expect(log.status).toBe('pending');
  });

  it('detects recorded performance of any kind', () => {
    const log = emptyLog('t');
    expect(hasRecordedPerformance(log)).toBe(false);
    expect(hasRecordedPerformance({ ...log, sets: [makeSet()] })).toBe(true);
    expect(hasRecordedPerformance({ ...log, shooting: { made: 0, attempted: 1, events: [{ made: 0, attempted: 1, side: 'both' }], protocol: '' } })).toBe(true);
    expect(hasRecordedPerformance({ ...log, handling: { seconds: 0, leftSeconds: 0, rightSeconds: 0, errors: 0, difficulty: 3, standardizedSeconds: null, protocol: '' } })).toBe(false);
  });
});

describe('overloadSuggestion', () => {
  const sessionWith = (date: string, rir: number) => {
    const session = makeSession(date);
    const task = taskByName(session, '上斜哑铃卧推');
    Object.assign(session.tasks[task.id], { status: 'completed', sets: [1, 2, 3].map(() => makeSet({ weightKg: 20, reps: 12, rir })) });
    return { session, task };
  };

  it('needs two comparable successful sessions with RIR >= 2', () => {
    const a = sessionWith('2026-12-07', 2);
    const b = sessionWith('2026-12-14', 3);
    expect(overloadSuggestion([a.session], a.task, 2.5)).toBeNull();
    expect(overloadSuggestion([a.session, b.session], a.task, 2.5)).toBeCloseTo(20.5, 6);
  });

  it('returns nothing when any set was below RIR 2', () => {
    const a = sessionWith('2026-12-07', 2);
    const b = sessionWith('2026-12-14', 1);
    expect(overloadSuggestion([a.session, b.session], a.task, 2.5)).toBeNull();
  });

  it('compares only equal prescriptions, so a light Monday squat neither blocks nor feeds a heavy one', () => {
    const squat = (date: string, reps: number, weightKg: number) => {
      const session = makeSession(date);
      const task = taskByName(session, '杠铃深蹲');
      Object.assign(session.tasks[task.id], { status: 'completed', sets: [1, 2, 3].map(() => makeSet({ weightKg, reps, rir: 3 })) });
      return { session, task };
    };
    const heavy1 = squat('2026-12-09', 6, 80);
    const light = squat('2026-12-14', 5, 60);
    const heavy2 = squat('2026-12-16', 6, 80);
    const all = [heavy1.session, light.session, heavy2.session];
    expect(overloadSuggestion(all, heavy2.task, 2.5)).toBeCloseTo(82, 6);
    expect(overloadSuggestion(all, light.task, 2.5)).toBeNull();
    const next = makeSession('2026-12-21');
    expect(previousPerformance([...all, next], next, taskByName(next, '杠铃深蹲'))?.session.date).toBe('2026-12-14');
  });
});
