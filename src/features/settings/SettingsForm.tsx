import { useState, type FormEvent } from 'react';
import { ZodError } from 'zod';
import { useData } from '../../app/context';
import { Button } from '../../components/ui';
import { repository } from '../../db/repository';
import type { UserSettings } from '../../types/schema';

type Editable = Pick<
  UserSettings,
  | 'nickname'
  | 'timezone'
  | 'weekStart'
  | 'weightUnit'
  | 'distanceUnit'
  | 'sound'
  | 'haptics'
  | 'reducedMotion'
  | 'overloadPercent'
  | 'threePointTarget'
  | 'threePointAttempts'
>;

const pick = (s: UserSettings): Editable => ({
  nickname: s.nickname,
  timezone: s.timezone,
  weekStart: s.weekStart,
  weightUnit: s.weightUnit,
  distanceUnit: s.distanceUnit,
  sound: s.sound,
  haptics: s.haptics,
  reducedMotion: s.reducedMotion,
  overloadPercent: s.overloadPercent,
  threePointTarget: s.threePointTarget,
  threePointAttempts: s.threePointAttempts,
});

const FIELD_LABELS: Record<string, string> = {
  nickname: '昵称',
  timezone: '时区',
  overloadPercent: '加重建议幅度',
  threePointTarget: '三分命中率目标',
  threePointAttempts: '三分最少出手',
};

function timezones(current: string) {
  const list = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return list.includes(current) ? list : [current, ...list];
}

export function SettingsForm() {
  const { settings, run } = useData();
  const [form, setForm] = useState<Editable>(() => pick(settings));
  const [error, setError] = useState('');
  const dirty = JSON.stringify(form) !== JSON.stringify(pick(settings));
  const set = <K extends keyof Editable>(key: K, value: Editable[K]) => setForm((f) => ({ ...f, [key]: value }));
  const number = (key: 'overloadPercent' | 'threePointTarget' | 'threePointAttempts') => (e: { target: { value: string } }) =>
    set(key, e.target.value === '' ? Number.NaN : Number(e.target.value));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    await run(async () => {
      try {
        await repository.saveSettings({ ...form, nickname: form.nickname.trim() });
      } catch (e) {
        if (e instanceof ZodError) {
          const field = String(e.issues[0]?.path[0] ?? '');
          const message = `${FIELD_LABELS[field] ?? '设置'}无效，请检查后再保存`;
          setError(message);
          throw new Error(message);
        }
        throw e;
      }
    }, '设置已保存');
  }

  return (
    <section className="card" aria-labelledby="settings-title">
      <h2 id="settings-title">设置</h2>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <label className="field">
            昵称
            <input value={form.nickname} maxLength={60} onChange={(e) => set('nickname', e.target.value)} />
          </label>
          <label className="field">
            时区
            <select value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>
              {timezones(form.timezone).map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            重量单位
            <select value={form.weightUnit} onChange={(e) => set('weightUnit', e.target.value as Editable['weightUnit'])}>
              <option value="lb">磅（lb）</option>
              <option value="kg">千克（kg）</option>
            </select>
          </label>
          <label className="field">
            长度单位
            <select value={form.distanceUnit} onChange={(e) => set('distanceUnit', e.target.value as Editable['distanceUnit'])}>
              <option value="cm">厘米（cm）</option>
              <option value="in">英寸（in）</option>
              <option value="m">米（m）</option>
            </select>
          </label>
          <label className="field">
            日历每周开始于
            <select value={form.weekStart} onChange={(e) => set('weekStart', e.target.value as Editable['weekStart'])}>
              <option value="monday">周一</option>
              <option value="sunday">周日</option>
            </select>
          </label>
        </div>
        <p className="micro muted">单位只影响显示与输入，记录始终以千克、厘米和秒保存，切换单位不会改变数据。时区决定「今天」是哪一天。</p>

        <fieldset className="form-section">
          <legend>训练</legend>
          <div className="form-grid">
            <label className="field">
              加重建议幅度（%）
              <input type="number" inputMode="decimal" step="0.5" min="0.5" max="5" value={Number.isNaN(form.overloadPercent) ? '' : form.overloadPercent} onChange={number('overloadPercent')} />
            </label>
            <label className="field">
              三分命中率目标（%）
              <input type="number" inputMode="numeric" min="1" max="100" value={Number.isNaN(form.threePointTarget) ? '' : form.threePointTarget} onChange={number('threePointTarget')} />
            </label>
            <label className="field">
              三分最少出手（次）
              <input type="number" inputMode="numeric" min="10" max="1000" value={Number.isNaN(form.threePointAttempts) ? '' : form.threePointAttempts} onChange={number('threePointAttempts')} />
            </label>
          </div>
          <p className="micro muted">加重建议只在连续两次同条件达标且 RIR ≥2 时出现，需要你自己决定是否采用。三分目标用于「三分射手」成就。</p>
        </fieldset>

        <fieldset className="form-section">
          <legend>提示与动效</legend>
          <label className="choice">
            <input type="checkbox" checked={form.sound} onChange={(e) => set('sound', e.target.checked)} />
            <span>休息结束时播放提示音</span>
          </label>
          <label className="choice">
            <input type="checkbox" checked={form.haptics} onChange={(e) => set('haptics', e.target.checked)} />
            <span>休息结束时振动（设备支持时）</span>
          </label>
          <label className="choice">
            <input type="checkbox" checked={form.reducedMotion} onChange={(e) => set('reducedMotion', e.target.checked)} />
            <span>减少动效</span>
          </label>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <Button variant="secondary" disabled={!dirty} onClick={() => (setForm(pick(settings)), setError(''))}>
            还原
          </Button>
          <Button type="submit" disabled={!dirty}>
            保存设置
          </Button>
        </div>
      </form>
    </section>
  );
}
