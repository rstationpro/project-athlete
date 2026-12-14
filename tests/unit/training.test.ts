import { describe, expect, it } from 'vitest';
import { exercises, program } from '../../src/data/program';
import { defaultSettings } from '../../src/db/repository';
import {
  adaptTemplate,
  adherent,
  allTasks,
  emptyLog,
  fullyComplete,
  overloadSuggestion,
  progress,
  totalSets,
  updateSetStatus,
} from '../../src/domain/training';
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
});

describe('completion and adherence', () => {
  it('requires every required task actually completed for full completion', () => {
    const session = completeTasks(makeSession('2026-12-14'));
    expect(fullyComplete(session)).toBe(true);
    expect(adherent(session)).toBe(true);
    expect(progress(session.snapshot, session)).toEqual({ done: 14, total: 14, percent: 100 });
  });

  it('counts a safety skip toward adherence but not completion', () => {
    const session = completeTasks(makeSession('2026-12-14'));
    safetySkip(session, taskByName(session, '高位下拉').id);
    expect(fullyComplete(session)).toBe(false);
    expect(adherent(session)).toBe(true);
    expect(progress(session.snapshot, session).done).toBe(13);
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
  it('derives set status from non-skipped sets, doubling per-side tasks', () => {
    const session = makeSession('2026-12-16');
    const task = taskByName(session, '保加利亚分腿蹲');
    const log = emptyLog(task.id);
    expect(totalSets(task, log)).toBe(4);
    log.sets.push(makeSet({ skipped: true }));
    updateSetStatus(task, log);
    expect(log.status).toBe('in-progress');
    log.sets.push(makeSet(), makeSet(), makeSet());
    updateSetStatus(task, log);
    expect(log.status).toBe('partial');
    log.sets.push(makeSet());
    updateSetStatus(task, log);
    expect(log.status).toBe('completed');
  });
});

describe('overloadSuggestion', () => {
  const sessionWith = (date: string, rir: number) => {
    const session = makeSession(date);
    const task = taskByName(session, '平板哑铃卧推');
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
});
