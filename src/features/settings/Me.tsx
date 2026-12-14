import { Lock } from 'lucide-react';
import { useData } from '../../app/context';
import { BackupCard, ClearDataCard } from './Backup';
import { JumpVolumeCard } from './JumpVolume';
import { SettingsForm } from './SettingsForm';

export function Me() {
  const { settings } = useData();
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">SETTINGS</p>
          <h1>我的</h1>
          <p className="muted">{settings.nickname} · 数据、训练保护与偏好设置。</p>
        </div>
      </div>
      <div className="me-layout">
        <BackupCard />
        <JumpVolumeCard />
        <SettingsForm key={settings.updatedAt} />
        <ClearDataCard />
      </div>
      <p className="micro muted privacy-note">
        <Lock size={14} aria-hidden="true" /> 没有账号、没有服务器、没有统计追踪。数据只在你导出时离开这台设备。
      </p>
    </>
  );
}
