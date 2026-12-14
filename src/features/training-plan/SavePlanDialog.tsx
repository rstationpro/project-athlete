import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../../app/context';
import { Button, Modal } from '../../components/ui';
import { repository } from '../../db/repository';
import { planDiff, type PlanChange } from '../../domain/plan';
import type { DailyWorkoutTemplate } from '../../types/schema';

const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

function ChangeList({ changes }: { changes: PlanChange[] }) {
  return (
    <ul className="change-list">
      {changes.map((c) => (
        <li key={`${c.day}-${c.taskId}`}>
          <strong>
            {WEEKDAYS[c.day]} · {c.name}
          </strong>
          <span>
            {c.from} → {c.to}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Confirms a new plan version. Removing approved exercises and adding jump sets each need their own
 * explicit tick, so neither can happen silently. Plan versions are append-only.
 */
export function SavePlanDialog({
  before,
  after,
  defaultTitle,
  onClose,
  onSaved,
}: {
  before: DailyWorkoutTemplate[];
  after: DailyWorkoutTemplate[];
  defaultTitle: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { run, settings } = useData();
  const diff = planDiff(before, after);
  const [title, setTitle] = useState(defaultTitle);
  const [removalsOk, setRemovalsOk] = useState(false);
  const [jumpsOk, setJumpsOk] = useState(false);
  const total = diff.removed.length + diff.added.length + diff.jumpIncreases.length + diff.changed.length;
  const ready = total > 0 && title.trim() && (!diff.removed.length || removalsOk) && (!diff.jumpIncreases.length || jumpsOk);

  return (
    <Modal title="保存为新计划版本" onClose={onClose}>
      {total === 0 ? (
        <p>与当前版本相比没有变化。</p>
      ) : (
        <>
          <p className="muted micro">新版本从今天所在的周期开始生效；已经开始的训练保留原来的内容，旧版本会保留在历史中。</p>
          {diff.changed.length > 0 && (
            <section className="change-group">
              <h3>调整 {diff.changed.length} 项</h3>
              <ChangeList changes={diff.changed} />
            </section>
          )}
          {diff.added.length > 0 && (
            <section className="change-group">
              <h3>加入 {diff.added.length} 个动作</h3>
              <ChangeList changes={diff.added} />
            </section>
          )}
          {diff.removed.length > 0 && (
            <section className="change-group warning">
              <h3>
                <AlertTriangle size={16} aria-hidden="true" /> 移除 {diff.removed.length} 个已批准动作
              </h3>
              <ChangeList changes={diff.removed} />
              <label className="choice">
                <input type="checkbox" checked={removalsOk} onChange={(e) => setRemovalsOk(e.target.checked)} />
                <span>我确认从计划中移除以上动作。</span>
              </label>
            </section>
          )}
          {diff.jumpIncreases.length > 0 && (
            <section className="change-group warning">
              <h3>
                <AlertTriangle size={16} aria-hidden="true" /> 增加跳跃组数 {diff.jumpIncreases.length} 项
              </h3>
              <ChangeList changes={diff.jumpIncreases} />
              {!settings.jumpVolumeApproved && <p className="micro muted">你还没有确认完整弹跳训练量，开始训练时这些动作仍按最多 2 组执行。</p>}
              <label className="choice">
                <input type="checkbox" checked={jumpsOk} onChange={(e) => setJumpsOk(e.target.checked)} />
                <span>我确认增加跳跃训练强度。</span>
              </label>
            </section>
          )}
          <label className="field">
            版本名称
            <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>
        </>
      )}
      <div className="modal-actions">
        <Button variant="secondary" onClick={onClose}>
          取消
        </Button>
        <Button
          disabled={!ready}
          onClick={async () => {
            if (await run(() => repository.savePlan(after, title), '已保存新计划版本')) onSaved();
          }}
        >
          保存新版本
        </Button>
      </div>
    </Modal>
  );
}
