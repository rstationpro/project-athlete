import { describe, expect, it } from 'vitest';
import {
  addDays,
  clockText,
  cycleWeek,
  dayIndex,
  daysBetween,
  displayWeek,
  elapsed,
  fromCm,
  fromKg,
  localDate,
  timerRemaining,
  toCm,
  toKg,
  weekStart,
} from '../../src/domain/time';
import { makeSession } from '../fixtures';

describe('calendar arithmetic', () => {
  it('adds days across month, year and US DST boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09'); // DST starts 2026-03-08 in America/New_York
    expect(addDays('2026-10-31', 2)).toBe('2026-11-02'); // DST ends 2026-11-01
  });

  it('uses Monday-based day indices and week starts', () => {
    expect(dayIndex('2026-12-14')).toBe(0); // Monday
    expect(dayIndex('2026-12-20')).toBe(6); // Sunday
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(weekStart('2026-03-08')).toBe('2026-03-02');
  });

  it('counts days and cycle weeks', () => {
    expect(daysBetween('2026-03-01', '2026-03-15')).toBe(14);
    expect(cycleWeek('2026-12-14', '2026-12-14')).toBe(1);
    expect(cycleWeek('2026-12-14', '2026-12-21')).toBe(2);
  });

  it('builds a display week from the chosen week start', () => {
    expect(displayWeek('2026-12-16')[0]).toBe('2026-12-14');
    expect(displayWeek('2026-12-16', 'sunday')[0]).toBe('2026-12-13');
    expect(displayWeek('2026-12-13', 'sunday')[0]).toBe('2026-12-13');
  });

  it('derives the local calendar date from the configured timezone', () => {
    const instant = new Date('2026-12-14T03:00:00Z');
    expect(localDate(instant, 'America/New_York')).toBe('2026-12-13');
    expect(localDate(instant, 'Asia/Shanghai')).toBe('2026-12-14');
  });
});

describe('timers', () => {
  const base = Date.parse('2026-12-14T12:00:00Z');

  it('computes remaining time from timestamps, not ticks', () => {
    const running = { kind: 'rest' as const, taskId: 't', endAt: new Date(base + 90_000).toISOString(), remainingMs: 90_000, durationMs: 90_000, side: 'both' as const, notified: false };
    expect(timerRemaining(running, base + 30_000)).toBe(60_000);
    expect(timerRemaining(running, base + 120_000)).toBe(0);
    expect(timerRemaining({ ...running, endAt: null, remainingMs: 42_000 }, base)).toBe(42_000);
    expect(timerRemaining(null, base)).toBe(0);
  });

  it('adds the live segment to accumulated session time', () => {
    const session = makeSession('2026-12-14', { activeMs: 60_000, activeSince: new Date(base).toISOString() });
    expect(elapsed(session, base + 5_000)).toBe(65_000);
    expect(elapsed({ ...session, activeSince: null }, base + 5_000)).toBe(60_000);
  });

  it('formats clock text, rounding partial seconds up', () => {
    expect(clockText(0)).toBe('00:00');
    expect(clockText(61_001)).toBe('01:02');
  });
});

describe('unit conversion at display boundaries', () => {
  it('round-trips weight and distance', () => {
    expect(toKg(fromKg(20, 'lb'), 'lb')).toBeCloseTo(20, 10);
    expect(fromKg(0.45359237, 'lb')).toBeCloseTo(1, 10);
    expect(fromKg(20, 'kg')).toBe(20);
    expect(toCm(fromCm(50, 'in'), 'in')).toBeCloseTo(50, 10);
    expect(fromCm(250, 'm')).toBe(2.5);
  });
});
