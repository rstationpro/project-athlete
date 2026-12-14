# Known limitations

No cloud sync: iPhone and Mac maintain separate local databases. Clearing browser data or browser retention policy can erase records. Export backups regularly. Photos remain local and may consume quota.

PWA is not native iOS: no HealthKit or Apple Watch integration. Browser background execution is suspended; timer timestamps recover accurately on return but background sound/notifications are not guaranteed. Haptics depend on browser support. Reminder preferences are local in-app cues, not guaranteed scheduled OS notifications.

No physical iPhone testing or public deployment has occurred.

Current build (2026-12-14, end of Phase 1): only 今日 and workout focus mode are implemented. 计划, 数据, 成就 and
我的 show an explicit "正在开发中" state. Backup/export, settings (including jump-volume approval), plan editing,
analytics and measurements have repository code but no interface yet, so data **cannot be exported from the
app** until 我的 is built. The service worker registers automatically, but the update prompt and offline-ready
indicator are not built yet.

Update after Phase 3: 成就 is implemented (level, adherence, achievements, records, XP ledger). 计划, 数据 and 我的 are still in development, so backup/export remains unavailable in the UI.
