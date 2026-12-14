import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider } from '../../src/app/context';
import { repository } from '../../src/db/repository';
import { Data } from '../../src/features/data/Data';
import { makeSession, makeSet, taskByName } from '../fixtures';

const STAMP = '2026-12-14T17:00:00.000Z'; // Monday; the cycle starts today
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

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
      <Data />
    </DataProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: '数据' });
};

const section = (name: string) => screen.getByRole('region', { name });
const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });

describe('数据 page', () => {
  it('starts empty without inventing numbers', async () => {
    await renderPage();
    expect(screen.getByRole('button', { name: '最近 4 周' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/2026-11-23 — 2026-12-20 · 共 4 周/)).toBeInTheDocument();
    expect(within(section('训练量与时长')).getByText('这段时间还没有训练计时。')).toBeInTheDocument();
    expect(within(section('身体测量')).getByText('一周内称重 3 次及以上才显示周平均体重。')).toBeInTheDocument();
    expect(screen.getByText('还没有测量记录')).toBeInTheDocument();
    expect(await screen.findByText('还没有进度照片。')).toBeInTheDocument();
    expect(screen.getByLabelText('周报告预览')).toHaveTextContent('已到期依从率：暂无到期训练日');
    expect(screen.queryByText('查看数据表')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '最近 12 周' }));
    expect(screen.getByText(/共 12 周/)).toBeInTheDocument();
  });

  it('charts actual logs and pools shooting only within drill and protocol', async () => {
    const monday = makeSession('2026-12-14', { activeMs: 3_000_000 });
    monday.tasks[taskByName(monday, '平板哑铃卧推').id].sets = [makeSet({ weightKg: 20, reps: 10 })];
    const tuesday = makeSession('2026-12-08', { activeMs: 1_800_000 });
    tuesday.tasks[taskByName(tuesday, '罚球').id].shooting = { made: 7, attempted: 10, events: [], protocol: '罚球线' };
    await repository.database.sessions.bulkPut([monday, tuesday]);
    await renderPage();

    const time = section('训练量与时长');
    fireEvent.click(within(time).getByText('查看数据表'));
    expect(within(time).getByRole('row', { name: /12\/14 50/ })).toBeInTheDocument();
    expect(within(time).getByRole('row', { name: /12\/7 30/ })).toBeInTheDocument();
    const shooting = section('投篮');
    expect(within(shooting).getByRole('row', { name: /罚球 · 罚球线 7 \/ 10 70%/ })).toBeInTheDocument();
    expect(screen.getByText('达成训练日').previousElementSibling).toHaveTextContent('/ 2');
  });

  it('saves measurements in canonical units and validates before writing', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: '记录测量' }));
    const dialog = await screen.findByRole('dialog', { name: '记录测量' });
    fireEvent.change(within(dialog).getByLabelText('原地纵跳（cm）'), { target: { value: '50' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '保存测量' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('运动测量需要协议');

    fireEvent.change(within(dialog).getByLabelText('原地纵跳（cm）'), { target: { value: '' } });
    fireEvent.change(within(dialog).getByLabelText('体重（lb）'), { target: { value: '9999' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '保存测量' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('体重超出合理范围');
    expect(await repository.database.measurements.count()).toBe(0);

    fireEvent.change(within(dialog).getByLabelText('体重（lb）'), { target: { value: '160' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '保存测量' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const [saved] = await repository.database.measurements.toArray();
    expect(saved.weightKg).toBeCloseTo(72.5748, 3);
    expect(saved.date).toBe('2026-12-14');
    expect(await screen.findByText('体重 160 lb')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '删除 2026-12-14 的测量' }));
    const confirm = await screen.findByRole('dialog', { name: '删除这条测量？' });
    fireEvent.click(within(confirm).getByRole('button', { name: '删除' }));
    expect(await screen.findByText('还没有测量记录')).toBeInTheDocument();
    expect(await repository.database.measurements.count()).toBe(0);
  });

  it('stores photos locally, rejects unsupported files and deletes on confirmation', async () => {
    await renderPage();
    const input = screen.getByLabelText('添加照片');
    fireEvent.change(input, { target: { files: [new File(['<h1>'], 'a.html', { type: 'text/html' })] } });
    expect(await screen.findByText('仅支持 JPEG、PNG 或 WebP 照片')).toBeInTheDocument();

    fireEvent.change(input, { target: { files: [new File([PNG], 'p.png', { type: 'image/png' })] } });
    const dialog = await screen.findByRole('dialog', { name: '保存进度照片' });
    fireEvent.change(within(dialog).getByLabelText('备注'), { target: { value: '正面' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '保存照片' }));
    expect(await screen.findByRole('img', { name: '2026-12-14 的进度照片：正面' })).toBeInTheDocument();
    expect((await repository.database.photos.toArray())[0].data).toMatch(/^data:image\/png;base64,/);

    fireEvent.click(screen.getByRole('button', { name: '删除 2026-12-14 的照片' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: '删除这张照片？' })).getByRole('button', { name: '删除' }));
    expect(await screen.findByText('还没有进度照片。')).toBeInTheDocument();
  });

  it('downloads the weekly report as Markdown and as JSON in canonical units', async () => {
    const blobs: Blob[] = [];
    const names: string[] = [];
    vi.stubGlobal('URL', Object.assign(class extends URL {}, {
      createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:test'),
      revokeObjectURL: () => undefined,
    }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    await renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Markdown' }));
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    expect(names).toEqual(['project-athlete-week-2026-12-14.md', 'project-athlete-week-2026-12-14.json']);
    expect(await readText(blobs[0])).toContain('# PROJECT ATHLETE · 周训练报告');
    const json = JSON.parse(await readText(blobs[1]));
    expect(json).toMatchObject({ format: 'project-athlete-weekly-report', version: 1, startDate: '2026-12-14', adherence: null });
    expect(json.units).toEqual({ weight: 'kg', distance: 'cm', time: 'seconds' });
    expect(json).not.toHaveProperty('markdown');
  });
});
