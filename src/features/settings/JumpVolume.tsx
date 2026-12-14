import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../../app/context';
import { Button, Modal } from '../../components/ui';
import { repository } from '../../db/repository';

const CHECKS = [
  '最近两周完成的弹跳训练中，没有出现疼痛或不适。',
  '落地稳定、安静，膝盖没有内扣。',
  '脚踝、膝盖和跟腱目前没有不适或旧伤复发。',
];

/** Jump volume stays at the protective two sets until the user explicitly confirms; revoking is one tap. */
export function JumpVolumeCard() {
  const { settings, run } = useData();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<boolean[]>(CHECKS.map(() => false));
  const approved = settings.jumpVolumeApproved;

  return (
    <section className="card" aria-labelledby="jump-title">
      <h2 id="jump-title">弹跳训练量</h2>
      <p className="jump-status">
        <ShieldCheck size={18} aria-hidden="true" />
        <strong>{approved ? '已确认：使用计划中的完整组数' : '初始保护：每个弹跳动作最多 2 组'}</strong>
      </p>
      <p className="muted micro">
        {approved
          ? '从下一次开始的训练起使用完整组数（例如 3 × 3）。如果出现疼痛或状态下降，随时恢复保护。'
          : '计划中超过 2 组的弹跳动作，在你明确确认前一直按 2 组安排，两周后也不会自动增加。冲刺不受此限制。已经开始的训练不会改变。'}
      </p>
      <div>
        {approved ? (
          <Button variant="secondary" onClick={() => run(() => repository.saveSettings({ jumpVolumeApproved: false }), '已恢复弹跳初始保护')}>
            恢复 2 组保护
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => (setChecked(CHECKS.map(() => false)), setOpen(true))}>
            确认使用完整组数…
          </Button>
        )}
      </div>
      {open && (
        <Modal title="确认弹跳训练量" onClose={() => setOpen(false)}>
          <p>只有以下情况全部属实时再确认。这是你的自我评估，不是医疗判断；如有疑问，请咨询专业人士。</p>
          {CHECKS.map((text, i) => (
            <label className="choice" key={text}>
              <input type="checkbox" checked={checked[i]} onChange={(e) => setChecked((c) => c.map((v, j) => (j === i ? e.target.checked : v)))} />
              <span>{text}</span>
            </label>
          ))}
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button
              disabled={!checked.every(Boolean)}
              onClick={async () => {
                if (await run(() => repository.saveSettings({ jumpVolumeApproved: true }), '已确认完整弹跳组数')) setOpen(false);
              }}
            >
              确认完整组数
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
