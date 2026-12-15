# Known limitations

No cloud sync: iPhone and Mac maintain separate local databases. Clearing browser data or browser retention policy can erase records. Export backups regularly. Photos remain local and may consume quota.

PWA is not native iOS: no HealthKit or Apple Watch integration. Browser background execution is suspended; timer timestamps recover accurately on return but background sound/notifications are not guaranteed. Haptics depend on browser support. Reminder preferences are local in-app cues, not guaranteed scheduled OS notifications.

No physical iPhone testing has occurred. (Public deployment: see DEPLOYMENT.md.)

Current build (2026-12-14, end of Phase 1): only 今日 and workout focus mode are implemented. 计划, 数据, 成就 and
我的 show an explicit "正在开发中" state. Backup/export, settings (including jump-volume approval), plan editing,
analytics and measurements have repository code but no interface yet, so data **cannot be exported from the
app** until 我的 is built. The service worker registers automatically, but the update prompt and offline-ready
indicator are not built yet.

Update after Phase 3: 成就 is implemented (level, adherence, achievements, records, XP ledger). 计划, 数据 and 我的 are still in development, so backup/export remains unavailable in the UI.

Update after Phase 4: 数据 is implemented. Training time counts only up to a session's last recorded action once it has been idle for 4 hours, so time spent after the last tap in an abandoned session is not counted. Progress photos live only in this browser's IndexedDB; backup export still has no UI until Phase 5, so clearing browser data would lose them. The production bundle is 533 kB at start-up plus a 476 kB chart chunk.

Update after Phase 5: all five tabs are implemented. The plan editor changes sets, reps and rest and can remove exercises; it cannot add or swap exercises or edit shooting, handling or game targets. A custom workout for a date has no UI. Theme, reminders and default rest are stored settings with no effect, so they are not shown. Offline use was verified in a desktop Chromium production preview only; no device (iOS/Android) test has been run. End-to-end (Playwright) tests do not exist yet.

Update after Phase 6: the layout was reviewed in headless Chromium only (320, 390 and 1280px). It has not been checked
on a physical iPhone or Android device, with VoiceOver or TalkBack, or in WebKit rendering. When the page changes, the
window scrolls to the top but keyboard focus is not moved to the new page's heading. Sprint sets record completion only;
the sprint time is an optional separate entry.

Update after Phase 7: WebKit is now covered by the e2e suite and a headless visual review, but headless WebKit is not
iOS Safari; a physical iPhone has still not been tested. The site is deployed on GitHub Pages (2026-12-15); the deploy has no required
reviewer yet (add one under Settings → Environments → github-pages if wanted). GitHub warns that the pinned actions
target Node.js 20; they still run. The 计划 day tabs are 41px wide (44px tall) at 390px and narrower at 320px. Over plain http on
a LAN address the app works but cannot install its service worker, so offline use needs HTTPS hosting.
