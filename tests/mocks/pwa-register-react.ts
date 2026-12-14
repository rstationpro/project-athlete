// Test stand-in for vite-plugin-pwa's virtual module (the plugin only runs in Vite builds).
// Tests set `pwaState.needRefresh` (a waiting update) or `pwaState.offlineReady` (app precached) before rendering.
import { useState } from 'react';

export const pwaState = { needRefresh: false, offlineReady: false, updates: 0 };

export function useRegisterSW() {
  const needRefresh = useState(pwaState.needRefresh);
  const offlineReady = useState(pwaState.offlineReady);
  return {
    needRefresh,
    offlineReady,
    updateServiceWorker: async () => {
      pwaState.updates++;
    },
  };
}
