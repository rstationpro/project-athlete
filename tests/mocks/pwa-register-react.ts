// Test stand-in for vite-plugin-pwa's virtual module (the plugin only runs in Vite builds).
// Tests set `pwaState.needRefresh` before rendering to simulate a waiting update.
import { useState } from 'react';

export const pwaState = { needRefresh: false, updates: 0 };

export function useRegisterSW() {
  const needRefresh = useState(pwaState.needRefresh);
  const offlineReady = useState(false);
  return {
    needRefresh,
    offlineReady,
    updateServiceWorker: async () => {
      pwaState.updates++;
    },
  };
}
