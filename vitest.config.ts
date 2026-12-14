import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({plugins:[react()],resolve:{alias:{'virtual:pwa-register/react':fileURLToPath(new URL('./tests/mocks/pwa-register-react.ts',import.meta.url))}},test:{environment:'jsdom',include:['tests/{unit,integration}/**/*.{test,spec}.{ts,tsx}'],setupFiles:['./tests/setup.ts']}});
