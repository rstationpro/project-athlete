import { RefreshCw, WifiOff } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../components/ui';

/**
 * Offers a waiting app update, and says once when the app has been cached for offline use. Mounted once for the
 * whole app; hidden during a workout (focus mode) so a reload never interrupts training, and shown again afterwards.
 */
export function UpdatePrompt({ deferred }: { deferred: boolean }) {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();
  if (deferred) return null;
  if (needRefresh)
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
  if (offlineReady)
    return (
      <div className="update-banner" role="status">
        <WifiOff size={18} aria-hidden="true" />
        <span>已可离线使用：应用已保存到本机，断网也能打开和记录训练。</span>
        <div className="button-row">
          <Button variant="secondary" onClick={() => setOfflineReady(false)}>
            知道了
          </Button>
        </div>
      </div>
    );
  return null;
}
