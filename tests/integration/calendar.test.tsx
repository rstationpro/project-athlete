import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider } from '../../src/app/context';
import { WeeklyCalendar } from '../../src/components/WeeklyCalendar';
import { repository } from '../../src/db/repository';

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-14T17:00:00.000Z')); // Monday
  await repository.clearAll();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('weekly calendar', () => {
  it('reads each day from the plan and overrides, not from weekday parity', async () => {
    await repository.reschedule('2026-12-15', '2026-12-20'); // Tuesday basketball moved to Sunday
    render(
      <DataProvider>
        <WeeklyCalendar date="2026-12-14" onSelect={() => undefined} />
      </DataProvider>,
    );
    expect(await screen.findByRole('button', { name: '2026-12-20 周日 待训练' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2026-12-15 周二 无训练' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2026-12-16 周三 待训练' })).toBeInTheDocument();
  });
});
