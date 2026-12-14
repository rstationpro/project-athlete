import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../components/ui';

/**
 * Offers a waiting app update. Mounted once for the whole app; hidden during a workout (focus mode)
 * so a reload never interrupts training, and shown again afterwards.
 */
export function UpdatePrompt({ deferred }: { deferred: boolean }) {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh || deferred) return null;
  return (
    <div className="update-banner" role="status">
      <RefreshCw size={18} aria-hidden="true" />
      <span>新版本已就绪。更新会重新载入页面，本机数据不受影响。</span>
      <div className="button-row">
        <Button variant="ghost" onClick={() => setNeedRefresh(false)}>
          稍后
        </Button>
        <Button onClick={() => void updateServiceWorker(true)}>更新</Button>
      </div>
    </div>
  );
}
