// Pure view-model functions for the 数据 tab. All values are canonical (kg, cm, seconds);
// unit conversion happens at the display boundary.
import { exercises } from '../data/program';
import type { BodyMeasurement, WorkoutSession } from '../types/schema';
import { aggregate, filterDates, shootingPercentage, weeklyWeight } from './analytics';
import { addDays, daysBetween, weekStart } from './time';
import { allTasks } from './training';

export type Range = '4w' | '12w' | 'all';
export const RANGE_LABELS: Record<Range, string> = { '4w': '最近 4 周', '12w': '最近 12 周', all: '全部' };
const MAX_WEEKS = 104;

/** Monday week starts, oldest first, ending with the current week. */
export function rangeWeeks(range: Range, today: string, earliest: string | null): string[] {
  const end = weekStart(today);
  let count = range === '4w' ? 4 : range === '12w' ? 12 : 1;
  if (range === 'all' && earliest && earliest < end) count = Math.floor(daysBetween(weekStart(earliest), end) / 7) + 1;
  count = Math.min(Math.max(count, 1), MAX_WEEKS);
  return Array.from({ length: count }, (_, i) => addDays(end, (i - count + 1) * 7));
}

export function earliestDate(sessions: WorkoutSession[], measurements: BodyMeasurement[]): string | null {
  const dates = [...sessions.map((s) => s.date), ...measurements.map((m) => m.date)].sort();
  return dates[0] ?? null;
}

export interface WeekPoint {
  week: string;
  label: string;
  minutes: number;
  sessions: number;
  adherent: number;
  tasks: number;
  volumeKg: number;
  strengthSets: number;
  made: number;
  attempted: number;
  percentage: number | null;
  handlingMinutes: number;
  weakMinutes: number;
  errors: number;
  jumps: number;
  /** Weekly average body weight; null unless the week has at least 3 weigh-ins. */
  weightKg: number | null;
  weighIns: number;
}

const shortLabel = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function weeklyPoints(weeks: string[], sessions: WorkoutSession[], measurements: BodyMeasurement[]): WeekPoint[] {
  const weights = new Map(weeklyWeight(measurements).map((w) => [w.date, w]));
  return weeks.map((week) => {
    const inWeek = filterDates(sessions, week, addDays(week, 6));
    const stats = aggregate(inWeek);
    const strengthSets = inWeek.reduce(
      (n, s) =>
        n +
        allTasks(s.snapshot).reduce((m, t) => {
          const log = s.tasks[t.id];
          if (!log || exercises[log.replacementId || t.exerciseId].kind !== 'strength') return m;
          return m + log.sets.filter((x) => !x.skipped).length;
        }, 0),
      0,
    );
    const weight = weights.get(week);
    return {
      week,
      label: shortLabel(week),
      minutes: Math.round(stats.seconds / 60),
      sessions: inWeek.length,
      adherent: stats.completed,
      tasks: stats.tasks,
      volumeKg: round1(stats.volume),
      strengthSets,
      made: stats.made,
      attempted: stats.attempted,
      percentage: stats.percentage === null ? null : round1(stats.percentage),
      handlingMinutes: round1(stats.handlingSeconds / 60),
      weakMinutes: round1(stats.weakSeconds / 60),
      errors: stats.errors,
      jumps: stats.jumps,
      weightKg: weight?.value ?? null,
      weighIns: weight?.count ?? 0,
    };
  });
}

export interface ShootingRow {
  drill: string;
  protocol: string;
  made: number;
  attempted: number;
  percentage: number | null;
}

/** Shooting grouped by drill and protocol: percentages are only comparable within the same row. */
export function shootingByDrill(sessions: WorkoutSession[]): ShootingRow[] {
  const rows = new Map<string, ShootingRow>();
  for (const s of sessions) {
    for (const t of allTasks(s.snapshot)) {
      const shooting = s.tasks[t.id]?.shooting;
      if (!shooting?.attempted) continue;
      const drill = exercises[s.tasks[t.id].replacementId || t.exerciseId].name;
      const protocol = shooting.protocol.trim();
      const key = `${drill}|${protocol}`;
      const row = rows.get(key) ?? { drill, protocol, made: 0, attempted: 0, percentage: null };
      row.made += shooting.made;
      row.attempted += shooting.attempted;
      rows.set(key, row);
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, percentage: round1(shootingPercentage(r.made, r.attempted) ?? 0) }))
    .sort((a, b) => b.attempted - a.attempted || a.drill.localeCompare(b.drill));
}

export const MEASUREMENT_FIELDS = [
  { field: 'weightKg', label: '体重', kind: 'weight' },
  { field: 'waistCm', label: '腰围', kind: 'girth' },
  { field: 'chestCm', label: '胸围', kind: 'girth' },
  { field: 'armCm', label: '臂围', kind: 'girth' },
  { field: 'shoulderCm', label: '肩宽', kind: 'girth' },
  { field: 'thighCm', label: '大腿围', kind: 'girth' },
  { field: 'bodyFat', label: '体脂率', kind: 'percent' },
  { field: 'standingJumpCm', label: '原地纵跳', kind: 'jump' },
  { field: 'approachJumpCm', label: '助跑弹跳', kind: 'jump' },
  { field: 'broadJumpCm', label: '立定跳远', kind: 'jump' },
  { field: 'sprintSeconds', label: '冲刺时间', kind: 'seconds' },
] as const;
export type MeasurementField = (typeof MEASUREMENT_FIELDS)[number]['field'];
export type MeasurementKind = (typeof MEASUREMENT_FIELDS)[number]['kind'];

export interface LatestValue {
  field: MeasurementField;
  label: string;
  kind: MeasurementKind;
  value: number;
  date: string;
  protocol: string;
}

/** Most recent recorded value per field (later date wins; same date, later entry wins). */
export function latestValues(measurements: BodyMeasurement[]): LatestValue[] {
  const ordered = [...measurements].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const result: LatestValue[] = [];
  for (const { field, label, kind } of MEASUREMENT_FIELDS) {
    const last = ordered.filter((m) => m[field] !== null).at(-1);
    if (last) result.push({ field, label, kind, value: last[field]!, date: last.date, protocol: last.protocol });
  }
  return result;
}
