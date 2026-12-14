import { Activity, Clock, Dumbbell, Target } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../../app/context';
import { Metric, SectionHeading } from '../../components/ui';
import { aggregate, filterDates } from '../../domain/analytics';
import { RANGE_LABELS, earliestDate, latestValues, rangeWeeks, shootingByDrill, weeklyPoints, type Range } from '../../domain/dataViews';
import { addDays, fromKg, localDate } from '../../domain/time';
import { fixed, placesFor, toDisplay, unitFor } from './format';
import { Measurements } from './Measurements';
import { Photos } from './Photos';
import { WeeklyChart } from './WeeklyChart';
import { WeeklyReportCard } from './WeeklyReport';

const RANGES: Range[] = ['4w', '12w', 'all'];

export function Data() {
  const { settings, sessions, measurements } = useData();
  const [range, setRange] = useState<Range>('4w');
  const today = localDate(new Date(), settings.timezone);
  const weeks = rangeWeeks(range, today, earliestDate(sessions, measurements));
  const points = weeklyPoints(weeks, sessions, measurements);
  const end = addDays(weeks.at(-1)!, 6);
  const inRange = filterDates(sessions, weeks[0], end);
  const totals = aggregate(inRange);
  const drills = shootingByDrill(inRange);
  const latest = latestValues(filterDates(measurements, weeks[0], end));
  const wu = settings.weightUnit;
  const chart = (pick: (p: (typeof points)[number]) => number | null, detail?: (p: (typeof points)[number]) => string) =>
    points.map((p) => ({ label: p.label, value: pick(p), detail: detail?.(p) }));
  const shown = (kinds: string[]) => latest.filter((v) => kinds.includes(v.kind));

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">THE DATA</p>
          <h1>数据</h1>
          <p className="muted">只统计你实际记录的训练与测量。</p>
        </div>
      </div>

      <div className="segmented data-range" role="group" aria-label="统计范围">
        {RANGES.map((r) => (
          <button key={r} className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>
            {RANGE_LABELS[r]}
          </button>
        ))}
      </div>
      <p className="muted micro range-caption">
        {weeks[0]} — {end} · 共 {weeks.length} 周
      </p>

      <div className="stats-grid data-kpis" aria-label="范围汇总">
        <Metric icon={<Clock size={18} />} label="训练时长" value={Math.round(totals.seconds / 60)} unit="分钟" />
        <Metric icon={<Activity size={18} />} label="达成训练日" value={totals.completed} unit={`/ ${inRange.length}`} />
        <Metric icon={<Target size={18} />} label="完成动作" value={totals.tasks} />
        <Metric icon={<Dumbbell size={18} />} label="力量训练量" value={fixed(fromKg(totals.volume, wu), 0)} unit={`${wu}·次`} />
      </div>

      <div className="data-grid">
        <section className="card" aria-labelledby="cat-time">
          <h2 id="cat-time">训练量与时长</h2>
          <WeeklyChart
            title="每周训练时长"
            unit="分钟"
            kind="column"
            points={chart((p) => p.minutes, (p) => `${p.sessions} 次训练 · 达成 ${p.adherent}`)}
            empty="这段时间还没有训练计时。"
          />
        </section>

        <section className="card" aria-labelledby="cat-strength">
          <h2 id="cat-strength">力量</h2>
          <WeeklyChart
            title="每周力量训练量"
            unit={`${wu}·次`}
            kind="column"
            points={chart((p) => Math.round(fromKg(p.volumeKg, wu)), (p) => `${p.strengthSets} 组`)}
            empty="这段时间还没有力量组记录。"
          />
          <p className="micro muted">训练量 = 记录负重 × 次数，按各动作的负重口径（单只哑铃或总重量）累计，只适合与自己比较。</p>
        </section>

        <section className="card" aria-labelledby="cat-shooting">
          <h2 id="cat-shooting">投篮</h2>
          <WeeklyChart
            title="每周出手数"
            unit="次"
            kind="column"
            points={chart((p) => p.attempted, (p) => `命中 ${p.made}`)}
            empty="这段时间还没有投篮记录。"
          />
          {drills.length > 0 && (
            <table className="data-table">
              <caption>命中率（仅同一练习、同一协议可比较）</caption>
              <thead>
                <tr>
                  <th scope="col">练习 · 协议</th>
                  <th scope="col">命中 / 出手</th>
                  <th scope="col">命中率</th>
                </tr>
              </thead>
              <tbody>
                {drills.map((d) => (
                  <tr key={`${d.drill}|${d.protocol}`}>
                    <th scope="row">
                      {d.drill}
                      <span className="muted"> · {d.protocol || '未填写协议'}</span>
                    </th>
                    <td>
                      {d.made} / {d.attempted}
                    </td>
                    <td>{fixed(d.percentage ?? 0)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card" aria-labelledby="cat-handling">
          <h2 id="cat-handling">运球</h2>
          <WeeklyChart
            title="每周运球时长"
            unit="分钟"
            kind="column"
            points={chart((p) => p.handlingMinutes, (p) => `弱侧 ${fixed(p.weakMinutes)} 分钟 · 失误 ${p.errors}`)}
            empty="这段时间还没有运球计时。"
          />
        </section>

        <section className="card" aria-labelledby="cat-jump">
          <h2 id="cat-jump">弹跳与爆发</h2>
          <WeeklyChart
            title="每周跳跃次数"
            unit="次"
            kind="column"
            points={chart((p) => p.jumps)}
            empty="这段时间还没有跳跃组记录。"
          />
          <LatestList values={shown(['jump', 'seconds'])} empty="还没有弹跳或冲刺测试。测试结果只与同一协议比较。" />
        </section>

        <section className="card" aria-labelledby="cat-body">
          <h2 id="cat-body">身体测量</h2>
          <WeeklyChart
            title="每周平均体重"
            unit={wu}
            kind="line"
            points={chart(
              (p) => (p.weightKg === null ? null : Number(fixed(fromKg(p.weightKg, wu)))),
              (p) => `${p.weighIns} 次称重`,
            )}
            empty="一周内称重 3 次及以上才显示周平均体重。"
            format={(v) => fixed(v)}
          />
          <LatestList values={shown(['weight', 'girth', 'percent'])} empty="还没有身体测量。" />
        </section>
      </div>

      <section className="data-section">
        <SectionHeading eyebrow="MEASUREMENTS" title="测量记录" />
        <Measurements />
      </section>

      <section className="data-section">
        <SectionHeading eyebrow="PHOTOS" title="进度照片" />
        <Photos />
      </section>

      <section className="data-section">
        <SectionHeading eyebrow="WEEKLY REPORT" title="周报告" />
        <WeeklyReportCard />
      </section>
    </>
  );
}

function LatestList({ values, empty }: { values: ReturnType<typeof latestValues>; empty: string }) {
  const { settings } = useData();
  if (!values.length) return <p className="micro muted">{empty}</p>;
  return (
    <dl className="latest-values">
      {values.map((v) => {
        const unit = unitFor(v.kind, settings);
        return (
          <div key={v.field}>
            <dt>{v.label}</dt>
            <dd>
              <strong>{fixed(toDisplay(v.kind, v.value, settings), placesFor(unit))}</strong> <small>{unit}</small>
            </dd>
            <dd className="muted">
              {v.date}
              {(v.kind === 'jump' || v.kind === 'seconds') && v.protocol ? ` · ${v.protocol}` : ''}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
