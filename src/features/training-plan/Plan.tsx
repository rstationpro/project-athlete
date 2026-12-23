import { ArrowRightLeft, CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../../app/context';
import { PREVIOUS_MONDAY_TITLE } from '../../data/program';
import { Button, IconButton, Modal } from '../../components/ui';
import { repository } from '../../db/repository';
import { cycleEnd, resolvePlanDay } from '../../domain/plan';
import { addDays, dayIndex, localDate, weekStart } from '../../domain/time';
import { adherent } from '../../domain/training';
import type { TrainingCycle } from '../../types/schema';
import { PlanEditor } from './PlanEditor';

const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const TYPE_LABELS = { gym: '健身房', basketball: '篮球', recovery: '恢复' } as const;

/** Mondays around a date, for choosing a cycle start without invalid options. */
const mondays = (center: string, before: number, after: number) =>
  Array.from({ length: before + after + 1 }, (_, i) => addDays(weekStart(center), (i - before) * 7));

export function Plan() {
  const { settings, cycles, plans, overrides } = useData();
  const today = localDate(new Date(), settings.timezone);
  const current = resolvePlanDay(today, cycles, plans, overrides);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">THE PLAN</p>
          <h1>训练计划</h1>
          <p className="muted">每次修改都会保存为新版本；已开始的训练保持原样。</p>
        </div>
      </div>
      {current.plan.days[0].title === PREVIOUS_MONDAY_TITLE && <NewMondayCard />}
      <div className="plan-layout">
        <CycleCard cycle={current.cycle} week={current.week} planTitle={`v${current.plan.version} · ${current.plan.title}`} />
        <WeekSchedule />
      </div>
      <PlanEditor key={current.plan.id} active={current.plan} />
    </>
  );
}

/** Saved plans are copies, so a new default Monday is offered instead of being changed silently. */
function NewMondayCard() {
  const { run } = useData();
  const [busy, setBusy] = useState(false);
  return (
    <section className="card plan-card" aria-labelledby="new-monday-title">
      <h2 id="new-monday-title">新的周一：全身力量</h2>
      <p>加入中等重量深蹲 3 × 5 和偏轻的罗马尼亚硬拉 2 × 8，去掉平板哑铃卧推和二头肌弯举，热身增加臀桥和深蹲。</p>
      <p className="micro muted">只替换周一，包括你对周一做过的修改。其他日子和已开始的训练不变，旧版本随时可以恢复。要补记以前的周一，请先补记再更新。</p>
      <Button
        className="full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await run(() => repository.adoptDefaultMonday(), '已换成新的周一');
          setBusy(false);
        }}
      >
        换成新的周一
      </Button>
    </section>
  );
}

function CycleCard({ cycle, week, planTitle }: { cycle: TrainingCycle | undefined; week: number; planTitle: string }) {
  const { cycles, run } = useData();
  const [editing, setEditing] = useState<'start' | 'new' | null>(null);
  const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const last = sorted.at(-1);
  const nextStart = last ? addDays(cycleEnd(last), 1) : weekStart(new Date().toISOString().slice(0, 10));
  const [start, setStart] = useState('');
  const [title, setTitle] = useState('');
  if (!cycle) return null;
  const status = week < 1 ? '尚未开始' : week > cycle.weeks ? '周期已结束' : `第 ${week} / ${cycle.weeks} 周`;

  return (
    <section className="card" aria-labelledby="cycle-title">
      <p className="eyebrow">CURRENT CYCLE</p>
      <h2 id="cycle-title">{cycle.title}</h2>
      <dl className="backup-status">
        <div>
          <dt>时间</dt>
          <dd>
            {cycle.startDate} — {cycleEnd(cycle)}
          </dd>
        </div>
        <div>
          <dt>进度</dt>
          <dd>{status}</dd>
        </div>
        <div>
          <dt>计划版本</dt>
          <dd>{planTitle}</dd>
        </div>
      </dl>
      <div className="button-row">
        <Button variant="secondary" onClick={() => (setStart(cycle.startDate), setEditing('start'))}>
          调整开始日期
        </Button>
        <Button variant="secondary" onClick={() => (setStart(nextStart), setTitle(`第 ${sorted.length + 1} 训练周期`), setEditing('new'))}>
          <CalendarPlus size={18} />
          新建周期
        </Button>
      </div>
      {sorted.length > 1 && (
        <p className="micro muted">
          共 {sorted.length} 个周期：{sorted.map((c) => `${c.title}（${c.startDate} 起）`).join('；')}
        </p>
      )}
      {editing === 'start' && (
        <Modal title="调整周期开始日期" onClose={() => setEditing(null)}>
          <label className="field">
            开始于（周一）
            <select value={start} onChange={(e) => setStart(e.target.value)}>
              {mondays(cycle.startDate, 8, 8).map((d) => (
                <option key={d} value={d}>
                  {d}
                  {d === cycle.startDate ? '（当前）' : ''}
                </option>
              ))}
            </select>
          </label>
          <p className="micro muted">周数会按新的开始日期重新计算。开始日期不能晚于本周期已有的训练记录，也不能与其他周期重叠。</p>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              取消
            </Button>
            <Button
              disabled={start === cycle.startDate}
              onClick={async () => {
                if (await run(() => repository.setCycleStart(cycle.id, start), '已调整周期开始日期')) setEditing(null);
              }}
            >
              保存
            </Button>
          </div>
        </Modal>
      )}
      {editing === 'new' && (
        <Modal title="新建训练周期" onClose={() => setEditing(null)}>
          <label className="field">
            名称
            <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            开始于（周一）
            <select value={start} onChange={(e) => setStart(e.target.value)}>
              {mondays(nextStart, 0, 12).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <p className="micro muted">新周期为 12 周，使用最新的计划版本，最早从上一个周期结束后开始。</p>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              取消
            </Button>
            <Button
              onClick={async () => {
                if (await run(() => repository.createCycle(start, title), '已新建训练周期')) setEditing(null);
              }}
            >
              创建周期
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function WeekSchedule() {
  const { settings, cycles, plans, overrides, sessions, run } = useData();
  const today = localDate(new Date(), settings.timezone);
  const [offset, setOffset] = useState(0);
  const [moving, setMoving] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const monday = addDays(weekStart(today), offset * 7);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  return (
    <section className="card" aria-labelledby="week-title">
      <div className="card-actions">
        <h2 id="week-title">
          {offset === 0 ? '本周安排' : `${monday} 当周`}
        </h2>
        <div className="button-row">
          <IconButton label="上一周" onClick={() => setOffset((o) => o - 1)}>
            <ChevronLeft size={18} />
          </IconButton>
          <Button variant="ghost" disabled={offset === 0} onClick={() => setOffset(0)}>
            本周
          </Button>
          <IconButton label="下一周" onClick={() => setOffset((o) => o + 1)}>
            <ChevronRight size={18} />
          </IconButton>
        </div>
      </div>
      <ul className="record-list schedule-list">
        {dates.map((date) => {
          const day = resolvePlanDay(date, cycles, plans, overrides);
          const session = sessions.find((s) => s.date === date);
          const template = day.template;
          const status = session
            ? adherent(session)
              ? '已完成'
              : '已开始'
            : date < today && template && template.type !== 'recovery'
              ? '未训练'
              : date === today
                ? '今天'
                : '';
          const movable = !session && template && template.type !== 'recovery' && date >= today;
          return (
            <li key={date} className={date === today ? 'is-today' : ''}>
              <span className="schedule-date">
                <strong>{WEEKDAYS[dayIndex(date)]}</strong>
                <small>{date.slice(5)}</small>
              </span>
              <div>
                {template ? (
                  <strong>
                    <span className={`chip type-${template.type}`}>{TYPE_LABELS[template.type]}</span> {template.title}
                  </strong>
                ) : (
                  <strong className="muted">无训练</strong>
                )}
                <span>
                  {[status, day.override?.reason].filter(Boolean).join(' · ') || ' '}
                </span>
              </div>
              {movable ? (
                <IconButton label={`移动 ${date} 的训练`} onClick={() => (setTarget(''), setMoving(date))}>
                  <ArrowRightLeft size={18} />
                </IconButton>
              ) : (
                <span />
              )}
            </li>
          );
        })}
      </ul>
      {moving && (
        <Modal title={`移动 ${moving} 的训练`} onClose={() => setMoving(null)}>
          <label className="field">
            移到
            <input type="date" value={target} min={today} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <p className="micro muted">只能移到恢复日或没有安排的日期，且那天还没有训练记录。原日期会变为无训练；完成后按原计划日期计算周奖励。</p>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setMoving(null)}>
              取消
            </Button>
            <Button
              disabled={!target || target === moving}
              onClick={async () => {
                if (await run(() => repository.reschedule(moving, target), `已移到 ${target.slice(5).replace('-', '/')}`)) setMoving(null);
              }}
            >
              移动训练
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
