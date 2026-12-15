import { describe, expect, it } from 'vitest';
import {
  addDays,
  cycleWeek,
  dayIndex,
  daysBetween,
  displayWeek,
  durationText,
  fromCm,
  fromKg,
  localDate,
  toCm,
  toKg,
  weekStart,
} from '../../src/domain/time';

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

describe('planned durations', () => {
  it('reads as plain text, never as a clock', () => {
    expect(durationText(60)).toBe('60 秒');
    expect(durationText(90)).toBe('90 秒');
    expect(durationText(300)).toBe('5 分钟');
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
