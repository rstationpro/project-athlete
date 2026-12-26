// Pure plan resolution and plan-edit helpers. The repository and the UI share these so they cannot drift.
import { elasticDay, exercises, homeMondaySwaps, homeSwaps, REVISED_DAYS, type ElasticStage } from '../data/program';
import type { DailyWorkoutTemplate, ExerciseTask, ScheduleOverride, TrainingCycle, TrainingPlanVersion, UserSettings, WorkoutSession } from '../types/schema';
import { addDays, cycleWeek, dayIndex } from './time';
import { allTasks, highImpact, readinessWarning, taskDone } from './training';

export interface PlanDay {
  cycle: TrainingCycle | undefined;
  plan: TrainingPlanVersion;
  /** null means no training that day (moved away). */
  template: DailyWorkoutTemplate | null;
  plannedDate: string;
  week: number;
  override: ScheduleOverride | undefined;
}

/** What is planned on a date: the cycle containing it, that cycle's plan version, and any date override. */
export function resolvePlanDay(
  date: string,
  cycles: TrainingCycle[],
  versions: TrainingPlanVersion[],
  overrides: ScheduleOverride[],
): PlanDay {
  const sortedCycles = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const sortedVersions = [...versions].sort((a, b) => a.version - b.version);
  const cycle = sortedCycles.filter((c) => c.startDate <= date).at(-1) ?? sortedCycles[0];
  const plan = sortedVersions.find((v) => v.id === cycle?.planVersionId) ?? sortedVersions.at(-1)!;
  const override = overrides.find((o) => o.id === date);
  return {
    cycle,
    plan,
    template: override ? override.template : plan.days[dayIndex(date)],
    plannedDate: override?.originalDate ?? date,
    week: cycle ? cycleWeek(cycle.startDate, date) : 1,
    override,
  };
}

export type TrainingLocation = 'school' | 'home';

/** Where strength training happens on a date: a choice for that day wins over the home period. */
export function trainingLocation(date: string, settings: Pick<UserSettings, 'homeStart' | 'homeEnd' | 'locationByDate'>): TrainingLocation {
  const chosen = settings.locationByDate?.[date];
  if (chosen) return chosen;
  return settings.homeStart && settings.homeEnd && settings.homeStart <= date && date <= settings.homeEnd ? 'home' : 'school';
}

/** The home version of a gym day: same sets and reps, other equipment. Basketball and recovery days are unchanged. */
export function templateFor(template: DailyWorkoutTemplate, location: TrainingLocation): DailyWorkoutTemplate {
  if (location === 'school' || template.type !== 'gym') return template;
  const swaps = template.day === 0 ? { ...homeSwaps, ...homeMondaySwaps } : homeSwaps;
  return {
    ...template,
    location: '家里',
    missions: template.missions.map((m) => ({ ...m, tasks: m.tasks.map((t) => ({ ...t, exerciseId: swaps[t.exerciseId] ?? t.exerciseId })) })),
  };
}

export const isElastic = (template: Pick<DailyWorkoutTemplate, 'id'>) => template.id.startsWith('elastic-');

/** True when the basketball day on this date was switched to its elastic version. */
export const elasticChosen = (date: string, template: DailyWorkoutTemplate | null, settings: Pick<UserSettings, 'elasticDates'>) =>
  template?.type === 'basketball' && [1, 3, 5].includes(template.day) && !!settings.elasticDates?.includes(date);

/** Completed elastic days needed before stage 2 and stage 3. */
const STAGE_STARTS = [2, 5];

/** An elastic day counts toward the next stage only when all its explosive work was done, steady and without joint or ankle complaints. */
function countsTowardStage(session: WorkoutSession): boolean {
  return (
    session.status === 'finished' &&
    !readinessWarning(session.readiness) &&
    allTasks(session.snapshot)
      .filter((task) => highImpact(task))
      .every((task) => {
        const log = session.tasks[task.id];
        return taskDone(log) && !log.safetyAdjusted && !log.replacementId && log.sets.every((set) => set.technique);
      })
  );
}

/** Tuesday and Saturday advance separately. `remaining` is how many more good days unlock the next stage (0 at the last one). */
export function elasticProgress(sessions: WorkoutSession[], day: number, date: string): { stage: ElasticStage; done: number; remaining: number } {
  const done = sessions.filter((s) => s.date < date && isElastic(s.snapshot) && s.snapshot.day === day && countsTowardStage(s)).length;
  const stage = (1 + STAGE_STARTS.filter((start) => done >= start).length) as ElasticStage;
  return { stage, done, remaining: stage === 3 ? 0 : STAGE_STARTS[stage - 1] - done };
}

/** What is trained on a date once the school/home and basketball/elastic choices are applied. */
export function chosenTemplate(date: string, template: DailyWorkoutTemplate, settings: UserSettings, sessions: WorkoutSession[]): DailyWorkoutTemplate {
  const location = trainingLocation(date, settings);
  if (!elasticChosen(date, template, settings)) return templateFor(template, location);
  return elasticDay(template.day as 1 | 3 | 5, elasticProgress(sessions, template.day, date).stage, location === 'home');
}

/** Revised default days that no saved plan version has contained yet. */
export const pendingRevisions = (versions: TrainingPlanVersion[]) =>
  REVISED_DAYS.filter(({ day, marker }) => !versions.some((v) => allTasks(v.days[day]).some((t) => t.exerciseId === marker)));

export const SKIP_REASON = '没有场地或天气太冷，已跳过';

export const cycleEnd = (cycle: Pick<TrainingCycle, 'startDate' | 'weeks'>) => addDays(cycle.startDate, cycle.weeks * 7 - 1);

export const overlaps = (a: Pick<TrainingCycle, 'startDate' | 'weeks'>, b: Pick<TrainingCycle, 'startDate' | 'weeks'>) =>
  a.startDate <= cycleEnd(b) && b.startDate <= cycleEnd(a);

const isSprint = (task: ExerciseTask) => exercises[task.exerciseId].name.includes('冲刺');

/** Which fields of a task the plan editor may change. Dose text is regenerated only for these. */
export function editableFields(task: ExerciseTask) {
  const kind = exercises[task.exerciseId].kind;
  if (kind === 'strength') return { sets: true, reps: true, rest: true };
  if (kind === 'jump' && !isSprint(task)) return { sets: true, reps: false, rest: true };
  if (kind === 'timed' && task.sets > 1) return { sets: true, reps: false, rest: true };
  return { sets: false, reps: false, rest: false };
}

export function doseFor(task: ExerciseTask): string {
  const kind = exercises[task.exerciseId].kind;
  const side = task.perSide ? '每侧 ' : '';
  if (kind === 'timed') return `${side}${task.sets} × ${task.seconds} 秒`;
  const reps = task.repsMin === task.repsMax ? `${task.repsMin}` : `${task.repsMin}–${task.repsMax}`;
  return `${side}${task.sets} × ${reps}`;
}

export type TaskPatch = Partial<Pick<ExerciseTask, 'sets' | 'repsMin' | 'repsMax' | 'rest'>>;

/** Applies an edit to a task, regenerating its dose text when the prescription changed. */
export function editTask(task: ExerciseTask, patch: TaskPatch): ExerciseTask {
  const allowed = editableFields(task);
  const next = { ...task };
  if (allowed.sets && patch.sets !== undefined) next.sets = patch.sets;
  if (allowed.reps && patch.repsMin !== undefined) next.repsMin = patch.repsMin;
  if (allowed.reps && patch.repsMax !== undefined) next.repsMax = patch.repsMax;
  if (allowed.rest && patch.rest !== undefined) next.rest = patch.rest;
  const prescription = next.sets !== task.sets || next.repsMin !== task.repsMin || next.repsMax !== task.repsMax;
  if (prescription) next.dose = doseFor(next);
  return next;
}

export interface PlanChange {
  day: number;
  dayTitle: string;
  taskId: string;
  name: string;
  from: string;
  to: string;
}

export interface PlanDiff {
  removed: PlanChange[];
  /** Tasks present only in the new version (e.g. restoring an older version). Added jump tasks count as jump increases. */
  added: PlanChange[];
  /** More jump sets than before: added jump intensity, which must be confirmed explicitly. */
  jumpIncreases: PlanChange[];
  changed: PlanChange[];
}

const restText = (t: ExerciseTask) => (t.rest ? ` · 休息 ${t.rest} 秒` : '');

/** Tasks are matched by exercise (unique within a day), because task ids are positional and differ between seed revisions. */
export function planDiff(before: DailyWorkoutTemplate[], after: DailyWorkoutTemplate[]): PlanDiff {
  const diff: PlanDiff = { removed: [], added: [], jumpIncreases: [], changed: [] };
  before.forEach((day, index) => {
    const nextTasks = new Map(allTasks(after[index]).map((t) => [t.exerciseId, t]));
    for (const task of allTasks(day)) {
      const base = { day: index, dayTitle: day.title, taskId: task.id, name: exercises[task.exerciseId].name };
      const next = nextTasks.get(task.exerciseId);
      if (!next) {
        diff.removed.push({ ...base, from: task.dose, to: '移除' });
        continue;
      }
      const from = task.dose + restText(task);
      const to = next.dose + restText(next);
      if (from === to && next.sets === task.sets) continue;
      const change = { ...base, from, to };
      if (exercises[task.exerciseId].kind === 'jump' && next.sets > task.sets) diff.jumpIncreases.push(change);
      else diff.changed.push(change);
    }
    const previous = new Set(allTasks(day).map((t) => t.exerciseId));
    for (const task of allTasks(after[index]).filter((t) => !previous.has(t.exerciseId))) {
      const change = { day: index, dayTitle: after[index].title, taskId: task.id, name: exercises[task.exerciseId].name, from: '新增', to: task.dose + restText(task) };
      if (exercises[task.exerciseId].kind === 'jump') diff.jumpIncreases.push(change);
      else diff.added.push(change);
    }
  });
  return diff;
}

/** Removes one task; a mission left empty is dropped. */
export function removeTask(day: DailyWorkoutTemplate, taskId: string): DailyWorkoutTemplate {
  return {
    ...day,
    missions: day.missions
      .map((m) => ({ ...m, tasks: m.tasks.filter((t) => t.id !== taskId) }))
      .filter((m) => m.tasks.length > 0),
  };
}

export function updateTask(day: DailyWorkoutTemplate, taskId: string, patch: TaskPatch): DailyWorkoutTemplate {
  return { ...day, missions: day.missions.map((m) => ({ ...m, tasks: m.tasks.map((t) => (t.id === taskId ? editTask(t, patch) : t)) })) };
}
