# Deployment

## Run it on this computer

```sh
npm ci
npm run build
npx vite preview --port 4173      # open http://localhost:4173/
```

`npm run dev` starts the development server instead (no service worker). On localhost the service worker works
without HTTPS, so the offline behaviour can be tried there.

To open it from a phone on the same Wi-Fi, add `--host` to the preview command and use the network address it prints.
Over plain `http://` on a LAN address the app works, but the browser will not install the service worker, so it is
**not** available offline that way; offline use needs HTTPS (for example GitHub Pages).

## GitHub Pages (manual, never automatic)

`.github/workflows/ci-deploy.yml` runs `npm run check` and the Playwright e2e suite (Chromium and WebKit) on every
push and pull request. It publishes only when started by hand: Actions → "Check and deploy" → Run workflow, with
**deploy** ticked. The deploy job uses the `github-pages` environment; add yourself as a required reviewer under
Settings → Environments → github-pages so every publish also needs an approval click.

The build path is chosen automatically: a repository named `<user>.github.io` is served from `/`, any other repository
from `/<repository>/` (set through `VITE_BASE_PATH`). Hash routing means refreshing any page works on Pages. A
sub-path build was checked locally (service worker scope, manifest, offline reload) in Chromium and WebKit.

Live since 2026-12-15 at https://rstationpro.github.io/project-athlete/ (public repository
`rstationpro/project-athlete`, run 49599880252: check, e2e and
deploy passed; the live site was opened in Chromium and WebKit, including an offline reload).

One-time setup (already done for the repository above):

1. Create the repository on GitHub (private is fine for the checks; Pages from a private repository needs a paid plan).
2. `git remote add origin <url>` and push the branch.
3. Settings → Pages → Source: **GitHub Actions**.
4. Settings → Environments → github-pages → required reviewers (optional but recommended).
5. Actions → Check and deploy → Run workflow → deploy = true. The deployed address appears on the run summary.

The site is live once that run has finished.

## On iPhone

Open the HTTPS address in Safari → 分享 → 添加到主屏幕. Keep the first visit online until the app shows
「已可离线使用」, then it opens and records workouts without a connection. iPhone Safari and the Mac keep separate
local databases: move data between them with 我的 → 导出完整备份 / 从备份恢复. Back up before changing host or browser,
because a different address is a different, empty database.
