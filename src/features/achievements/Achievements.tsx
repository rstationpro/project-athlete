import { Lock, Medal, ShieldCheck, Trophy } from 'lucide-react';
import { useData } from '../../app/context';
import { EmptyState, LevelIndicator, Metric, SectionHeading, XPProgressBar } from '../../components/ui';
import { adherenceSummary, currentRecords, ledgerHistory, orderedAchievements, type RewardKind } from '../../domain/achievements';
import { levelForXP, streaks } from '../../domain/gamification';
import { localDate } from '../../domain/time';

const KIND_LABELS: Record<RewardKind, string> = { mission: '任务', daily: '每日', weekly: '每周', other: '校正' };
const LEDGER_LIMIT = 30;

const formatProgress = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

export function Achievements() {
  const { settings, sessions, ledger, records, achievements, cycles, overrides } = useData();
  const today = localDate(new Date(), settings.timezone);
  const start = cycles[0]?.startDate ?? today;
  const totalXP = ledger.reduce((n, t) => n + t.delta, 0);
  const level = levelForXP(totalXP);
  const streak = streaks(sessions, today, start, overrides);
  const adherence = adherenceSummary(sessions, overrides, start, today);
  const list = orderedAchievements(achievements);
  const unlocked = list.filter((a) => a.unlockedAt).length;
  const recordRows = currentRecords(records, settings);
  const history = ledgerHistory(ledger, settings.timezone);

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">THE PROGRESS</p>
          <h1>成就</h1>
          <p className="muted">只来自你的真实训练记录。</p>
        </div>
        <LevelIndicator level={level.level} rank={level.rank} />
      </div>

      <div className="progress-layout">
        <section className="card evolution-card" aria-label="等级">
          <p className="eyebrow">BUILD YOURSELF.</p>
          <div className="level-big">
            {String(level.level).padStart(2, '0')}
            <span>
              LEVEL
              <br />
              {level.rank}
            </span>
          </div>
          <div className="row between">
            <span>累计经验 {totalXP} XP</span>
            <span className="lime">
              {level.current} / {level.next} XP
            </span>
          </div>
          <XPProgressBar current={level.current} next={level.next} />
          <p className="micro muted">等级与称号只是训练记录的游戏进度，不代表体能水平，也不是任何认证。</p>
        </section>

        <section className="card" aria-label="训练依从">
          <SectionHeading title="训练依从" />
          <div className="stats-grid">
            <Metric label="本周训练日" value={`${adherence.weekDone}/${adherence.weekTotal}`} />
            <Metric label="已到期依从率" value={adherence.rate === null ? '—' : adherence.rate} unit={adherence.rate === null ? undefined : '%'} />
            <Metric label="连续坚持" value={streak.current} unit="训练日" />
            <Metric label="最长连续" value={streak.longest} unit="训练日" />
          </div>
          <dl className="adherence-breakdown">
            <div>
              <dt>完整完成</dt>
              <dd>{adherence.completed}</dd>
            </div>
            <div>
              <dt>安全调整</dt>
              <dd>{adherence.adjusted}</dd>
            </div>
            <div>
              <dt>未达成</dt>
              <dd>{adherence.missed}</dd>
            </div>
          </dl>
          <p className="micro muted">
            <ShieldCheck size={14} aria-hidden="true" /> 安全调整计入依从，但不计入动作完成和任务经验。可选恢复日不会中断连续。
          </p>
        </section>
      </div>

      <SectionHeading eyebrow="ACHIEVEMENTS" title="成就徽章" action={<span className="muted micro">已解锁 {unlocked} / {list.length}</span>} />
      <ul className="achievement-grid">
        {list.map((a) => (
          <li key={a.id} className={`achievement ${a.unlockedAt ? 'unlocked' : ''}`}>
            <span className="achievement-icon" aria-hidden="true">
              {a.unlockedAt ? <Trophy size={22} /> : <Lock size={20} />}
            </span>
            <div className="achievement-body">
              <strong>{a.title}</strong>
              <span>{a.description}</span>
              <div
                className="achievement-track"
                role="progressbar"
                aria-label={`${a.title}进度`}
                aria-valuemin={0}
                aria-valuemax={a.target}
                aria-valuenow={a.progress}
              >
                <span style={{ width: `${Math.min(100, (a.progress / a.target) * 100)}%` }} />
              </div>
              <small>
                {a.unlockedAt
                  ? `${localDate(new Date(a.unlockedAt), settings.timezone)} 解锁`
                  : `${formatProgress(a.progress)} / ${formatProgress(a.target)}`}
              </small>
            </div>
          </li>
        ))}
      </ul>

      <SectionHeading eyebrow="PERSONAL RECORDS" title="个人纪录" />
      {recordRows.length ? (
        <ul className="record-list">
          {recordRows.map((r) => (
            <li key={r.key}>
              <Medal size={20} aria-hidden="true" className="lime" />
              <div>
                <strong>{r.label}</strong>
                <span>
                  {r.date} · 协议：{r.protocol || '未注明'}
                </span>
              </div>
              <div className="record-value">
                <strong>
                  {r.value}
                  <small>{r.unit}</small>
                </strong>
                <span>{r.previous === null ? '首次基线' : `前值 ${r.previous} · 突破 ${r.improvements} 次`}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="还没有可比较的纪录。" description="使用相同动作、负重口径或测量协议记录后，这里才会出现个人纪录。" />
      )}

      <SectionHeading
        eyebrow="XP LEDGER"
        title="经验流水"
        action={history.length > LEDGER_LIMIT ? <span className="muted micro">最近 {LEDGER_LIMIT} 条</span> : undefined}
      />
      {history.length ? (
        <ul className="ledger-list">
          {history.slice(0, LEDGER_LIMIT).map((h) => (
            <li key={h.id}>
              <span className="chip muted">{KIND_LABELS[h.kind]}</span>
              <div>
                <strong>{h.label}</strong>
                <span>{h.date}</span>
              </div>
              <strong className={h.delta > 0 ? 'lime' : 'muted'}>{h.delta > 0 ? `+${h.delta}` : `−${Math.abs(h.delta)}`}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="还没有经验记录。" description="完成第一个任务后，经验流水会出现在这里。" />
      )}
      <p className="footnote">流水只追加：撤销会新增一条负向校正，不会删除历史。</p>
    </>
  );
}
