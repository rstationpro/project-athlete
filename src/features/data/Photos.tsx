import { useLiveQuery } from 'dexie-react-hooks';
import { ImagePlus, Lock, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ZodError } from 'zod';
import { useData } from '../../app/context';
import { Button, IconButton, Modal } from '../../components/ui';
import { db } from '../../db/database';
import { repository } from '../../db/repository';
import { localDate, nowISO } from '../../domain/time';
import type { ProgressPhoto } from '../../types/schema';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_EDGE = 1600;

const readAsDataURL = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('无法读取照片'));
    reader.readAsDataURL(blob);
  });

/** Reads a chosen image, downscaling large photos to JPEG where the browser supports it. */
export async function preparePhoto(file: File): Promise<string> {
  if (!ACCEPTED.includes(file.type)) throw new Error('仅支持 JPEG、PNG 或 WebP 照片');
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        return canvas.toDataURL('image/jpeg', 0.85);
      }
      bitmap.close();
    } catch {
      // Fall back to the original file below.
    }
  }
  return readAsDataURL(file);
}

export function Photos() {
  const { settings, run, toast } = useData();
  const photos = useLiveQuery(() => db.photos.orderBy('date').reverse().toArray(), [], []);
  const [draft, setDraft] = useState<{ data: string; date: string; note: string } | null>(null);
  const [removing, setRemoving] = useState<ProgressPhoto | null>(null);
  const today = localDate(new Date(), settings.timezone);

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      setDraft({ data: await preparePhoto(file), date: today, note: '' });
    } catch (e) {
      toast(e instanceof Error ? e.message : '无法读取照片');
    }
  }

  async function save() {
    if (!draft) return;
    const now = nowISO();
    const photo = { id: crypto.randomUUID(), date: draft.date, data: draft.data, note: draft.note.trim(), createdAt: now, updatedAt: now };
    const ok = await run(async () => {
      try {
        await repository.addPhoto(photo);
      } catch (e) {
        throw new Error(e instanceof ZodError ? '照片格式或大小不受支持（最大约 6 MB）' : '保存照片失败，请检查存储空间');
      }
    }, '已保存照片');
    if (ok) setDraft(null);
  }

  return (
    <div className="card">
      <div className="card-actions">
        <p className="muted micro">
          <Lock size={14} aria-hidden="true" /> 照片只保存在这台设备的浏览器里，不会上传。
        </p>
        <label className="button primary file-button">
          <ImagePlus size={18} />
          添加照片
          <input
            type="file"
            accept={ACCEPTED.join(',')}
            className="visually-hidden"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {photos.length ? (
        <ul className="photo-grid">
          {photos.map((p) => (
            <li key={p.id}>
              <img src={p.data} alt={`${p.date} 的进度照片${p.note ? `：${p.note}` : ''}`} loading="lazy" />
              <div>
                <span>
                  <strong>{p.date}</strong>
                  {p.note && <small>{p.note}</small>}
                </span>
                <IconButton label={`删除 ${p.date} 的照片`} onClick={() => setRemoving(p)}>
                  <Trash2 size={18} />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="micro muted">还没有进度照片。</p>
      )}
      {draft && (
        <Modal title="保存进度照片" onClose={() => setDraft(null)}>
          <img className="photo-preview" src={draft.data} alt="待保存的照片预览" />
          <label className="field">
            日期
            <input type="date" value={draft.date} max={today} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          <label className="field">
            备注
            <input value={draft.note} maxLength={500} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setDraft(null)}>
              取消
            </Button>
            <Button onClick={save} disabled={!draft.date || draft.date > today}>
              保存照片
            </Button>
          </div>
        </Modal>
      )}
      {removing && (
        <Modal title="删除这张照片？" onClose={() => setRemoving(null)}>
          <p>
            {removing.date}
            {removing.note ? `：${removing.note}` : ''}
          </p>
          <p className="muted micro">删除后无法撤销。如需保留，请先在「我的」导出备份。</p>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (await run(() => repository.deletePhoto(removing.id), '已删除照片')) setRemoving(null);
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
