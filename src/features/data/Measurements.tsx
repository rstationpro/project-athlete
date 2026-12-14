import { Plus, Ruler, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useData } from '../../app/context';
import { Button, EmptyState, IconButton, Modal } from '../../components/ui';
import { repository } from '../../db/repository';
import { MEASUREMENT_FIELDS, type MeasurementField } from '../../domain/dataViews';
import { localDate, nowISO } from '../../domain/time';
import { measurementSchema, type BodyMeasurement } from '../../types/schema';
import { fixed, placesFor, toCanonical, toDisplay, unitFor } from './format';

const BODY = MEASUREMENT_FIELDS.filter((f) => f.kind === 'weight' || f.kind === 'girth' || f.kind === 'percent');
const TESTS = MEASUREMENT_FIELDS.filter((f) => f.kind === 'jump' || f.kind === 'seconds');
const HISTORY_LIMIT = 20;

export function Measurements() {
  const { measurements, settings, run } = useData();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<BodyMeasurement | null>(null);
  const history = [...measurements].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const summary = (m: BodyMeasurement) =>
    MEASUREMENT_FIELDS.filter((f) => m[f.field] !== null)
      .map((f) => {
        const unit = unitFor(f.kind, settings);
        return `${f.label} ${fixed(toDisplay(f.kind, m[f.field]!, settings), placesFor(unit))} ${unit}`;
      })
      .join(' · ');

  return (
    <div className="card">
      <div className="card-actions">
        <p className="muted micro">按你设置的单位输入，保存时统一换算。弹跳和冲刺测试必须写明协议，之后只与同一协议比较。</p>
        <Button onClick={() => setAdding(true)}>
          <Plus size={18} />
          记录测量
        </Button>
      </div>
      {history.length ? (
        <ul className="record-list measure-list">
          {history.slice(0, HISTORY_LIMIT).map((m) => (
            <li key={m.id}>
              <Ruler size={18} aria-hidden="true" />
              <div>
                <strong>{m.date}</strong>
                <span>{summary(m)}</span>
                {(m.protocol || m.notes) && <span>{[m.protocol && `协议：${m.protocol}`, m.notes].filter(Boolean).join(' · ')}</span>}
              </div>
              <IconButton label={`删除 ${m.date} 的测量`} onClick={() => setRemoving(m)}>
                <Trash2 size={18} />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="还没有测量记录" description="体重、围度和运动测试都可以随时记录，图表只显示你填写过的数据。" />
      )}
      {history.length > HISTORY_LIMIT && <p className="micro muted">显示最近 {HISTORY_LIMIT} 条，共 {history.length} 条。</p>}
      {adding && <MeasurementForm onClose={() => setAdding(false)} />}
      {removing && (
        <Modal title="删除这条测量？" onClose={() => setRemoving(null)}>
          <p>
            {removing.date}：{summary(removing)}
          </p>
          <p className="muted micro">删除后无法撤销。如需保留，请先在「我的」导出备份。</p>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (await run(() => repository.deleteMeasurement(removing.id), '已删除测量')) setRemoving(null);
              }}
            >
              删除
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function MeasurementForm({ onClose }: { onClose: () => void }) {
  const { settings, run } = useData();
  const today = localDate(new Date(), settings.timezone);
  const [date, setDate] = useState(today);
  const [values, setValues] = useState<Partial<Record<MeasurementField, string>>>({});
  const [protocol, setProtocol] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const hasTest = TESTS.some((f) => values[f.field]?.trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    const now = nowISO();
    const record = {
      id: crypto.randomUUID(), date, protocol: protocol.trim(), notes: notes.trim(), createdAt: now, updatedAt: now,
    } as BodyMeasurement;
    for (const f of MEASUREMENT_FIELDS) {
      const text = values[f.field]?.trim();
      const number = text ? Number(text) : null;
      if (number !== null && !Number.isFinite(number)) return setError(`${f.label}需要是数字`);
      record[f.field] = number === null ? null : Number(toCanonical(f.kind, number, settings).toFixed(4));
    }
    if (date > today) return setError('不能记录未来日期');
    const parsed = measurementSchema.safeParse(record);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = MEASUREMENT_FIELDS.find((f) => f.field === issue.path[0]);
      return setError(field ? `${field.label}超出合理范围` : issue.message);
    }
    setError('');
    if (await run(() => repository.saveMeasurement(parsed.data), '已保存测量')) onClose();
  }

  const input = (f: (typeof MEASUREMENT_FIELDS)[number]) => (
    <label className="field" key={f.field}>
      {f.label}（{unitFor(f.kind, settings)}）
      <input
        type="number"
        inputMode="decimal"
        step="any"
        min="0"
        value={values[f.field] ?? ''}
        onChange={(e) => setValues((v) => ({ ...v, [f.field]: e.target.value }))}
      />
    </label>
  );

  return (
    <Modal title="记录测量" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <label className="field">
          日期
          <input type="date" value={date} max={today} required onChange={(e) => setDate(e.target.value)} />
        </label>
        <fieldset className="form-section">
          <legend>身体</legend>
          <div className="form-grid">{BODY.map(input)}</div>
        </fieldset>
        <fieldset className="form-section">
          <legend>运动测试</legend>
          <div className="form-grid">{TESTS.map(input)}</div>
          <label className="field">
            测试协议{hasTest ? '（必填）' : ''}
            <input
              value={protocol}
              maxLength={200}
              placeholder="例如：墙尺摸高 · 双脚起跳 · 取三次最好"
              onChange={(e) => setProtocol(e.target.value)}
            />
          </label>
        </fieldset>
        <label className="field">
          备注
          <textarea value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>
            取消
          </Button>
          <Button type="submit">保存测量</Button>
        </div>
      </form>
    </Modal>
  );
}
