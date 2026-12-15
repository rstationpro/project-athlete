# PROJECT ATHLETE

一个本地优先的个人训练应用（简体中文）：每周三天健身房、三天篮球、周日可选恢复。
训练记录、身体测量和照片只保存在你自己的浏览器（IndexedDB）里，没有账号、没有服务器、没有统计追踪。

A local-first, Simplified Chinese personal training app (PWA). All records stay in the browser; no backend,
account or telemetry. Works offline after the first visit and can be added to the iPhone home screen.

![Today screen](docs/screenshots/mobile-today.jpg)

## Run locally

```sh
npm ci
npm run build
npx vite preview --port 4173   # http://localhost:4173/
```

## Checks

```sh
npm run check      # lint, strict typecheck, unit + integration tests, production build
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium webkit   # first time only
npm run test:e2e   # Playwright e2e in Chromium and WebKit
```

Deployment, testing results, decisions and known limitations are in [`docs/`](docs). Screenshots use synthetic data only.
Back up from 我的 → 导出完整备份 before clearing browser data or switching devices.
