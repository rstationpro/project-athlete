import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Download, Upload } from 'lucide-react';
import { useState } from 'react';
import { ZodError } from 'zod';
import { useData } from '../../app/context';
import { Button, Modal } from '../../components/ui';
import { db } from '../../db/database';
import { repository } from '../../db/repository';
import { daysBetween, localDate } from '../../domain/time';
import type { Backup } from '../../types/schema';
import { downloadText } from '../data/format';

/** A backup older than this (or none at all) is flagged once there is data worth keeping. */
const BACKUP_STALE_DAYS = 14;

const readText = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('无法读取文件'));
    reader.readAsText(file);
  });

export function formatInstant(iso: string, timezone: string) {
  return new Date(iso).toLocaleString('zh-CN', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
}

export function BackupCard() {
  const { settings, sessions, measurements, run, toast } = useData();
  const photoCount = useLiveQuery(() => db.photos.count(), [], 0);
  const [pending, setPending] = useState<Backup | null>(null);
  const [replace, setReplace] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const today = localDate(new Date(), settings.timezone);
  const hasData = sessions.length + measurements.length + photoCount > 0;
  const stale = !settings.lastBackup || daysBetween(localDate(new Date(settings.lastBackup), settings.timezone), today) > BACKUP_STALE_DAYS;

  async function exportNow() {
    await run(async () => {
      const backup = await repository.exportBackup();
      downloadText(`project-athlete-backup-${today}.json`, JSON.stringify(backup), 'application/json');
      await repository.saveSettings({ lastBackup: backup.exportedAt });
    }, '已导出完整备份');
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await readText(file));
      setPending(repository.validateBackup(parsed));
      setReplace(false);
      setConfirmed(false);
    } catch (e) {
      toast(e instanceof SyntaxError || e instanceof ZodError ? '备份文件无效或版本不受支持，未写入任何数据。' : e instanceof Error ? e.message : '无法读取备份');
    }
  }

  async function restore() {
    if (!pending) return;
    const ok = await run(() => repository.importBackup(pending, replace ? 'replace' : 'merge'), replace ? '已用备份替换本机数据' : '已合并备份');
    if (ok) setPending(null);
  }

  return (
    <section className="card" aria-labelledby="backup-title">
      <h2 id="backup-title">数据备份</h2>
      <p className="muted micro">
        所有记录只保存在这台设备的浏览器中。清除浏览器数据、换手机或卸载应用都会丢失记录，请定期导出备份并妥善保存：备份包含训练、身体测量和进度照片，属于个人隐私。
      </p>
      <dl className="backup-status">
        <div>
          <dt>上次备份</dt>
          <dd>{settings.lastBackup ? formatInstant(settings.lastBackup, settings.timezone) : '从未备份'}</dd>
        </div>
        <div>
          <dt>本机记录</dt>
          <dd>
            训练 {sessions.length} · 测量 {measurements.length} · 照片 {photoCount}
          </dd>
        </div>
      </dl>
      {hasData && stale && (
        <p className="notice warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          {settings.lastBackup ? `距离上次备份已超过 ${BACKUP_STALE_DAYS} 天。` : '你还没有备份过数据。'}
        </p>
      )}
      <div className="button-row">
        <Button onClick={exportNow}>
          <Download size={18} />
          导出完整备份
        </Button>
        <label className="button secondary file-button">
          <Upload size={18} />
          从备份恢复
          <input
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {pending && (
        <Modal title="从备份恢复" onClose={() => setPending(null)}>
          <p>备份文件已通过校验。</p>
          <dl className="backup-status">
            <div>
              <dt>导出时间</dt>
              <dd>{formatInstant(pending.exportedAt, settings.timezone)}</dd>
            </div>
            <div>
              <dt>包含</dt>
              <dd>
                训练 {pending.sessions.length} · 测量 {pending.measurements.length} · 照片 {pending.photos.length} · 计划版本 {pending.planVersions.length}
              </dd>
            </div>
          </dl>
          <fieldset className="form-section">
            <legend>恢复方式</legend>
            <label className="choice">
              <input type="radio" name="restore-mode" checked={!replace} onChange={() => setReplace(false)} />
              <span>
                <strong>合并</strong>
                <small>保留本机记录，加入备份中的新记录；同一记录取较新的版本。如有同日期冲突，整个合并取消，不写入任何数据。</small>
              </span>
            </label>
            <label className="choice">
              <input type="radio" name="restore-mode" checked={replace} onChange={() => setReplace(true)} />
              <span>
                <strong>替换</strong>
                <small>删除本机全部记录，完全使用备份中的数据。</small>
              </span>
            </label>
          </fieldset>
          {replace && (
            <label className="choice danger-check">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
              <span>我已导出当前数据，或确认不再需要本机现有记录。</span>
            </label>
          )}
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setPending(null)}>
              取消
            </Button>
            <Button variant={replace ? 'danger' : 'primary'} disabled={replace && !confirmed} onClick={restore}>
              {replace ? '替换本机数据' : '合并备份'}
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}

export function ClearDataCard() {
  const { run } = useData();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  return (
    <section className="card danger-zone" aria-labelledby="clear-title">
      <h2 id="clear-title">清除本机数据</h2>
      <p className="muted micro">删除这台设备上的全部训练、测量、照片和设置，恢复为初始计划。此操作无法撤销。</p>
      <div>
        <Button variant="secondary" onClick={() => (setText(''), setOpen(true))}>
          清除所有数据…
        </Button>
      </div>
      {open && (
        <Modal title="清除所有数据？" onClose={() => setOpen(false)}>
          <p>建议先导出完整备份。清除后无法恢复，除非你有备份文件。</p>
          <label className="field">
            输入「清除」以确认
            <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          </label>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button
              variant="danger"
              disabled={text.trim() !== '清除'}
              onClick={async () => {
                if (await run(() => repository.clearAll(), '已清除本机数据')) setOpen(false);
              }}
            >
              永久清除
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}

