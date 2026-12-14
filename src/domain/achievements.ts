// Pure view-model functions for the 成就 page. No UI, no persistence.
import type { Achievement, PersonalRecord, ScheduleOverride, UserSettings, WorkoutSession, XPTransaction } from '../types/schema';
import { addDays, dayIndex, fromCm, fromKg, localDate, rounded, weekStart } from './time';
import { adherent, fullyComplete } from './training';

/** Same rest-day rule as `streaks`: an override decides, otherwise Sunday is optional recovery. */
export function isRestDay(date: string, overrides: ScheduleOverride[]): boolean {
  const override = overrides.find((o) => o.id === date);
  return override ? override.template === null || override.template.type === 'recovery' : dayIndex(date) === 6;
}

export interface AdherenceSummary {
  /** Training days that are over (before today), plus today once it is adherent. */
  due: number;
  completed: number;
  /** Adherent only through explicit safety/recovery/time adjustments. */
  adjusted: number;
  missed: number;
  /** Percentage of due days that were adherent, or null when nothing is due yet. */
  rate: number | null;
  weekDone: number;
  weekTotal: number;
}

export function adherenceSummary(
  sessions: WorkoutSession[],
  overrides: ScheduleOverride[],
  start: string,
  today: string,
): AdherenceSummary {
  let due = 0;
  let completed = 0;
  let adjusted = 0;
  let missed = 0;
  for (let date = start; date <= today; date = addDays(date, 1)) {
    if (isRestDay(date, overrides)) continue;
    const session = sessions.find((s) => s.date === date);
    const ok = !!session && adherent(session);
    if (date === today && !ok) continue; // today is still open
    due++;
    if (!session || !ok) missed++;
    else if (fullyComplete(session)) completed++;
    else adjusted++;
  }
  // Matches the weekly-bonus rule: Monday–Saturday planned dates, adherent, not in the future.
  const monday = weekStart(today);
  const weekDays = Array.from({ length: 6 }, (_, i) => addDays(monday, i));
  const weekDone = weekDays.filter((d) => sessions.some((s) => s.plannedDate === d && s.date <= today && adherent(s))).length;
  return { due, completed, adjusted, missed, rate: due ? Math.round(((completed + adjusted) / due) * 100) : null, weekDone, weekTotal: 6 };
}

export type RewardKind = 'mission' | 'daily' | 'weekly' | 'other';
export interface LedgerEntry {
  id: string;
  delta: number;
  kind: RewardKind;
  label: string;
  date: string;
  createdAt: string;
}

const KINDS: readonly RewardKind[] = ['mission', 'daily', 'weekly'];

/** Newest first. Reversals are labelled with the reward they correct, since their own reason is generic. */
export function ledgerHistory(ledger: XPTransaction[], timezone: string): LedgerEntry[] {
  const original = new Map<string, string>();
  for (const tx of [...ledger].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (tx.delta > 0 && !original.has(tx.rewardKey)) original.set(tx.rewardKey, tx.reason);
  }
  return [...ledger]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.delta - b.delta)
    .map((tx) => {
      const prefix = tx.rewardKey.split(':')[0] as RewardKind;
      const kind = KINDS.includes(prefix) ? prefix : 'other';
      const label = tx.delta < 0 ? `${original.get(tx.rewardKey) ?? tx.reason} · 撤销校正` : tx.reason;
      return { id: tx.id, delta: tx.delta, kind, label, date: localDate(new Date(tx.createdAt), timezone), createdAt: tx.createdAt };
    });
}

export interface RecordRow {
  key: string;
  label: string;
  value: number;
  previous: number | null;
  unit: string;
  date: string;
  protocol: string;
  improvements: number;
}

function displayValue(value: number, unit: string, settings: Pick<UserSettings, 'weightUnit' | 'distanceUnit'>) {
  if (unit === 'kg') return { value: rounded(fromKg(value, settings.weightUnit)), unit: settings.weightUnit };
  if (unit === 'cm') return { value: rounded(fromCm(value, settings.distanceUnit), 2), unit: settings.distanceUnit };
  return { value: rounded(value), unit };
}

// Strength records use the exercise's loading convention as their protocol.
const LOADING_LABELS: Record<string, string> = {
  'single-dumbbell': '单只哑铃重量',
  total: '器械或杠铃总重量',
  bodyweight: '自重',
  none: '无负重',
};

export const protocolLabel = (protocol: string) => LOADING_LABELS[protocol] ?? protocol;

/** Current best per comparable key (exercise + loading/protocol), newest first, in display units. */
export function currentRecords(records: PersonalRecord[], settings: Pick<UserSettings, 'weightUnit' | 'distanceUnit'>): RecordRow[] {
  const byKey = new Map<string, PersonalRecord[]>();
  for (const record of records) byKey.set(record.key, [...(byKey.get(record.key) ?? []), record]);
  const rows: RecordRow[] = [];
  for (const [key, list] of byKey) {
    const best = list.reduce((a, b) => (b.direction === 'higher' ? (b.value > a.value ? b : a) : b.value < a.value ? b : a));
    const shown = displayValue(best.value, best.unit, settings);
    rows.push({
      key,
      label: best.label,
      value: shown.value,
      unit: shown.unit,
      previous: best.previous === null ? null : displayValue(best.previous, best.unit, settings).value,
      date: best.date,
      protocol: protocolLabel(best.protocol),
      improvements: list.filter((r) => r.previous !== null).length,
    });
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || a.label.localeCompare(b.label));
}

/** Definition order of `achievementState` (the database returns them sorted by id). */
export const ACHIEVEMENT_ORDER = ['first', 'week', 'four', 'air', 'handle', 'weak', 'strong', 'three', 'hundred', 'cycle'] as const;

export function orderedAchievements(achievements: Achievement[]): Achievement[] {
  const rank = (id: string) => {
    const index = (ACHIEVEMENT_ORDER as readonly string[]).indexOf(id);
    return index === -1 ? ACHIEVEMENT_ORDER.length : index;
  };
  return [...achievements].sort((a, b) => rank(a.id) - rank(b.id));
}
