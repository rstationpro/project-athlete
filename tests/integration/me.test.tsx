import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider } from '../../src/app/context';
import { repository } from '../../src/db/repository';
import { exercises } from '../../src/data/program';
import { allTasks } from '../../src/domain/training';
import { Me } from '../../src/features/settings/Me';
import type { BodyMeasurement, ReadinessCheck } from '../../src/types/schema';

const STAMP = '2026-12-14T17:00:00.000Z';
const READY: ReadinessCheck = { energy: 3, sleep: 3, soreness: 1, fatigue: 1, jointPain: false, ankle: 'good', notes: '' };
const weighIn = (): BodyMeasurement => ({
  id: 'm1', date: '2026-12-14', weightKg: 72, waistCm: null, chestCm: null, armCm: null, shoulderCm: null, thighCm: null, bodyFat: null,
  standingJumpCm: null, approachJumpCm: null, broadJumpCm: null, sprintSeconds: null, protocol: '', notes: '', createdAt: STAMP, updatedAt: STAMP,
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(STAMP));
  await repository.clearAll();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderPage = async () => {
  render(
    <DataProvider>
      <Me />
    </DataProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: '我的' });
};
const region = (name: string) => screen.getByRole('region', { name });
const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
const upload = (content: string) =>
  fireEvent.change(screen.getByLabelText('从备份恢复'), { target: { files: [new File([content], 'backup.json', { type: 'application/json' })] } });

describe('我的 page', () => {
  it('exports a valid full backup and records when it happened', async () => {
    const blobs: Blob[] = [];
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:x'), revokeObjectURL: () => undefined }));
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    await repository.saveMeasurement(weighIn());
    await renderPage();
    const card = region('数据备份');
    expect(within(card).getByText('从未备份')).toBeInTheDocument();
    expect(within(card).getByText('你还没有备份过数据。')).toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: '导出完整备份' }));
    await waitFor(() => expect(within(card).queryByText('从未备份')).not.toBeInTheDocument());
    expect(names).toEqual(['project-athlete-backup-2026-12-14.json']);
    const backup = repository.validateBackup(JSON.parse(await readText(blobs[0])));
    expect(backup.measurements).toHaveLength(1);
    expect((await repository.settings()).lastBackup).toBe(STAMP);
    expect(within(card).queryByText('你还没有备份过数据。')).not.toBeInTheDocument();
  });

  it('merges a validated backup and rejects an invalid file without writing', async () => {
    await repository.saveMeasurement(weighIn());
    const backup = JSON.stringify(await repository.exportBackup());
    await repository.clearAll();
    await renderPage();

    upload('{"schemaVersion": 1}');
    expect(await screen.findByText('备份文件无效或版本不受支持，未写入任何数据。')).toBeInTheDocument();
    upload('not json');
    expect(await screen.findAllByText('备份文件无效或版本不受支持，未写入任何数据。')).not.toHaveLength(0);
    expect(await repository.database.measurements.count()).toBe(0);

    upload(backup);
    const dialog = await screen.findByRole('dialog', { name: '从备份恢复' });
    expect(within(dialog).getByText(/测量 1/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '合并备份' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await repository.database.measurements.count()).toBe(1);
  });

  it('requires an explicit acknowledgement before replacing local data', async () => {
    const backup = JSON.stringify(await repository.exportBackup());
    await repository.saveMeasurement(weighIn());
    await renderPage();
    upload(backup);
    const dialog = await screen.findByRole('dialog', { name: '从备份恢复' });
    fireEvent.click(within(dialog).getByLabelText(/替换/));
    const replace = within(dialog).getByRole('button', { name: '替换本机数据' });
    expect(replace).toBeDisabled();
    fireEvent.click(within(dialog).getByLabelText(/我已导出当前数据/));
    expect(replace).toBeEnabled();
    fireEvent.click(replace);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await repository.database.measurements.count()).toBe(0);
  });

  it('keeps the two-set jump protection until every check is confirmed, and applies it only to new sessions', async () => {
    await renderPage();
    const card = region('弹跳训练量');
    expect(within(card).getByText('初始保护：每个弹跳动作最多 2 组')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: '确认使用完整组数…' }));
    const dialog = await screen.findByRole('dialog', { name: '确认弹跳训练量' });
    const confirm = within(dialog).getByRole('button', { name: '确认完整组数' });
    const boxes = within(dialog).getAllByRole('checkbox');
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[1]);
    expect(confirm).toBeDisabled();
    fireEvent.click(boxes[2]);
    fireEvent.click(confirm);
    expect(await within(card).findByText('已确认：使用计划中的完整组数')).toBeInTheDocument();

    vi.setSystemTime(new Date('2026-12-15T17:00:00.000Z')); // Tuesday: a jump day
    const id = await repository.startSession('2026-12-15', READY);
    const session = (await repository.database.sessions.get(id))!;
    expect(allTasks(session.snapshot).find((t) => exercises[t.exerciseId].name === '原地纵跳')!.sets).toBe(3);

    fireEvent.click(within(card).getByRole('button', { name: '恢复 2 组保护' }));
    expect(await within(card).findByText('初始保护：每个弹跳动作最多 2 组')).toBeInTheDocument();
    expect((await repository.settings()).jumpVolumeApproved).toBe(false);
  });

  it('saves valid settings and refuses out-of-range values', async () => {
    await renderPage();
    const card = region('设置');
    fireEvent.change(within(card).getByLabelText('重量单位'), { target: { value: 'kg' } });
    fireEvent.change(within(card).getByLabelText('加重建议幅度（%）'), { target: { value: '9' } });
    fireEvent.click(within(card).getByRole('button', { name: '保存设置' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent('加重建议幅度无效');
    expect((await repository.settings()).weightUnit).toBe('lb');

    fireEvent.change(within(card).getByLabelText('加重建议幅度（%）'), { target: { value: '2' } });
    fireEvent.click(within(card).getByRole('button', { name: '保存设置' }));
    await waitFor(async () => expect((await repository.settings()).weightUnit).toBe('kg'));
    expect((await repository.settings()).overloadPercent).toBe(2);
  });

  it('clears everything only after typing the confirmation word', async () => {
    await repository.saveMeasurement(weighIn());
    await renderPage();
    fireEvent.click(within(region('清除本机数据')).getByRole('button', { name: '清除所有数据…' }));
    const dialog = await screen.findByRole('dialog', { name: '清除所有数据？' });
    const clear = within(dialog).getByRole('button', { name: '永久清除' });
    fireEvent.change(within(dialog).getByLabelText('输入「清除」以确认'), { target: { value: '清楚' } });
    expect(clear).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('输入「清除」以确认'), { target: { value: '清除' } });
    fireEvent.click(clear);
    await waitFor(async () => expect(await repository.database.measurements.count()).toBe(0));
    expect(await repository.database.planVersions.count()).toBe(1);
  });
});
