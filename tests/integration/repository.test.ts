import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { elasticDay, exercises, program } from '../../src/data/program';
import { AthleteDB } from '../../src/db/database';
import { LocalRepository } from '../../src/db/repository';
import { streaks } from '../../src/domain/gamification';
import { addDays } from '../../src/domain/time';
import { adaptTemplate, allTasks } from '../../src/domain/training';
import type { ReadinessCheck, WorkoutSession } from '../../src/types/schema';

const READY: ReadinessCheck = { energy: 3, sleep: 3, soreness: 1, fatigue: 1, jointPain: false, ankle: 'good', notes: '' };
const MONDAY = '2026-12-14';
const TUESDAY = '2026-12-15';
const START = '2026-12-14T17:00:00Z';

const freezeAt = (iso: string) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
};

async function freshRepository(): Promise<LocalRepository> {
  const repository = new LocalRepository(new AthleteDB(`test-${crypto.randomUUID()}`));
  await repository.initialize();
  return repository;
}

const taskNamed = (session: WorkoutSession, name: string) =>
  allTasks(session.snapshot).find((t) => exercises[t.exerciseId].name === name)!;
const netXP = async (repository: LocalRepository) =>
  (await repository.database.xp.toArray()).reduce((n, t) => n + t.delta, 0);

beforeEach(() => freezeAt(START)); // Monday, midday in America/New_York
afterEach(() => vi.useRealTimers());

describe('initialization', () => {
  it('seeds settings, plan v1 and one 12-week cycle exactly once', async () => {
    const repository = await freshRepository();
    await repository.initialize();
    const d = repository.database;
    expect([await d.settings.count(), await d.planVersions.count(), await d.cycles.count()]).toEqual([1, 1, 1]);
    expect((await d.cycles.toArray())[0]).toMatchObject({ startDate: MONDAY, weeks: 12 });
    expect(await d.sessions.count()).toBe(0);
    expect(await d.xp.count()).toBe(0);
  });
});

describe('sessions', () => {
  it('refuses to start future sessions and reuses an existing session for a date', async () => {
    const repository = await freshRepository();
    await expect(repository.startSession(TUESDAY, READY)).rejects.toThrow('未来训练');
    const first = await repository.startSession(MONDAY, READY);
    expect(await repository.startSession(MONDAY, READY)).toBe(first);
    expect(await repository.database.sessions.count()).toBe(1);
  });

  it('applies the jump cap on a basketball day and records the adjustment', async () => {
    freezeAt('2026-12-15T17:00:00Z');
    const repository = await freshRepository();
    const session = (await repository.database.sessions.get(await repository.startSession(TUESDAY, READY)))!;
    expect(session.adjustments.some((a) => a.includes('跳跃初始保护'))).toBe(true);
    expect(taskNamed(session, '原地纵跳').sets).toBe(2);
    expect(allTasks(program[1]).find((t) => t.id === taskNamed(session, '原地纵跳').id)?.sets).toBe(3);
  });

  it('awards mission XP in the same transaction and reverses it on undo', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const session = (await repository.database.sessions.get(id))!;
    for (const task of session.snapshot.missions[0].tasks) await repository.setTaskStatus(id, task.id, 'completed');
    expect(await netXP(repository)).toBe(30);

    await repository.setTaskStatus(id, session.snapshot.missions[0].tasks[0].id, 'pending');
    const deltas = (await repository.database.xp.toArray()).map((t) => t.delta).sort((a, b) => a - b);
    expect(deltas).toEqual([-30, 30]);
    await repository.reconcile();
    expect(await repository.database.xp.count()).toBe(2);
  });

  it('rolls back a refused mutation without partial writes', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const before = (await repository.database.sessions.get(id))!;
    const strength = taskNamed(before, '高位下拉');
    await expect(repository.setTaskStatus(id, strength.id, 'completed')).rejects.toThrow('专项训练界面');
    const after = (await repository.database.sessions.get(id))!;
    expect(after.tasks[strength.id].status).toBe('pending');
    expect(after.updatedAt).toBe(before.updatedAt);
    expect(await repository.database.xp.count()).toBe(0);
  });

  it('completes a strength task only after all planned sets and starts no timer', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const task = taskNamed((await repository.database.sessions.get(id))!, '高位下拉');
    const set = { weightKg: 40, reps: 10, rir: 2, side: 'both' as const, technique: true, skipped: false };
    for (let i = 0; i < 3; i++) await repository.addSet(id, task.id, set);
    const session = (await repository.database.sessions.get(id))!;
    expect(session.tasks[task.id].status).toBe('completed');
    expect(session).toMatchObject({ timer: null, activeSince: null, activeMs: 0 });
    await expect(repository.addSet(id, task.id, set)).rejects.toThrow('已完成全部计划组数');
  });

  it('keeps a safety skip adherent but without mission or daily XP for that work', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const skipped = taskNamed((await repository.database.sessions.get(id))!, '高位下拉');
    await repository.mutate(id, (s) => {
      for (const task of allTasks(s.snapshot)) s.tasks[task.id].status = 'completed';
    });
    expect(await netXP(repository)).toBe(220);

    await repository.setTaskStatus(id, skipped.id, 'skipped', '肩部不适', true);
    await repository.finish(id);
    expect(await netXP(repository)).toBe(70); // warmup 30 + core 40
    const first = await repository.database.achievements.get('first');
    expect(first?.unlockedAt).not.toBeNull(); // adherent via safety adjustment
  });
});

describe('logging without timers', () => {
  it('logs all remaining sets at once, alternating sides and keeping sets already logged', async () => {
    const repository = await freshRepository();
    const isSided = (t: ReturnType<typeof allTasks>[number]) => t.perSide && exercises[t.exerciseId].kind === 'strength';
    const day = program.findIndex((d) => allTasks(d).some(isSided));
    const date = addDays(MONDAY, day);
    vi.setSystemTime(new Date(`${date}T17:00:00Z`));
    const id = await repository.startSession(date, READY);
    const tasks = allTasks((await repository.database.sessions.get(id))!.snapshot).filter((t) => exercises[t.exerciseId].kind === 'strength');
    const both = tasks.find((t) => !t.perSide)!;
    const sided = tasks.find(isSided)!;
    const values = { weightKg: 20, reps: 8, rir: null, technique: true };
    await repository.addSet(id, both.id, { weightKg: 18, reps: 10, rir: 2, side: 'both', technique: true, skipped: false });
    await repository.addRemainingSets(id, both.id, values);
    await repository.addRemainingSets(id, sided.id, values);
    const session = (await repository.database.sessions.get(id))!;
    expect(session.tasks[both.id].sets.map((s) => s.weightKg)).toEqual([18, ...Array(both.sets - 1).fill(20)]);
    expect(session.tasks[both.id].status).toBe('completed');
    expect(session.tasks[sided.id].sets.map((s) => s.side)).toEqual(Array(sided.sets).fill(['left', 'right']).flat());
    await expect(repository.addRemainingSets(id, both.id, values)).rejects.toThrow('已完成全部计划组数');
  });

  it('never lowers ball-handling time that an earlier version recorded', async () => {
    vi.setSystemTime(new Date(Date.parse(START) + 86_400_000));
    const repository = await freshRepository();
    const id = await repository.startSession(TUESDAY, READY);
    const drill = taskNamed((await repository.database.sessions.get(id))!, '左右手低位大力运球');
    await repository.updateLog(id, drill.id, (l) => {
      l.handling = { seconds: 100, leftSeconds: 90, rightSeconds: 10, errors: 1, difficulty: 3, standardizedSeconds: null, protocol: '' };
    });
    await repository.completeHandling(id, drill.id);
    const log = (await repository.database.sessions.get(id))!.tasks[drill.id];
    expect(log).toMatchObject({ status: 'completed', handling: { seconds: 150, leftSeconds: 90, rightSeconds: 60, errors: 1 } });
  });

  it('credits a past day logged afterwards to that day and marks it as 补记', async () => {
    const repository = await freshRepository();
    vi.setSystemTime(new Date(Date.parse(START) + 86_400_000));
    const id = await repository.startSession(MONDAY, null);
    await repository.mutate(id, (s) => {
      for (const task of allTasks(s.snapshot)) s.tasks[task.id].status = 'completed';
    });
    await repository.finish(id);
    const session = (await repository.database.sessions.get(id))!;
    expect(session).toMatchObject({ date: MONDAY, plannedDate: MONDAY, readiness: null, status: 'finished' });
    expect(session.adjustments).toContain('补记：训练后补充的记录');
    expect(await netXP(repository)).toBe(220);
    const cycle = (await repository.database.cycles.toArray())[0];
    expect(streaks([session], TUESDAY, cycle.startDate).current).toBe(1);
  });
});

describe('set slots and undo protection', () => {
  const set = { weightKg: 40, reps: 10, rir: 2, side: 'both' as const, technique: true };

  it('lets a skipped set use up its slot without counting as completion', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const task = taskNamed((await repository.database.sessions.get(id))!, '高位下拉');
    await repository.addSet(id, task.id, { ...set, skipped: false });
    await repository.addSet(id, task.id, { ...set, skipped: true });
    await repository.addSet(id, task.id, { ...set, skipped: false });
    await expect(repository.addSet(id, task.id, { ...set, skipped: true })).rejects.toThrow('已完成全部计划组数');
    const log = (await repository.database.sessions.get(id))!.tasks[task.id];
    expect(log.sets).toHaveLength(3);
    expect(log.status).toBe('partial');
  });

  it('refuses to reset a task that has recorded performance, keeping its data', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const task = taskNamed((await repository.database.sessions.get(id))!, '高位下拉');
    for (let i = 0; i < 3; i++) await repository.addSet(id, task.id, { ...set, skipped: false });
    expect(await netXP(repository)).toBe(0);
    await expect(repository.setTaskStatus(id, task.id, 'pending')).rejects.toThrow('训练界面');
    const log = (await repository.database.sessions.get(id))!.tasks[task.id];
    expect([log.status, log.sets.length]).toEqual(['completed', 3]);
  });

  it('adjusts planned sets only downward, marks it as an adjustment, and can restore the plan', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const task = taskNamed((await repository.database.sessions.get(id))!, '高位下拉');
    const log = async () => (await repository.database.sessions.get(id))!.tasks[task.id];

    await repository.adjustSets(id, task.id, 3, '');
    expect(await log()).toMatchObject({ safetyAdjusted: false, status: 'pending' });
    expect((await log()).adjustedSets).toBeUndefined();

    await expect(repository.adjustSets(id, task.id, 4, '')).rejects.toThrow('只能减少');
    await expect(repository.adjustSets(id, task.id, 0, '')).rejects.toThrow('只能减少');

    await repository.addSet(id, task.id, { ...set, skipped: false });
    await repository.adjustSets(id, task.id, 1, '肩部疲劳');
    expect(await log()).toMatchObject({ adjustedSets: 1, safetyAdjusted: true, reason: '肩部疲劳', status: 'completed' });

    await repository.adjustSets(id, task.id, 3, '');
    expect(await log()).toMatchObject({ safetyAdjusted: false, status: 'partial' });
    expect((await log()).adjustedSets).toBeUndefined();
  });

  it('still lets a plain check task be unticked', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const task = taskNamed((await repository.database.sessions.get(id))!, '手臂画圈');
    await repository.setTaskStatus(id, task.id, 'completed');
    await repository.setTaskStatus(id, task.id, 'pending');
    expect((await repository.database.sessions.get(id))!.tasks[task.id].status).toBe('pending');
  });
});

describe('scheduling', () => {
  it('moves an unstarted plan onto a recovery day and refuses training days', async () => {
    const repository = await freshRepository();
    await expect(repository.reschedule(TUESDAY, '2026-12-16')).rejects.toThrow('已有训练计划');
    await repository.reschedule(TUESDAY, '2026-12-20');
    const moved = await repository.planForDate('2026-12-20');
    expect(moved.template?.type).toBe('basketball');
    expect(moved.plannedDate).toBe(TUESDAY);
    expect((await repository.planForDate(TUESDAY)).template).toBeNull();
    await expect(repository.reschedule(TUESDAY, '2026-12-27')).rejects.toThrow('没有可移动的训练');
    await expect(repository.reschedule('2026-12-17', '2026-02-30')).rejects.toThrow('日期无效');
  });

  it('validates cycle starts: Monday, no overlap, never past a recorded session', async () => {
    const repository = await freshRepository();
    const [first] = await repository.database.cycles.toArray();
    expect(first.startDate).toBe(MONDAY);
    await expect(repository.setCycleStart(first.id, '2026-12-15')).rejects.toThrow('周一');
    await expect(repository.setCycleStart(first.id, '2026-13-01')).rejects.toThrow('日期无效');
    await expect(repository.setCycleStart('missing', MONDAY)).rejects.toThrow('找不到');

    await repository.startSession(MONDAY, READY);
    await expect(repository.setCycleStart(first.id, '2026-12-21')).rejects.toThrow('已有训练记录');

    await repository.createCycle('2027-03-08', '第二周期'); // adjacent to the first, allowed
    await expect(repository.createCycle('2026-11-30', '重叠')).rejects.toThrow('重叠'); // would run into the first
    await expect(repository.createCycle('2027-03-09', '非周一')).rejects.toThrow('周一');
    await expect(repository.setCycleStart(first.id, '2026-12-21')).rejects.toThrow('重叠');
    await repository.setCycleStart(first.id, '2026-12-07');
    expect((await repository.database.cycles.get(first.id))!.startDate).toBe('2026-12-07');
    expect((await repository.planForDate(MONDAY)).week).toBe(2);
  });

  it('validates a custom workout before writing it', async () => {
    const repository = await freshRepository();
    const template = structuredClone(program[6]);
    await expect(repository.customWorkout('2026-12-16', { ...template, missions: [{ ...template.missions[0], tasks: [{ ...template.missions[0].tasks[0], exerciseId: 'nope' }] }] })).rejects.toThrow('动作不存在');
    await expect(repository.customWorkout('2026-12-16', { ...template, title: '' })).rejects.toThrow();
    expect(await repository.database.overrides.count()).toBe(0);
    await repository.startSession(MONDAY, READY);
    await expect(repository.customWorkout(MONDAY, template)).rejects.toThrow('已开始训练');
    await repository.customWorkout('2026-12-16', template);
    expect((await repository.planForDate('2026-12-16')).template?.type).toBe('recovery');
  });

  it('saves plan edits as a new version for the current cycle without touching started sessions', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const days = structuredClone(program);
    days[0].missions[1].tasks.pop();
    const version = await repository.savePlan(days, 'V3 · 调整');
    const versions = await repository.database.planVersions.orderBy('version').toArray();
    expect(versions.map((v) => v.version)).toEqual([1, 2]);
    expect((await repository.planForDate('2026-12-21')).plan.id).toBe(version);
    const session = (await repository.database.sessions.get(id))!;
    expect(allTasks(session.snapshot)).toHaveLength(allTasks(program[0]).length);
    await expect(repository.savePlan(days, '  ')).rejects.toThrow('名称');
  });
});

describe('photos', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgo=';
  const photo = (data: string) => ({ id: crypto.randomUUID(), date: MONDAY, data, note: '', createdAt: '2026-12-14T17:00:00.000Z', updatedAt: '2026-12-14T17:00:00.000Z' });

  it('stores valid image data URLs and deletes them', async () => {
    const repository = await freshRepository();
    const valid = photo(PNG);
    await repository.addPhoto(valid);
    expect(await repository.database.photos.count()).toBe(1);
    await repository.deletePhoto(valid.id);
    expect(await repository.database.photos.count()).toBe(0);
  });

  it('rejects non-image or malformed data before writing', async () => {
    const repository = await freshRepository();
    await expect(repository.addPhoto(photo('data:text/html;base64,PGgxPg=='))).rejects.toThrow();
    await expect(repository.addPhoto(photo('https://example.com/a.png'))).rejects.toThrow();
    await expect(repository.addPhoto({ ...photo(PNG), date: '2026-02-30' })).rejects.toThrow();
    expect(await repository.database.photos.count()).toBe(0);
  });
});

describe('backup and restore', () => {
  async function repositoryWithSession() {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, READY);
    const session = (await repository.database.sessions.get(id))!;
    for (const task of session.snapshot.missions[0].tasks) await repository.setTaskStatus(id, task.id, 'completed');
    return repository;
  }

  it('round-trips through JSON with replace', async () => {
    const source = await repositoryWithSession();
    const backup = JSON.parse(JSON.stringify(await source.exportBackup()));
    const target = await freshRepository();
    await target.importBackup(backup, 'replace');
    expect(await target.database.sessions.count()).toBe(1);
    expect(await netXP(target)).toBe(await netXP(source));
    expect(await target.database.planVersions.count()).toBe(1);
  });

  it('rejects a merge with a conflicting session date and writes nothing', async () => {
    const source = await repositoryWithSession();
    const backup = JSON.parse(JSON.stringify(await source.exportBackup()));
    const target = await repositoryWithSession();
    const before = await target.exportBackup();
    await expect(target.importBackup(backup, 'merge')).rejects.toThrow('冲突');
    const after = await target.exportBackup();
    expect(after.sessions).toEqual(before.sessions);
    expect(after.xp).toEqual(before.xp);
  });

  it('rejects structurally invalid backups before touching the database', async () => {
    const source = await repositoryWithSession();
    const backup = JSON.parse(JSON.stringify(await source.exportBackup()));
    backup.sessions[0].tasks[Object.keys(backup.sessions[0].tasks)[0]].shooting = { made: 5, attempted: 2, events: [], protocol: '' };
    const target = await freshRepository();
    await expect(target.importBackup(backup, 'replace')).rejects.toThrow();
    expect(await target.database.sessions.count()).toBe(0);
    expect(await target.database.planVersions.count()).toBe(1);
  });
});

describe('ticking without data', () => {
  it('completes any kind of task, earns XP, invents no data and can be undone', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, null);
    const load = async () => (await repository.database.sessions.get(id))!;
    const mission = (await load()).snapshot.missions[1];
    expect(await repository.tickTasks(id, mission.tasks.map((t) => t.id))).toBe(mission.tasks.length);
    expect(await netXP(repository)).toBe(100);
    const squat = taskNamed(await load(), '杠铃深蹲');
    expect((await load()).tasks[squat.id]).toMatchObject({ status: 'completed', sets: [] });
    expect(await repository.database.records.count()).toBe(0);
    await repository.setTaskStatus(id, squat.id, 'pending');
    expect(await netXP(repository)).toBe(0);
  });

  it('finishes the session once everything is ticked, so it counts toward the streak', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, null);
    const session = (await repository.database.sessions.get(id))!;
    await repository.tickTasks(id, allTasks(session.snapshot).map((t) => t.id));
    expect((await repository.database.sessions.get(id))!.status).toBe('finished');
    expect(streaks(await repository.database.sessions.toArray(), MONDAY, MONDAY).current).toBe(1);
  });

  it('stays completed while sets are filled in later or undone', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, null);
    const squat = taskNamed((await repository.database.sessions.get(id))!, '杠铃深蹲');
    const log = async () => (await repository.database.sessions.get(id))!.tasks[squat.id];
    await repository.tickTasks(id, [squat.id]);
    await repository.addSet(id, squat.id, { weightKg: 60, reps: 5, rir: 3, side: 'both', skipped: false, technique: true });
    expect(await log()).toMatchObject({ status: 'completed', sets: [{ weightKg: 60 }] });
    await repository.undoSet(id, squat.id);
    expect(await log()).toMatchObject({ status: 'completed', sets: [] });
  });

  it('leaves partly recorded and unsafe work untouched', async () => {
    freezeAt('2026-12-15T17:00:00Z');
    const repository = await freshRepository();
    const id = await repository.startSession(TUESDAY, { ...READY, ankle: 'sore' });
    const session = (await repository.database.sessions.get(id))!;
    const jump = taskNamed(session, '原地纵跳');
    const free = taskNamed(session, '罚球');
    await repository.shot(id, free.id, 3, 5);
    await expect(repository.tickTasks(id, [jump.id, free.id])).rejects.toThrow('没有可以直接勾选');
    expect((await repository.database.sessions.get(id))!.tasks[free.id].status).toBe('in-progress');
  });
});

describe('adopting revised default days', () => {
  it('appends a version that changes only days no version has had, and keeps started sessions', async () => {
    const repository = await freshRepository();
    const v1 = (await repository.database.planVersions.toArray())[0];
    const old = structuredClone(v1.days);
    old[0].title = '我的周一'; // already has the squat, so it is not offered again
    old[1].missions = old[1].missions.slice(0, 1);
    await repository.database.planVersions.update(v1.id, { days: old });
    const id = await repository.startSession(MONDAY, READY);
    await repository.adoptRevisedDays();
    const latest = (await repository.database.planVersions.orderBy('version').toArray()).at(-1)!;
    expect(latest.version).toBe(2);
    expect(latest.days[0].title).toBe('我的周一');
    expect(latest.days[1]).toEqual(program[1]);
    expect((await repository.database.sessions.get(id))!.snapshot.title).toBe('我的周一');
    await expect(repository.adoptRevisedDays()).rejects.toThrow('已经是最新');
  });
});

describe('school and home strength versions', () => {
  const names = async (repository: LocalRepository, date: string) =>
    allTasks((await repository.planForDate(date)).template!).map((t) => exercises[t.exerciseId].name);

  it('uses home equipment inside the period, with the same doses, and leaves basketball alone', async () => {
    const repository = await freshRepository();
    const school = (await repository.planForDate('2026-12-16')).template!;
    const ball = await names(repository, TUESDAY);
    await repository.setHomePeriod(MONDAY, '2026-12-20');
    const home = (await repository.planForDate('2026-12-16')).template!;
    expect(home.location).toBe('家里');
    expect(allTasks(home).map((t) => t.dose)).toEqual(allTasks(school).map((t) => t.dose));
    expect(await names(repository, '2026-12-16')).toEqual(expect.arrayContaining(['史密斯深蹲', '史密斯罗马尼亚硬拉', '俯卧腿弯举']));
    expect(await names(repository, MONDAY)).toContain('哑铃罗马尼亚硬拉');
    expect((await names(repository, '2026-12-18')).join()).not.toMatch(/引体|悬垂|单车/);
    expect(await names(repository, TUESDAY)).toEqual(ball);
    expect(await names(repository, '2026-12-21')).toContain('杠铃深蹲');
  });

  it('lets one day differ, freezes a started day, and survives a backup', async () => {
    const repository = await freshRepository();
    await repository.setHomePeriod(MONDAY, '2026-12-20');
    await repository.setLocation(MONDAY, 'school');
    expect(await names(repository, MONDAY)).toContain('杠铃深蹲');
    await repository.setLocation(MONDAY, 'home');
    const id = await repository.startSession(MONDAY, READY);
    await expect(repository.setLocation(MONDAY, 'school')).rejects.toThrow('已经开始');
    const backup = await repository.exportBackup();
    const other = await freshRepository();
    await other.importBackup(JSON.parse(JSON.stringify(backup)), 'replace');
    expect((await other.settings()).homeEnd).toBe('2026-12-20');
    expect((await other.database.sessions.get(id))!.snapshot.location).toBe('家里');
  });

  it('moves the saved plan, not its home version', async () => {
    const repository = await freshRepository();
    await repository.setLocation('2026-12-16', 'home');
    await repository.reschedule('2026-12-16', '2026-12-20');
    expect(await names(repository, '2026-12-20')).toContain('杠铃深蹲');
  });

  it('rejects an incomplete or reversed period', async () => {
    const repository = await freshRepository();
    await expect(repository.setHomePeriod(MONDAY, null)).rejects.toThrow('开始和结束');
    await expect(repository.setHomePeriod('2026-12-20', MONDAY)).rejects.toThrow('不能早于');
  });
});

describe('skipping a basketball day', () => {
  it('keeps the streak without XP, and can be undone', async () => {
    const repository = await freshRepository();
    const id = await repository.startSession(MONDAY, null);
    const session = (await repository.database.sessions.get(id))!;
    await repository.tickTasks(id, allTasks(session.snapshot).map((t) => t.id));
    const xp = await netXP(repository);
    await repository.skipDay(TUESDAY);
    const streakOn = async () =>
      streaks(await repository.database.sessions.toArray(), '2026-12-16', MONDAY, await repository.database.overrides.toArray()).current;
    expect(await streakOn()).toBe(1);
    expect(await netXP(repository)).toBe(xp);
    await repository.unskipDay(TUESDAY);
    expect(await streakOn()).toBe(0);
    expect((await repository.planForDate(TUESDAY)).template!.type).toBe('basketball');
  });

  it('refuses strength days, past days and started days', async () => {
    freezeAt('2026-12-15T17:00:00Z');
    const repository = await freshRepository();
    await expect(repository.skipDay('2026-12-16')).rejects.toThrow('只有篮球日');
    await expect(repository.skipDay(MONDAY)).rejects.toThrow('今天或以后');
    await repository.startSession(TUESDAY, READY);
    await expect(repository.skipDay(TUESDAY)).rejects.toThrow('已经开始');
  });
});

describe('elastic version of a basketball day', () => {
  const template = async (repository: LocalRepository, date: string) => (await repository.planForDate(date)).template!;
  const names = async (repository: LocalRepository, date: string) =>
    allTasks(await template(repository, date)).map((t) => exercises[t.exerciseId].name);

  /** Trains the elastic Tuesday `week` weeks after the first and ticks everything. */
  async function elasticTuesday(repository: LocalRepository, week: number, readiness = READY) {
    const date = addDays(TUESDAY, week * 7);
    freezeAt(`${date}T17:00:00Z`);
    await repository.setElastic(date, true);
    const id = await repository.startSession(date, readiness);
    const session = (await repository.database.sessions.get(id))!;
    await repository.tickTasks(id, allTasks(session.snapshot).map((t) => t.id));
    return id;
  }

  it('changes one date only, can be switched back, and is fixed once started', async () => {
    freezeAt('2026-12-15T17:00:00Z');
    const repository = await freshRepository();
    const ball = await names(repository, TUESDAY);
    await repository.setElastic(TUESDAY, true);
    expect((await template(repository, TUESDAY)).id).toBe('elastic-1-1');
    expect(await names(repository, '2026-12-22')).toEqual(ball);
    await repository.setElastic(TUESDAY, false);
    expect(await names(repository, TUESDAY)).toEqual(ball);
    await repository.setElastic(TUESDAY, true);
    await repository.startSession(TUESDAY, READY);
    await expect(repository.setElastic(TUESDAY, false)).rejects.toThrow('已经开始');
    await expect(repository.setElastic('2026-12-16', true)).rejects.toThrow('只有篮球日');
  });

  it('moves up after two and five good days, separately for Tuesday and Saturday', async () => {
    const repository = await freshRepository();
    const stages: string[] = [];
    for (let week = 0; week < 6; week++) {
      const id = await elasticTuesday(repository, week);
      const session = (await repository.database.sessions.get(id))!;
      expect(session.status).toBe('finished');
      stages.push(session.snapshot.id);
    }
    expect(stages).toEqual(['elastic-1-1', 'elastic-1-1', 'elastic-1-2', 'elastic-1-2', 'elastic-1-2', 'elastic-1-3']);
    const saturday = addDays(TUESDAY, 6 * 7 + 4);
    await repository.setElastic(saturday, true);
    expect((await template(repository, saturday)).id).toBe('elastic-5-1');
  });

  it('does not move up after a day with an ankle complaint or an unsteady jump', async () => {
    const repository = await freshRepository();
    await elasticTuesday(repository, 0);
    await elasticTuesday(repository, 1, { ...READY, ankle: 'sore' });
    await repository.setElastic(addDays(TUESDAY, 14), true);
    expect((await template(repository, addDays(TUESDAY, 14))).id).toBe('elastic-1-1');

    const id = await elasticTuesday(repository, 2);
    expect((await template(repository, addDays(TUESDAY, 21))).type).toBe('basketball');
    await repository.setElastic(addDays(TUESDAY, 21), true);
    expect((await template(repository, addDays(TUESDAY, 21))).id).toBe('elastic-1-2');
    const session = (await repository.database.sessions.get(id))!;
    await repository.addSet(id, taskNamed(session, '原地纵跳').id, { weightKg: null, reps: 3, rir: null, side: 'both', skipped: false, technique: false });
    expect((await template(repository, addDays(TUESDAY, 21))).id).toBe('elastic-1-1');
  });

  it('caps unapproved jump sets, including per-side ones', async () => {
    const repository = await freshRepository();
    for (let week = 0; week < 5; week++) await elasticTuesday(repository, week);
    const id = await elasticTuesday(repository, 5);
    const session = (await repository.database.sessions.get(id))!;
    expect(taskNamed(session, '跳深')).toMatchObject({ sets: 2, dose: expect.stringMatching(/^2 × 4.*原 3 组/) });
    expect(adaptTemplate(elasticDay(5, 3, false), await repository.settings()).missions[2].tasks.find((t) => exercises[t.exerciseId].name === '单脚起跳')).toMatchObject({
      sets: 2,
      dose: expect.stringMatching(/^每侧 2 × 3/),
    });
  });

  it('uses dumbbell cleans at home, follows a moved day, and survives a backup', async () => {
    freezeAt('2026-12-15T17:00:00Z');
    const repository = await freshRepository();
    await repository.setHomePeriod(MONDAY, '2026-12-20');
    await repository.setElastic(TUESDAY, true);
    expect(await names(repository, TUESDAY)).toContain('哑铃高翻');
    await repository.reschedule(TUESDAY, '2026-12-20');
    expect((await template(repository, '2026-12-20')).id).toBe('elastic-1-1-home');
    const other = await freshRepository();
    await other.importBackup(JSON.parse(JSON.stringify(await repository.exportBackup())), 'replace');
    expect((await other.settings()).elasticDates).toEqual(['2026-12-20']);
  });
});
