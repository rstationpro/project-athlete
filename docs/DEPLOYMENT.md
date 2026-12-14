# Deployment

Local: npm ci; npm run dev -- --host 0.0.0.0. Production: npm run build; npm run preview. GitHub Pages base /REPOSITORY/ (root user site uses /). Hash routing preserves page refresh.

The workflow checks every push/PR and publishes only via manual workflow_dispatch deploy=true, using the github-pages environment. First create a repository only with user authorization, add remote, push, enable Settings → Pages → GitHub Actions, then dispatch. Do not claim hosting until verified.

On iPhone use Safari → 分享 → 添加到主屏幕. HTTPS is required for service workers except localhost. Complete first online load and wait for offline-ready indicator before disconnecting. Back up before changing host or browser.
