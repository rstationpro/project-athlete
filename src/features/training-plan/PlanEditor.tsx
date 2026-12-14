import { History, Pencil, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../../app/context';
import { Button, IconButton } from '../../components/ui';
import { exercises } from '../../data/program';
import { editableFields, removeTask, updateTask, type TaskPatch } from '../../domain/plan';
import { localDate } from '../../domain/time';
import type { DailyWorkoutTemplate, ExerciseTask, TrainingPlanVersion } from '../../types/schema';
import { formatInstant } from '../settings/Backup';
import { SavePlanDialog } from './SavePlanDialog';

const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const TYPE_LABELS = { gym: '健身房', basketball: '篮球', recovery: '恢复' } as const;
const SET_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);
const REST_OPTIONS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

export function PlanEditor({ active }: { active: TrainingPlanVersion }) {
  const { plans, settings } = useData();
  const [day, setDay] = useState(() => {
    const index = (new Date(localDate(new Date(), settings.timezone) + 'T12:00:00Z').getUTCDay() + 6) % 7;
    return index;
  });
  const [draft, setDraft] = useState<DailyWorkoutTemplate[] | null>(null);
  const [saving, setSaving] = useState<{ after: DailyWorkoutTemplate[]; title: string } | null>(null);
  const days = draft ?? active.days;
  const template = days[day];
  const today = localDate(new Date(), settings.timezone);
  const edit = (fn: (d: DailyWorkoutTemplate) => DailyWorkoutTemplate) =>
    setDraft((current) => (current ?? structuredClone(active.days)).map((d, i) => (i === day ? fn(d) : d)));
  const history = [...plans].sort((a, b) => b.version - a.version);

  return (
    <>
      <section className="card plan-card" aria-labelledby="plan-title">
        <div className="card-actions">
          <div>
            <p className="eyebrow">VERSION {active.version}</p>
            <h2 id="plan-title">{active.title}</h2>
          </div>
          {draft ? (
            <div className="button-row">
              <Button variant="secondary" onClick={() => setDraft(null)}>
                放弃修改
              </Button>
              <Button onClick={() => setSaving({ after: draft, title: `${active.title.replace(/ · 调整.*$/, '')} · 调整 ${today}` })}>保存为新版本…</Button>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setDraft(structuredClone(active.days))}>
              <Pencil size={18} />
              编辑计划
            </Button>
          )}
        </div>
        <div className="day-tabs" role="tablist" aria-label="选择星期">
          {WEEKDAYS.map((name, i) => (
            <button key={name} role="tab" aria-selected={day === i} className={day === i ? 'active' : ''} onClick={() => setDay(i)}>
              {name}
            </button>
          ))}
        </div>
        <div role="tabpanel" aria-label={`${WEEKDAYS[day]}计划`} className="plan-day">
          <p className="plan-day-title">
            <span className={`chip type-${template.type}`}>{TYPE_LABELS[template.type]}</span>
            <strong>{template.title}</strong>
            <span className="muted">
              {template.duration} · {template.location}
            </span>
          </p>
          {template.missions.length === 0 && <p className="muted">这一天没有安排动作。</p>}
          {template.missions.map((mission) => (
            <div key={mission.id} className="plan-mission">
              <h3>{mission.title}</h3>
              <ul>
                {mission.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    editing={Boolean(draft)}
                    onChange={(patch) => edit((d) => updateTask(d, task.id, patch))}
                    onRemove={() => edit((d) => removeTask(d, task.id))}
                  />
                ))}
              </ul>
            </div>
          ))}
          {draft && (
            <p className="micro muted">
              只能调整组数、次数和休息时间，或移除动作；移除已批准动作和增加跳跃组数都需要在保存时逐项确认。冲刺、投篮、运球和计时动作的内容不在这里修改。
            </p>
          )}
        </div>
      </section>

      <section className="card" aria-labelledby="history-title">
        <h2 id="history-title">
          <History size={18} aria-hidden="true" /> 版本历史
        </h2>
        <ul className="record-list version-list">
          {history.map((v) => (
            <li key={v.id}>
              <span className="version-badge">v{v.version}</span>
              <div>
                <strong>{v.title}</strong>
                <span>{formatInstant(v.createdAt, settings.timezone)}</span>
              </div>
              {v.id === active.id ? (
                <span className="chip">当前</span>
              ) : (
                <Button variant="ghost" label={`恢复为 v${v.version}`} onClick={() => setSaving({ after: structuredClone(v.days), title: `${v.title}（恢复 v${v.version}）` })}>
                  <RotateCcw size={16} />
                  恢复
                </Button>
              )}
            </li>
          ))}
        </ul>
        <p className="micro muted">恢复旧版本会另存为一个新版本，历史记录不会被改写。</p>
      </section>

      {saving && (
        <SavePlanDialog
          before={active.days}
          after={saving.after}
          defaultTitle={saving.title}
          onClose={() => setSaving(null)}
          onSaved={() => {
            setSaving(null);
            setDraft(null);
          }}
        />
      )}
    </>
  );
}

function TaskRow({ task, editing, onChange, onRemove }: { task: ExerciseTask; editing: boolean; onChange: (patch: TaskPatch) => void; onRemove: () => void }) {
  const exercise = exercises[task.exerciseId];
  const fields = editableFields(task);
  return (
    <li className="plan-task">
      <div>
        <strong>{exercise.name}</strong>
        <span className="muted">
          {task.dose}
          {task.rest ? ` · 休息 ${task.rest} 秒` : ''}
          {task.optional ? ' · 可选' : ''}
        </span>
      </div>
      {editing && (
        <div className="task-edit">
          {fields.sets && (
            <label>
              组数
              <select aria-label={`${exercise.name} 组数`} value={task.sets} onChange={(e) => onChange({ sets: Number(e.target.value) })}>
                {SET_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          {fields.reps && (
            <>
              <label>
                最少次数
                <input
                  aria-label={`${exercise.name} 最少次数`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  value={task.repsMin}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1)));
                    onChange({ repsMin: v, repsMax: Math.max(v, task.repsMax) });
                  }}
                />
              </label>
              <label>
                最多次数
                <input
                  aria-label={`${exercise.name} 最多次数`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  value={task.repsMax}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1)));
                    onChange({ repsMax: v, repsMin: Math.min(v, task.repsMin) });
                  }}
                />
              </label>
            </>
          )}
          {fields.rest && (
            <label>
              休息
              <select aria-label={`${exercise.name} 休息`} value={task.rest} onChange={(e) => onChange({ rest: Number(e.target.value) })}>
                {[...new Set([...REST_OPTIONS, task.rest])].sort((a, b) => a - b).map((s) => (
                  <option key={s} value={s}>
                    {s} 秒
                  </option>
                ))}
              </select>
            </label>
          )}
          <IconButton label={`从计划中移除 ${exercise.name}`} onClick={onRemove}>
            <X size={18} />
          </IconButton>
        </div>
      )}
    </li>
  );
}
