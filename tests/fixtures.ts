// Synthetic fixtures only. Never put real personal records here.
import { exercises, program } from '../src/data/program';
import { allTasks, emptyLog } from '../src/domain/training';
import { dayIndex } from '../src/domain/time';
import type { ExerciseLog, ExerciseTask, SetLog, WorkoutSession } from '../src/types/schema';

export const STAMP = '2026-12-01T12:00:00.000Z';

let counter = 0;
const nextId = (prefix: string): string => `${prefix}-${++counter}`;

export function makeSession(date: string, overrides: Partial<WorkoutSession> = {}): WorkoutSession {
  const snapshot = structuredClone(program[dayIndex(date)]);
  const tasks: Record<string, ExerciseLog> = {};
  for (const task of allTasks(snapshot)) tasks[task.id] = emptyLog(task.id);
  return {
    id: nextId('session'),
    date,
    plannedDate: date,
    cycleId: 'cycle-1',
    planVersionId: 'plan-v3-1',
    snapshot,
    status: 'finished',
    tasks,
    readiness: null,
    activeMs: 0,
    activeSince: null,
    currentTask: 0,
    timer: null,
    adjustments: [],
    timeBudget: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

/** Marks every task (or those matching the filter) completed. Mutates and returns the session. */
export function completeTasks(
  session: WorkoutSession,
  filter: (task: ExerciseTask) => boolean = () => true,
): WorkoutSession {
  for (const task of allTasks(session.snapshot)) {
    if (filter(task)) session.tasks[task.id].status = 'completed';
  }
  return session;
}

export function safetySkip(session: WorkoutSession, taskId: string): WorkoutSession {
  Object.assign(session.tasks[taskId], { status: 'skipped', safetyAdjusted: true, reason: '脚踝不适' });
  return session;
}

export function taskByName(session: WorkoutSession, name: string): ExerciseTask {
  const task = allTasks(session.snapshot).find((t) => exercises[t.exerciseId].name === name);
  if (!task) throw new Error(`fixture: no task named ${name}`);
  return task;
}

export function makeSet(partial: Partial<SetLog> = {}): SetLog {
  return {
    id: nextId('set'),
    weightKg: 20,
    reps: 12,
    rir: 2,
    side: 'both',
    skipped: false,
    technique: true,
    createdAt: STAMP,
    ...partial,
  };
}
