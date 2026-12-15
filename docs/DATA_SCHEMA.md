# Data schema

Schema version 2. Stable UUIDs for records and deterministic exercise IDs. Dates are YYYY-MM-DD in the chosen timezone; timestamps are ISO 8601 UTC. Templates have Monday-based day indices 0–6. Settings week-start affects display, not training identity.

Session: id, date, plannedDate, cycleId, planVersionId, snapshot, status, tasks, readiness, activeMs, activeSince and timer (legacy, no longer written), adjustments, createdAt, updatedAt. Each log carries canonical values and measurement protocol where relevant. Dumbbell convention is part of exercise identity. XP transactions have id, rewardKey, delta, reason and createdAt; aggregate reward balance equals current eligibility.

Imported values are finite, bounded and structurally validated. Merge keeps newer records by updatedAt for matching IDs and rejects conflicting date identities; reward ledger is reconciled after merge. Replacement is explicitly confirmed. Photos are local data URLs with MIME/size validation. See src/types/schema.ts for executable schema.
