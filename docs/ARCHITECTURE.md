# Architecture

UI → repository commands → Dexie → IndexedDB. Pure domain calculations are independently tested. Live queries subscribe to committed data; meaningful logs never depend on temporary component state. Form drafts are temporary until saved; workout counters save immediately.

Tables: settings, planVersions, cycles, scheduleOverrides, sessions, measurements, photos, xp, achievements, records. Embedded session entities include missions/tasks, set/shooting/handling/jump/game logs, readiness, timers and recovery. Backups validate the complete graph before a single atomic import. Migrations are additive. DataRepository is the future synchronization seam; no network writes exist.

Hash routes and Vite configurable base make deep links work on GitHub Pages. PWA precaches application code; updates are prompted and deferred during workouts. IndexedDB is independent of service-worker cache lifecycle.
