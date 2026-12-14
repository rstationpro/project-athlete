# Screenshots

Synthetic data only, entered through the real UI in a fresh headless Chromium profile by
`scripts/capture-screenshots.mjs`. No personal records, photos or browser profiles.
These are headless renders, not physical iPhone or Android tests.

| File | What it shows |
|---|---|
| `mobile-today.jpg` (390px) | 今日 on Monday 2026-12-14, week 3, upper-body mission done, session still open |
| `mobile-focus-mode.jpg` (390px) | Focus mode on 上斜哑铃卧推 with the previous session as reference |
| `mobile-data.jpg` (390px) | 数据: weekly time and strength volume over three Mondays |
| `mobile-achievements.jpg` (390px) | 成就: level, adherence and badges |
| `mobile-plan.jpg` (390px) | 计划: current cycle and this week's schedule |
| `desktop-today.jpg` (1280px) | 今日 with the desktop sidebar |

The sample data logs only the upper-body mission on three Mondays (25 → 27.5 → 30 lb) and six
body-weight entries. Mission XP is earned, but a day counts toward adherence and streaks only
when the whole session is done or safely adjusted, so 累计训练, the streak and adherence
honestly read 0, and the untrained Tuesday–Saturday sessions count as missed.

Regenerate (overwrites only this folder):

```sh
npm run build
npx vite preview --port 4174 --strictPort &
PLAYWRIGHT_BROWSERS_PATH=0 node scripts/capture-screenshots.mjs
```
