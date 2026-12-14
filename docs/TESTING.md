# Testing

Planned automated gates: ESLint, strict tsc, Vitest with fake-indexeddb and React Testing Library, Playwright Chromium/WebKit at representative widths 320/375/390/430/440 plus tablet and desktop, production build, offline PWA test. Domain tests cover dates/DST, snapshot immutability, XP idempotency/reversal, weighted shooting, protocol comparison, timers and unit conversion. Integration tests cover transaction/reload/import and migration.

Screenshots in docs/screenshots use synthetic isolated test-browser data, never personal records. Do not interpret screenshots as physical iPhone tests. Results will be appended only after actual execution.

## Results

2026-12-14 (end of Phase 1): `npm run check` passes, covering lint, strict tsc, 57 Vitest tests (unit: time/DST,
seed program, training rules, gamification, routes; integration: repository transactions, rollback, scheduling,
backup round-trip, app-shell render) and the production build. A deliberate mutation check (strength XP and the
jump cap altered) failed 6 tests as expected. E2E (Playwright Chromium/WebKit) is not set up yet. A manual
Chromium headless screenshot review at 320/390/1280 px was done, but those screenshots are not committed and are
not physical iPhone tests.

2026-12-14 (end of Phase 2): `npm run check` passes with 72 tests in 8 files, including `tests/integration/workout.test.tsx`,
which drives the real focus-mode UI (set skip/undo, shooting, safety skip, readiness block, set adjustment). Manual headless
Chromium review of every logger kind at 390px with a fixed clock. Still no Playwright e2e suite.

2026-12-14 (end of Phase 3): `npm run check` passes with 84 tests in 10 files (adds `tests/unit/achievements.test.ts` and
`tests/integration/achievements.test.tsx`). Manual headless Chromium review of 成就 at 390px (empty and populated through the UI)
and at 1280px.

2026-12-14 (end of Phase 4): `npm run check` passes with 100 tests in 12 files (adds `tests/unit/dataViews.test.ts`,
`tests/integration/data.test.tsx`, photo and stale-clock tests in `tests/integration/repository.test.ts`). Manual headless
Chromium review of 数据 at 320, 390 and 1280px, empty and populated through the UI (three weekly workouts, ten weigh-ins,
a jump test, a synthetic photo); production preview confirmed the chart chunk loads only on navigation.

2026-12-14 (end of Phase 5): `npm run check` passes with 123 tests in 16 files (adds `tests/unit/plan.test.ts`,
`tests/integration/{me,plan,calendar}.test.tsx`, scheduling and cycle validation tests, update-prompt test using
`tests/mocks/pwa-register-react.ts` aliased in `vitest.config.ts`). Mutation check: disabling the removal and jump
confirmations fails 2 tests. Production preview (headless Chromium): service worker registers; offline reload and the
lazy 数据 chunk work. Manual review of 计划 and 我的 at 320, 390 and 1280px through the UI.
