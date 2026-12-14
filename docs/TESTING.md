# Testing

Planned automated gates: ESLint, strict tsc, Vitest with fake-indexeddb and React Testing Library, Playwright Chromium/WebKit at representative widths 320/375/390/430/440 plus tablet and desktop, production build, offline PWA test. Domain tests cover dates/DST, snapshot immutability, XP idempotency/reversal, weighted shooting, protocol comparison, timers and unit conversion. Integration tests cover transaction/reload/import and migration.

Screenshots in docs/screenshots use synthetic isolated test-browser data, never personal records. Do not interpret screenshots as physical iPhone tests. Results will be appended only after actual execution.
